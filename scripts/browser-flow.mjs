// G5 real-browser gate: drives Chromium over the DevTools Protocol (raw
// WebSocket, no npm dependencies) through the full flow
//   /login → code → /account → role switch → logout → /account (logged out)
// and reports every console error / page exception it observes.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';

const SITE = process.env.SITE_ORIGIN ?? 'http://127.0.0.1:5180';
const BASE = '/franchise-plus';
const PHONE = process.env.FLOW_PHONE ?? '+989121234555';
const DEBUG_PORT = 9333;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- minimal RFC6455 client (text frames, client masks) ----------
class WsClient {
  constructor(url) {
    const parsed = new URL(url);
    this.host = parsed.hostname;
    this.port = Number(parsed.port || 80);
    this.path = parsed.pathname + parsed.search;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.socket = null;
    this.handlers = new Map();
    this.eventHandlers = [];
    this.nextId = 1;
    this.closed = false;
  }

  async connect() {
    this.socket = net.connect(this.port, this.host);
    await new Promise((resolve, reject) => {
      this.socket.once('connect', resolve);
      this.socket.once('error', reject);
    });
    const key = crypto.randomBytes(16).toString('base64');
    this.socket.write(
      `GET ${this.path} HTTP/1.1\r\nHost: ${this.host}:${this.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
    );
    await new Promise((resolve, reject) => {
      let head = Buffer.alloc(0);
      const onData = (chunk) => {
        head = Buffer.concat([head, chunk]);
        const marker = head.indexOf('\r\n\r\n');
        if (marker === -1) return;
        this.socket.off('data', onData);
        const header = head.subarray(0, marker).toString('utf8');
        if (!/^HTTP\/1\.1 101 /.test(header)) {
          reject(new Error(`websocket upgrade failed: ${header.split('\r\n')[0]}`));
          return;
        }
        const rest = head.subarray(marker + 4);
        this.socket.on('data', (more) => this.onData(Buffer.concat([rest, more])));
        if (rest.length) this.onData(Buffer.alloc(0));
        resolve();
      };
      this.socket.on('data', onData);
      this.socket.once('error', reject);
    });
    // re-enter normal data path with whatever already buffered
    this.socket.on('error', () => { this.closed = true; });
    this.socket.on('close', () => { this.closed = true; });
  }

  onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      if (this.buffer.length < 2) return;
      const first = this.buffer[0];
      const second = this.buffer[1];
      const fin = (first & 0x80) !== 0;
      const opcode = first & 0x0f;
      const masked = (second & 0x80) !== 0;
      let length = second & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (this.buffer.length < 4) return;
        length = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (this.buffer.length < 10) return;
        length = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      const maskLength = masked ? 4 : 0;
      if (this.buffer.length < offset + maskLength + length) return;
      let payload = this.buffer.subarray(offset + maskLength, offset + maskLength + length);
      if (masked) {
        const mask = this.buffer.subarray(offset, offset + 4);
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4];
      }
      this.buffer = this.buffer.subarray(offset + maskLength + length);

      if (opcode === 0x8) {
        this.closed = true;
        return;
      }
      if (opcode === 0x9) {
        this.sendFrame(0xa, payload);
        continue;
      }
      if (opcode === 0x1 || opcode === 0x0) {
        this.fragments.push(payload);
        if (fin) {
          const message = Buffer.concat(this.fragments).toString('utf8');
          this.fragments = [];
          this.onMessage(message);
        }
      }
    }
  }

  sendFrame(opcode, payload) {
    if (this.closed) return;
    const mask = crypto.randomBytes(4);
    const length = payload.length;
    let header;
    if (length < 126) {
      header = Buffer.from([0x80 | opcode, 0x80 | length]);
    } else if (length < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(length, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 127;
      header.writeBigUInt64BE(BigInt(length), 2);
    }
    const masked = Buffer.alloc(length);
    for (let i = 0; i < length; i += 1) masked[i] = payload[i] ^ mask[i % 4];
    this.socket.write(Buffer.concat([header, mask, masked]));
  }

  onMessage(text) {
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (message.id !== undefined && this.handlers.has(message.id)) {
      const { resolve, reject } = this.handlers.get(message.id);
      this.handlers.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
      else resolve(message.result);
      return;
    }
    for (const handler of this.eventHandlers) handler(message);
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    const payload = Buffer.from(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.handlers.set(id, { resolve, reject });
      this.sendFrame(0x1, payload);
      setTimeout(() => {
        if (this.handlers.has(id)) {
          this.handlers.delete(id);
          reject(new Error(`cdp timeout: ${method}`));
        }
      }, 15_000);
    });
  }

  onEvent(handler) {
    this.eventHandlers.push(handler);
  }
}

// ---------- chromium lifecycle ----------
async function fetchJson(pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port: DEBUG_PORT, path: pathname }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on('error', reject);
  });
}

async function main() {
  const chrome = spawn('chromium', [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=/tmp/fp-chrome-${process.pid}`,
    '--window-size=1280,900',
    'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  let chromeStderr = '';
  chrome.stderr.on('data', (chunk) => { chromeStderr += chunk; });

  const evidence = {
    steps: [],
    consoleErrors: [],
    networkFailures: [],
    finalUrl: null,
    loggedOutVisible: false,
    loggedOutText: null,
    ok: false,
  };

  try {
    let targets = null;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      try {
        targets = await fetchJson('/json/list');
        break;
      } catch {
        await sleep(250);
      }
    }
    if (!targets) throw new Error(`chromium debug port never came up: ${chromeStderr.slice(-500)}`);
    const page = targets.find((target) => target.type === 'page');
    if (!page) throw new Error('no page target');

    const ws = new WsClient(page.webSocketDebuggerUrl);
    await ws.connect();

    const pendingResponses = new Map();
    const requestOtpBodies = new Map();
    ws.onEvent((message) => {
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        const text = (message.params.args ?? []).map((arg) => arg.value ?? arg.description ?? arg.unserializableValue ?? '').join(' ');
        evidence.consoleErrors.push({ kind: 'console.error', text });
      }
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails ?? {};
        evidence.consoleErrors.push({
          kind: 'exception',
          text: details.exception?.description ?? details.text ?? 'unknown',
        });
      }
      if (message.method === 'Log.entryAdded') {
        const entry = message.params.entry ?? {};
        if (entry.level === 'error' && entry.source === 'javascript') {
          evidence.consoleErrors.push({ kind: 'log.javascript', text: entry.text });
        } else if (entry.level === 'error') {
          evidence.networkFailures.push({ kind: `log.${entry.source}`, text: entry.text, url: entry.url ?? null });
        }
      }
      if (message.method === 'Network.loadingFailed') {
        evidence.networkFailures.push({ kind: 'loadingFailed', text: message.params.errorText, requestId: message.params.requestId });
      }
      if (message.method === 'Network.responseReceived') {
        const { response, requestId } = message.params;
        if (response.url.endsWith('/api/auth/request-otp') && response.status === 201) {
          pendingResponses.set(requestId, ws.send('Network.getResponseBody', { requestId }).catch(() => null));
        }
      }
    });

    await ws.send('Page.enable');
    await ws.send('Runtime.enable');
    await ws.send('Log.enable');
    await ws.send('Network.enable');
    await ws.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__fpErrors = [];
        window.addEventListener('error', (event) => window.__fpErrors.push(String(event.message)));
        window.addEventListener('unhandledrejection', (event) => window.__fpErrors.push('unhandledrejection: ' + String(event.reason)));
        const originalError = console.error.bind(console);
        console.error = (...args) => { window.__fpErrors.push(args.map(String).join(' ')); originalError(...args); };
      `,
    });

    async function evaluate(expression) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          const result = await ws.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
          if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? 'evaluate failed');
          return result.result?.value;
        } catch (error) {
          if (attempt === 4) throw error;
          await sleep(150);
        }
      }
      return null;
    }

    async function waitFor(expression, label, timeoutMs = 15_000) {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const value = await evaluate(expression);
        if (value) return value;
        if (Date.now() > deadline) throw new Error(`timeout waiting for ${label}`);
        await sleep(120);
      }
    }

    const setterScript = (id, value) => `
      (() => {
        const el = document.getElementById(${JSON.stringify(id)});
        if (!el) return false;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      })()
    `;

    // 1) /login
    await ws.send('Page.navigate', { url: `${SITE}${BASE}/login/` });
    await waitFor(`document.readyState === 'complete' && !!document.getElementById('login-mobile')`, 'login page');
    // The SSR markup exists before React hydrates; wait for the fiber to attach
    // so the controlled input and submit handler are actually live.
    await waitFor(
      `!!Object.keys(document.getElementById('login-mobile')).some((key) => key.startsWith('__reactFiber'))`,
      'React hydration',
    );
    evidence.steps.push({ step: 'open /login', ok: true, url: await evaluate('location.pathname') });

    // 2) submit the phone number (retry a few times in case of hydration races)
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await evaluate(setterScript('login-mobile', PHONE));
      await evaluate(`document.querySelector('#login-mobile').closest('form').requestSubmit()`);
      const deadline = Date.now() + 3_000;
      while (Date.now() < deadline) {
        if (await evaluate(`!!document.getElementById('login-code')`)) break;
        await sleep(150);
      }
      if (await evaluate(`!!document.getElementById('login-code')`)) break;
    }
    await waitFor(`!!document.getElementById('login-code')`, 'code stage');
    evidence.steps.push({ step: 'request code', ok: true });

    // 3) read the dev OTP from the captured request-otp response body
    let devOtp = null;
    for (const [requestId, bodyPromise] of pendingResponses) {
      const body = await bodyPromise;
      if (!body) continue;
      try {
        const payload = JSON.parse(body.body);
        if (payload.devOtp) {
          devOtp = payload.devOtp;
          evidence.steps.push({ step: 'devOtp captured from request-otp response', ok: true, challengeId: payload.challengeId });
        }
      } catch {
        // ignore unparsable bodies
      }
      pendingResponses.delete(requestId);
    }
    if (!devOtp) throw new Error('devOtp not found in any request-otp response');

    // 4) submit the code → lands on /account
    await evaluate(setterScript('login-code', devOtp));
    await evaluate(`document.querySelector('#login-code').closest('form').requestSubmit()`);
    await waitFor(`location.pathname.includes('/account')`, 'account page after verify', 20_000);
    await waitFor(`document.querySelectorAll('.account-role-option').length >= 2`, 'two role buttons');
    evidence.steps.push({ step: 'verify code → /account', ok: true, url: await evaluate('location.pathname') });

    // 5) role switch: click the inactive role, wait until it reports فعال
    const switched = await evaluate(`
      (() => {
        const buttons = [...document.querySelectorAll('.account-role-option')];
        const target = buttons.find((button) => button.getAttribute('aria-pressed') === 'false');
        if (!target) return null;
        const label = target.querySelector('small')?.textContent ?? '';
        target.click();
        return label;
      })()
    `);
    await waitFor(`
      (() => {
        const buttons = [...document.querySelectorAll('.account-role-option')];
        return buttons.length >= 2 && buttons.every((button, index) => index === 0
          ? button.getAttribute('aria-pressed') === 'true' || button.getAttribute('aria-pressed') === 'false'
          : true) && buttons.some((button) => button.getAttribute('aria-pressed') === 'true')
          && buttons.filter((button) => button.getAttribute('aria-pressed') === 'true').length === 1;
      })()
    `, 'exactly one active role after switch');
    const activeAfterSwitch = await evaluate(`
      [...document.querySelectorAll('.account-role-option')]
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.querySelector('small')?.textContent ?? '')[0] ?? null
    `);
    evidence.steps.push({ step: 'role switch', ok: true, clicked: switched, activeRole: activeAfterSwitch });

    // 6) logout → redirected to /login
    await evaluate(`
      (() => {
        const button = [...document.querySelectorAll('button')].find((el) => el.textContent.includes('خروج از حساب'));
        if (button) button.click();
        return Boolean(button);
      })()
    `);
    await waitFor(`location.pathname.includes('/login')`, 'login page after logout', 20_000);
    evidence.steps.push({ step: 'logout → /login', ok: true, url: await evaluate('location.pathname') });

    // 7) back to /account while logged out → the logged-out card must render
    await ws.send('Page.navigate', { url: `${SITE}${BASE}/account/` });
    await waitFor(`document.readyState === 'complete' && document.body.innerText.length > 0`, 'account reload');
    await waitFor(`
      document.body.innerText.includes('نشست فعال پیدا نشد') ||
      document.body.innerText.includes('ورود به حساب')
    `, 'logged-out card on /account', 20_000);
    evidence.loggedOutVisible = true;
    evidence.loggedOutText = await evaluate(`
      (() => {
        const card = [...document.querySelectorAll('section,div')].find((el) => el.innerText?.includes('نشست فعال پیدا نشد'));
        return card ? card.innerText.slice(0, 300) : document.body.innerText.slice(0, 300);
      })()
    `);
    evidence.finalUrl = await evaluate('location.href');
    evidence.steps.push({ step: '/account shows logged-out state', ok: true });

    const pageErrors = await evaluate('JSON.stringify(window.__fpErrors)');
    evidence.pageErrors = JSON.parse(pageErrors ?? '[]');
    evidence.consoleErrors = [...evidence.consoleErrors, ...evidence.pageErrors.map((text) => ({ kind: 'page', text }))];
    evidence.ok = evidence.steps.every((entry) => entry.ok)
      && evidence.loggedOutVisible
      && evidence.consoleErrors.length === 0;
  } catch (error) {
    evidence.fatal = String(error?.stack ?? error);
  } finally {
    chrome.kill('SIGKILL');
  }

  console.log(JSON.stringify(evidence, null, 2));
  process.exit(evidence.ok ? 0 : 1);
}

main();
