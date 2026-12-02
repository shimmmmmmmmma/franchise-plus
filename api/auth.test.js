'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const { test } = require('node:test');
const { createServer, normalizeIranianMobile } = require('./server');
const { authorize, DEFAULT_ROLE_PERMISSIONS } = require('./authz');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Set DATABASE_URL to a dedicated PostgreSQL database ending in _test.');
const parsedDatabaseUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedDatabaseUrl.pathname.replace(/^\/+/, '').split('/')[0] || '');
if (!databaseName.endsWith('_test')) {
  throw new Error('Refusing to run authentication tests unless the database name ends in _test.');
}

const prisma = new PrismaClient();
let fixedNow;
let app;

async function clearFixtures() {
  // Audit rows and their users are retained because audit_events are append-only.
  await prisma.supportCase.deleteMany();
  await prisma.session.deleteMany();
  await prisma.otpChallenge.deleteMany();
  await prisma.userRole.deleteMany();
}


async function createTestUser(mobileE164, status = 'ACTIVE') {
  return prisma.user.create({
    data: {
      publicId: `TEST-${crypto.randomBytes(12).toString('hex')}`,
      mobileE164,
      status,
      mobileVerifiedAt: status === 'ACTIVE' ? fixedNow : null,
    },
  });
}

async function buildApp(t, options = {}) {
  const mockNow = options.now ?? (() => new Date(fixedNow));
  const smsAdapter = options.smsAdapter;
  app = await createServer({
    prisma,
    env: options.env ?? { NODE_ENV: 'test', DEV_OTP: '1' },
    now: mockNow,
    smsAdapter,
    otpHashSecret: crypto.randomBytes(32),
    requestOtpLimit: options.requestOtpLimit,
    requestOtpIpLimit: options.requestOtpIpLimit,
    requestOtpPhoneLimit: options.requestOtpPhoneLimit,
    requestOtpWindowMs: options.requestOtpWindowMs,
    maxOtpAttempts: options.maxOtpAttempts,
    otpCooldownMs: options.otpCooldownMs,
    otpFlowMs: options.otpFlowMs,
    otpResendMax: options.otpResendMax,
    verifyIpLimit: options.verifyIpLimit,
    verifyIpWindowMs: options.verifyIpWindowMs,
    verifyPairLimit: options.verifyPairLimit,
    verifyPairWindowMs: options.verifyPairWindowMs,
  });
  t.after(async () => {
    if (app) await app.close();
    app = null;
  });
  return app;
}

async function requestOtp(server, mobileE164 = '+989121234567') {
  const response = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'LOGIN' },
  });
  assert.equal(response.statusCode, 201, response.body);
  const payload = response.json();
  assert.equal(Object.hasOwn(payload, 'devOtp'), false, 'test environment must not return an OTP');
  const captured = server.smsAdapter.getSent().find((message) => message.challengeId === payload.challengeId);
  assert.ok(captured, 'the explicitly mock SMS adapter should capture the test OTP');
  return { challengeId: payload.challengeId, code: captured.code, mobileE164 };
}

async function verifyOtp(server, otp) {
  return server.inject({
    method: 'POST',
    url: '/api/auth/verify-otp',
    payload: { challengeId: otp.challengeId, code: otp.code },
  });
}

async function establishSession(server, otp) {
  const response = await verifyOtp(server, otp);
  assert.equal(response.statusCode, 200, response.body);
  const cookie = response.headers['set-cookie'];
  assert.equal(typeof cookie, 'string');
  assert.match(cookie, /^fp_session=[0-9a-f]{64};/i);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  return { response, cookie: cookie.split(';')[0] };
}

test.before(async () => {
  await prisma.$connect();
  const current = await prisma.$queryRaw`SELECT current_database() AS name`;
  assert.equal(current[0].name, databaseName, 'connected DB must be the explicitly named _test database');

  const migrationsDirectory = path.join(__dirname, '..', 'prisma', 'migrations');
  const expectedMigrations = fs.readdirSync(migrationsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const appliedMigrations = await prisma.$queryRaw`
    SELECT migration_name
    FROM "_prisma_migrations"
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
    ORDER BY migration_name
  `;
  assert.deepEqual(
    appliedMigrations.map((row) => row.migration_name).sort(),
    expectedMigrations,
    'the test DB must have only completed migrations from this repository applied',
  );
  const seededRoleCodes = await prisma.role.findMany({ select: { code: true }, orderBy: { code: 'asc' } });
  assert.deepEqual(
    seededRoleCodes.map((role) => role.code),
    ['ADMIN', 'APPLICANT', 'FRANCHISOR', 'SUPER_ADMIN', 'VERIFICATION_OFFICER'],
    'system roles must come from the repository migration, not a seed step',
  );
});

test.beforeEach(async () => {
  fixedNow = new Date(Date.now() + 1_000);
  await clearFixtures();
});

test.after(async () => {
  await clearFixtures();
  await prisma.$disconnect();
});

test('GET /api/me returns 401 without a server-side session', async (t) => {
  const server = await buildApp(t);
  const response = await server.inject({ method: 'GET', url: '/api/me' });
  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.json(), { error: 'unauthorized' });
  const logout = await server.inject({ method: 'POST', url: '/api/auth/logout' });
  assert.equal(logout.statusCode, 401);
  assert.deepEqual(logout.json(), { error: 'unauthorized' });
});

test('Iranian phone formats normalize to E.164 and foreign numbers are rejected', async (t) => {
  const expected = '+989121234567';
  assert.equal(normalizeIranianMobile('۰۹۱۲۱۲۳۴۵۶۷'), expected);
  assert.equal(normalizeIranianMobile('09121234567'), expected);
  assert.equal(normalizeIranianMobile('+989121234567'), expected);
  assert.equal(normalizeIranianMobile('00989121234567'), expected);

  const server = await buildApp(t);
  const response = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164: '+4915112345700' },
  });
  assert.equal(response.statusCode, 422);
  assert.deepEqual(response.json(), { error: 'unsupported_country' });
  assert.equal(await prisma.otpChallenge.count(), 0);
  assert.equal(server.smsAdapter.getSent().length, 0);

  const normalizedRequest = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164: '۰۹۱۲۱۲۳۴۵۶۷' },
  });
  assert.equal(normalizedRequest.statusCode, 201);
  const challenge = await prisma.otpChallenge.findUnique({ where: { id: normalizedRequest.json().challengeId } });
  assert.equal(challenge.mobileE164, expected);
  assert.equal(server.smsAdapter.getSent()[0].mobileE164, expected);
});

test('the shared RBAC guard rejects a permission not granted by the active role', async () => {
  let statusCode = 200;
  let body;
  const reply = {
    code(code) { statusCode = code; return this; },
    send(value) { body = value; return this; },
  };
  const request = {
    auth: { userId: 'test-user', activeRole: { code: 'APPLICANT' } },
    server: { rolePermissions: DEFAULT_ROLE_PERMISSIONS, prisma: {} },
  };
  const allowed = await authorize(request, reply, { permission: 'case:read:assigned' });
  assert.equal(allowed, false);
  assert.equal(statusCode, 403);
  assert.deepEqual(body, { error: 'forbidden' });
});

test('shared RBAC checks ownership and expert assignment against a persisted support_cases row', async () => {
  function replyRecorder() {
    return {
      statusCode: 200,
      body: undefined,
      code(code) { this.statusCode = code; return this; },
      send(value) { this.body = value; return this; },
    };
  }

  const owner = await createTestUser('+989111111111');
  const assignedExpert = await createTestUser('+989111111112');
  const otherExpert = await createTestUser('+989111111113');
  const applicantRole = await prisma.role.findUnique({ where: { code: 'APPLICANT' } });
  const officerRole = await prisma.role.findUnique({ where: { code: 'VERIFICATION_OFFICER' } });
  await prisma.userRole.create({ data: { userId: owner.id, roleId: applicantRole.id } });
  await prisma.userRole.create({ data: { userId: assignedExpert.id, roleId: officerRole.id } });
  await prisma.userRole.create({ data: { userId: otherExpert.id, roleId: applicantRole.id } });
  await prisma.userRole.create({ data: { userId: otherExpert.id, roleId: officerRole.id } });

  const supportCase = await prisma.supportCase.create({
    data: {
      publicId: `CASE-${crypto.randomBytes(10).toString('hex')}`,
      ownerUserId: owner.id,
      expertUserId: assignedExpert.id,
    },
  });
  const makeRequest = (userId, activeRole) => ({
    auth: { userId, activeRole },
    server: { rolePermissions: DEFAULT_ROLE_PERMISSIONS, prisma },
  });

  const ownerReply = replyRecorder();
  assert.equal(await authorize(makeRequest(owner.id, applicantRole), ownerReply, {
    permission: 'case:read:own',
    ownership: { model: 'supportCase', id: supportCase.id, ownerField: 'ownerUserId' },
  }), true);

  const otherOwnerReply = replyRecorder();
  assert.equal(await authorize(makeRequest(otherExpert.id, applicantRole), otherOwnerReply, {
    permission: 'case:read:own',
    ownership: { model: 'supportCase', id: supportCase.id, ownerField: 'ownerUserId' },
  }), false);
  assert.equal(otherOwnerReply.statusCode, 403);

  const assignedReply = replyRecorder();
  assert.equal(await authorize(makeRequest(assignedExpert.id, officerRole), assignedReply, {
    permission: 'case:read:assigned',
    expertAssignment: { model: 'supportCase', id: supportCase.id, expertField: 'expertUserId' },
  }), true);

  const unassignedReply = replyRecorder();
  assert.equal(await authorize(makeRequest(otherExpert.id, officerRole), unassignedReply, {
    permission: 'case:read:assigned',
    expertAssignment: { model: 'supportCase', id: supportCase.id, expertField: 'expertUserId' },
  }), false);
  assert.equal(unassignedReply.statusCode, 403);
});

test('an expired OTP challenge cannot create a session', async (t) => {
  const server = await buildApp(t);
  const otp = await requestOtp(server);
  await prisma.otpChallenge.update({
    where: { id: otp.challengeId },
    data: { expiresAt: new Date(fixedNow.getTime() - 1) },
  });
  const response = await verifyOtp(server, otp);
  assert.equal(response.statusCode, 410);
  assert.deepEqual(response.json(), { error: 'otp_expired' });
  assert.equal(await prisma.session.count(), 0);
});

test('a single role auto-activates and successful login is audited', async (t) => {
  const server = await buildApp(t);
  const otp = await requestOtp(server, '+989121234579');
  const { response: verified, cookie } = await establishSession(server, otp);
  const userId = verified.json().userId;
  const me = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(me.statusCode, 200);
  assert.deepEqual(me.json().roles.map((role) => role.code), ['APPLICANT']);
  assert.equal(me.json().activeRole.code, 'APPLICANT');

  const audit = await prisma.auditEvent.findFirst({
    where: { action: 'auth.login.success', actorUserId: userId },
  });
  assert.ok(audit);
  assert.equal(audit.entityType, 'User');
  assert.equal(audit.entityId, userId);
  assert.equal(audit.actorRoleCode, 'APPLICANT');
  assert.equal(audit.result, 'SUCCESS');
  assert.match(audit.ipHash, /^[0-9a-f]{64}$/);
  assert.match(audit.sessionIdHash, /^[0-9a-f]{64}$/);
});

test('an existing single-role account keeps and auto-activates its assigned role', async (t) => {
  const server = await buildApp(t);
  const mobileE164 = '+989121234578';
  const franchisorRole = await prisma.role.findUnique({ where: { code: 'FRANCHISOR' } });
  const user = await createTestUser(mobileE164);
  await prisma.userRole.create({ data: { userId: user.id, roleId: franchisorRole.id } });

  const otp = await requestOtp(server, mobileE164);
  const { cookie } = await establishSession(server, otp);
  const me = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(me.statusCode, 200);
  assert.deepEqual(me.json().roles.map((role) => role.code), ['FRANCHISOR']);
  assert.equal(me.json().activeRole.code, 'FRANCHISOR');
  assert.equal(await prisma.userRole.count({ where: { userId: user.id, revokedAt: null } }), 1);
});

test('role selection only accepts assigned roles and rejects duplicates', async (t) => {
  const server = await buildApp(t);
  const mobileE164 = '+989121234580';
  const applicantRole = await prisma.role.findUnique({ where: { code: 'APPLICANT' } });
  const franchisorRole = await prisma.role.findUnique({ where: { code: 'FRANCHISOR' } });
  const user = await createTestUser(mobileE164, 'PENDING_PHONE');
  await prisma.userRole.create({ data: { userId: user.id, roleId: applicantRole.id } });
  await prisma.userRole.create({ data: { userId: user.id, roleId: franchisorRole.id } });

  const otp = await requestOtp(server, mobileE164);
  const { response: verified, cookie } = await establishSession(server, otp);
  const userId = verified.json().userId;
  const me = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(me.statusCode, 200);
  assert.equal(me.json().activeRole, null, 'multiple assigned roles require a selection');

  const unassigned = await server.inject({
    method: 'POST',
    url: '/api/me/active-role',
    headers: { cookie },
    payload: { roleCode: 'ADMIN' },
  });
  assert.equal(unassigned.statusCode, 403);
  assert.deepEqual(unassigned.json(), { error: 'role_not_assigned' });

  const selected = await server.inject({
    method: 'POST',
    url: '/api/me/active-role',
    headers: { cookie },
    payload: { roleCode: 'APPLICANT' },
  });
  assert.equal(selected.statusCode, 200);
  assert.equal(selected.json().activeRole.code, 'APPLICANT');
  const roleAudit = await prisma.auditEvent.findFirst({
    where: { action: 'auth.active_role.change', actorUserId: userId },
  });
  assert.ok(roleAudit);
  assert.equal(roleAudit.entityType, 'Session');
  assert.equal(roleAudit.result, 'SUCCESS');
  assert.match(roleAudit.ipHash, /^[0-9a-f]{64}$/);
  assert.deepEqual(roleAudit.before, { activeRoleCode: null });
  assert.deepEqual(roleAudit.after, { activeRoleCode: 'APPLICANT' });
  assert.deepEqual(roleAudit.changedFields, ['activeRoleId']);

  const repeated = await server.inject({
    method: 'POST',
    url: '/api/me/active-role',
    headers: { cookie },
    payload: { roleCode: 'APPLICANT' },
  });
  assert.equal(repeated.statusCode, 409);
  assert.deepEqual(repeated.json(), { error: 'role_already_active' });

  const userRole = await prisma.userRole.findFirst({
    where: { userId, revokedAt: null, role: { code: 'APPLICANT' } },
  });
  assert.ok(userRole);
  await assert.rejects(
    prisma.userRole.create({ data: { userId, roleId: applicantRole.id } }),
    (error) => error.code === 'P2002',
  );
});

test('logout revokes the server-side session and clears the cookie', async (t) => {
  const server = await buildApp(t);
  const otp = await requestOtp(server, '+989121234583');
  const { response: verified, cookie } = await establishSession(server, otp);
  const userId = verified.json().userId;

  const logout = await server.inject({
    method: 'POST',
    url: '/api/auth/logout',
    headers: { cookie },
  });
  assert.equal(logout.statusCode, 200);
  assert.deepEqual(logout.json(), { loggedOut: true });
  assert.match(logout.headers['set-cookie'], /^fp_session=;/);
  assert.match(logout.headers['set-cookie'], /HttpOnly/i);
  assert.match(logout.headers['set-cookie'], /SameSite=Lax/i);
  assert.match(logout.headers['set-cookie'], /Max-Age=0/i);

  const me = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(me.statusCode, 401);
  const session = await prisma.session.findFirst({ where: { userId } });
  assert.ok(session.revokedAt);
  assert.equal(session.revokedReason, 'user_logout');

  const logoutAudit = await prisma.auditEvent.findFirst({
    where: { action: 'auth.logout', actorUserId: userId },
  });
  assert.ok(logoutAudit);
  assert.equal(logoutAudit.entityType, 'Session');
  assert.equal(logoutAudit.entityId, session.id);
  assert.equal(logoutAudit.result, 'SUCCESS');
  assert.equal(logoutAudit.sessionIdHash, crypto.createHash('sha256').update(session.id).digest('hex'));
  assert.deepEqual(logoutAudit.changedFields, ['revokedAt', 'revokedReason', 'lastSeenAt']);
  assert.equal(logoutAudit.before.revokedAt, null);
  assert.equal(logoutAudit.after.revokedReason, 'user_logout');
});

test('failed OTP attempts lock the challenge at the configured limit', async (t) => {
  const server = await buildApp(t, { maxOtpAttempts: 3 });
  const otp = await requestOtp(server, '+989121234581');
  const wrongCode = otp.code === '000000' ? '000001' : '000000';
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await server.inject({
      method: 'POST',
      url: '/api/auth/verify-otp',
      payload: { challengeId: otp.challengeId, code: wrongCode },
    });
    assert.equal(response.statusCode, attempt < 3 ? 401 : 423);
  }
  const challenge = await prisma.otpChallenge.findUnique({ where: { id: otp.challengeId } });
  assert.equal(challenge.attempts, 3);
  assert.ok(challenge.lockedAt);
  const failedEvents = await prisma.auditEvent.findMany({
    where: { action: 'auth.otp.failure', entityId: otp.challengeId },
  });
  assert.equal(failedEvents.length, 3);
  assert.ok(failedEvents.every((event) => event.result === 'FAILURE' && /^[0-9a-f]{64}$/.test(event.ipHash)));
  const lockEvent = await prisma.auditEvent.findFirst({
    where: { action: 'auth.otp.locked', entityId: otp.challengeId },
  });
  assert.ok(lockEvent);
  assert.equal(lockEvent.result, 'DENY');
  assert.match(lockEvent.ipHash, /^[0-9a-f]{64}$/);
  const locked = await verifyOtp(server, otp);
  assert.equal(locked.statusCode, 423);
});

test('request-otp applies a simple per-IP and per-number rate limit', async (t) => {
  const server = await buildApp(t, { requestOtpLimit: 1, requestOtpWindowMs: 60_000 });
  const first = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164: '+989121234582' },
  });
  const second = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164: '+989121234582' },
  });
  assert.equal(first.statusCode, 201);
  assert.equal(second.statusCode, 429);
  assert.deepEqual(second.json(), { error: 'rate_limited' });
});

test('parallel OTP requests serialize challenges so only the newest remains usable', async (t) => {
  const server = await buildApp(t, {
    requestOtpLimit: 10,
    requestOtpPhoneLimit: 10,
    requestOtpIpLimit: 20,
    // The D-07 60s per-phone cooldown is disabled here so this test keeps
    // proving exactly what it proved before: challenge serialization.
    otpCooldownMs: 0,
  });
  const mobileE164 = '+989121234584';
  const responses = await Promise.all(Array.from({ length: 3 }, () => server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'LOGIN' },
  })));

  assert.deepEqual(responses.map((response) => response.statusCode), [201, 201, 201]);
  const challenges = await prisma.otpChallenge.findMany({
    where: { mobileE164, purpose: 'LOGIN' },
    orderBy: { createdAt: 'asc' },
  });
  assert.equal(challenges.length, 3);
  assert.equal(challenges.filter((challenge) => !challenge.consumedAt && !challenge.lockedAt).length, 1);
});

test('parallel verification consumes a valid OTP once and creates one session', async (t) => {
  const server = await buildApp(t);
  const otp = await requestOtp(server, '+989121234585');
  const responses = await Promise.all([verifyOtp(server, otp), verifyOtp(server, otp)]);

  assert.deepEqual(responses.map((response) => response.statusCode).sort(), [200, 409]);
  assert.equal(await prisma.session.count(), 1);
});

test('request-otp also caps requests by IP across distinct mobile numbers', async (t) => {
  const server = await buildApp(t, {
    requestOtpLimit: 10,
    requestOtpPhoneLimit: 10,
    requestOtpIpLimit: 2,
    // Pinned to the historical 60s window so the Retry-After assertion below
    // stays byte-identical; the D-07 60-minute default has its own test.
    requestOtpWindowMs: 60_000,
  });
  const mobiles = ['+989121234586', '+989121234587', '+989121234588'];
  const responses = await Promise.all(mobiles.map((mobileE164) => server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'LOGIN' },
  })));

  assert.deepEqual(responses.map((response) => response.statusCode).sort(), [201, 201, 429]);
  const limited = responses.find((response) => response.statusCode === 429);
  assert.equal(limited.headers['retry-after'], '60');
});

// ---------------------------------------------------------------------------
// D-07 request/verify limits and D-08-E session policy (sprint coverage).
// ---------------------------------------------------------------------------

test('D-07: OTP challenges live exactly 180 seconds', async (t) => {
  const server = await buildApp(t);
  const first = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164: '+989121234501' },
  });
  assert.equal(first.statusCode, 201);
  const challenge = await prisma.otpChallenge.findUnique({ where: { id: first.json().challengeId } });
  assert.equal(challenge.expiresAt.getTime() - fixedNow.getTime(), 180_000);

  fixedNow = new Date(fixedNow.getTime() + 179_000);
  const captured = server.smsAdapter.getSent().find((message) => message.challengeId === first.json().challengeId);
  const stillValid = await server.inject({
    method: 'POST',
    url: '/api/auth/verify-otp',
    payload: { challengeId: first.json().challengeId, code: captured.code },
  });
  assert.equal(stillValid.statusCode, 200);

  const second = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164: '+989121234502' },
  });
  assert.equal(second.statusCode, 201);
  fixedNow = new Date(fixedNow.getTime() + 180_001);
  const secondCaptured = server.smsAdapter.getSent().find((message) => message.challengeId === second.json().challengeId);
  const expired = await server.inject({
    method: 'POST',
    url: '/api/auth/verify-otp',
    payload: { challengeId: second.json().challengeId, code: secondCaptured.code },
  });
  assert.equal(expired.statusCode, 410);
  assert.deepEqual(expired.json(), { error: 'otp_expired' });
});

test('D-07: request-otp enforces a 60s per-phone cooldown across purposes', async (t) => {
  const server = await buildApp(t);
  const mobileE164 = '+989121234503';
  const first = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'LOGIN' },
  });
  assert.equal(first.statusCode, 201);

  const second = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'LOGIN' },
  });
  assert.equal(second.statusCode, 429);
  assert.deepEqual(second.json(), { error: 'rate_limited' });
  const cooldownRetry = Number(second.headers['retry-after']);
  assert.ok(cooldownRetry >= 1 && cooldownRetry <= 60, `retry-after=${cooldownRetry}`);

  const crossPurpose = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'SIGNUP' },
  });
  assert.equal(crossPurpose.statusCode, 429, 'cooldown counts across purposes');

  fixedNow = new Date(fixedNow.getTime() + 60_000);
  const afterCooldown = await server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'LOGIN' },
  });
  assert.equal(afterCooldown.statusCode, 201);
});

test('D-07: resend flow allows 1 initial + 3 resends per non-renewable 15 minutes', async (t) => {
  const server = await buildApp(t, {
    otpCooldownMs: 0,
    requestOtpLimit: 100,
    requestOtpPhoneLimit: 100,
    requestOtpIpLimit: 100,
  });
  const mobileE164 = '+989121234504';
  const injectOtp = () => server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164, purpose: 'LOGIN' },
  });
  for (let issuance = 1; issuance <= 3; issuance += 1) {
    assert.equal((await injectOtp()).statusCode, 201, `issuance ${issuance}`);
  }

  fixedNow = new Date(fixedNow.getTime() + 14 * 60_000);
  assert.equal((await injectOtp()).statusCode, 201, 'fourth issuance still inside the flow');

  const blocked = await injectOtp();
  assert.equal(blocked.statusCode, 429, 'fifth issuance exceeds 1 initial + 3 resends');
  assert.deepEqual(blocked.json(), { error: 'rate_limited' });
  const flowRetry = Number(blocked.headers['retry-after']);
  assert.ok(flowRetry >= 1 && flowRetry <= 60, `retry-after=${flowRetry}`);

  fixedNow = new Date(fixedNow.getTime() + 60_000 + 1);
  assert.equal((await injectOtp()).statusCode, 201, 'flow expired 15 minutes after the FIRST issuance, not the last');
  assert.equal(await prisma.otpChallenge.count({ where: { mobileE164, purpose: 'LOGIN' } }), 5);
});

test('D-07: request-otp quotas run in a 60-minute window by default', async (t) => {
  const server = await buildApp(t, { requestOtpIpLimit: 2, requestOtpPhoneLimit: 100, requestOtpLimit: 100 });
  const injectOtp = (mobileE164) => server.inject({
    method: 'POST',
    url: '/api/auth/request-otp',
    payload: { mobileE164 },
  });
  assert.equal((await injectOtp('+989121234505')).statusCode, 201);
  assert.equal((await injectOtp('+989121234506')).statusCode, 201);

  const blocked = await injectOtp('+989121234507');
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.headers['retry-after'], '3600', 'default window is 60 minutes');

  fixedNow = new Date(fixedNow.getTime() + 60 * 60_000);
  assert.equal((await injectOtp('+989121234508')).statusCode, 201, 'window elapsed → quota resets');
});

test('D-07: verify-otp blocks the 11th IP+phone attempt within 15 minutes', async (t) => {
  const server = await buildApp(t, { maxOtpAttempts: 100 });
  const otp = await requestOtp(server, '+989121234509');
  const wrongCode = otp.code === '000000' ? '000001' : '000000';
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const response = await server.inject({
      method: 'POST',
      url: '/api/auth/verify-otp',
      payload: { challengeId: otp.challengeId, code: wrongCode },
    });
    assert.equal(response.statusCode, 401, `attempt ${attempt}`);
  }
  const blocked = await server.inject({
    method: 'POST',
    url: '/api/auth/verify-otp',
    payload: { challengeId: otp.challengeId, code: wrongCode },
  });
  assert.equal(blocked.statusCode, 429);
  assert.deepEqual(blocked.json(), { error: 'rate_limited' });
  const pairRetry = Number(blocked.headers['retry-after']);
  assert.ok(pairRetry >= 1 && pairRetry <= 900, `retry-after=${pairRetry}`);

  const other = await requestOtp(server, '+989121234510');
  const otherWrong = other.code === '111111' ? '222222' : '111111';
  const otherResponse = await server.inject({
    method: 'POST',
    url: '/api/auth/verify-otp',
    payload: { challengeId: other.challengeId, code: otherWrong },
  });
  assert.equal(otherResponse.statusCode, 401, 'the pair bucket is per IP+phone, not per IP');
});

test('D-07: verify-otp blocks the 31st attempt per IP within 10 minutes', async (t) => {
  const server = await buildApp(t, { maxOtpAttempts: 1000, verifyPairLimit: 1000 });
  const otp = await requestOtp(server, '+989121234511');
  const wrongCode = otp.code === '000000' ? '000001' : '000000';
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    const response = await server.inject({
      method: 'POST',
      url: '/api/auth/verify-otp',
      payload: { challengeId: otp.challengeId, code: wrongCode },
    });
    assert.equal(response.statusCode, 401, `attempt ${attempt}`);
  }
  const blocked = await server.inject({
    method: 'POST',
    url: '/api/auth/verify-otp',
    payload: { challengeId: otp.challengeId, code: wrongCode },
  });
  assert.equal(blocked.statusCode, 429);
  const ipRetry = Number(blocked.headers['retry-after']);
  assert.ok(ipRetry >= 1 && ipRetry <= 600, `retry-after=${ipRetry}`);

  fixedNow = new Date(fixedNow.getTime() + 10 * 60_000 + 1);
  await prisma.otpChallenge.update({
    where: { id: otp.challengeId },
    data: { expiresAt: new Date(fixedNow.getTime() + 60_000) },
  });
  const afterWindow = await server.inject({
    method: 'POST',
    url: '/api/auth/verify-otp',
    payload: { challengeId: otp.challengeId, code: wrongCode },
  });
  assert.equal(afterWindow.statusCode, 401, 'the 10-minute IP window resets');
});

test('D-08-E: APPLICANT sessions idle out after 60 minutes and the rejection is audited as DENY', async (t) => {
  const server = await buildApp(t);
  const otp = await requestOtp(server, '+989121234512');
  const { response: verified, cookie } = await establishSession(server, otp);
  const userId = verified.json().userId;
  const alive = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(alive.statusCode, 200);

  fixedNow = new Date(fixedNow.getTime() + 61 * 60_000);
  const idle = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(idle.statusCode, 401);
  assert.deepEqual(idle.json(), { error: 'unauthorized' });

  const rejection = await prisma.auditEvent.findFirst({
    where: { action: 'auth.session.reject', actorUserId: userId, result: 'DENY' },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(rejection);
  assert.equal(rejection.reasonText, 'idle');
  assert.equal(rejection.entityType, 'Session');
});

test('an expired session is rejected and audited with result=DENY', async (t) => {
  const server = await buildApp(t);
  const otp = await requestOtp(server, '+989121234513');
  const { response: verified, cookie } = await establishSession(server, otp);
  const userId = verified.json().userId;
  await prisma.session.updateMany({
    where: { userId },
    data: { expiresAt: new Date(fixedNow.getTime() - 1) },
  });
  const expired = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(expired.statusCode, 401);
  const rejection = await prisma.auditEvent.findFirst({
    where: { action: 'auth.session.reject', actorUserId: userId, reasonText: 'expired' },
  });
  assert.ok(rejection);
  assert.equal(rejection.result, 'DENY');
});

test('D-08-E: lastSeenAt refreshes at most once per 60 seconds', async (t) => {
  const server = await buildApp(t);
  const otp = await requestOtp(server, '+989121234514');
  const { response: verified, cookie } = await establishSession(server, otp);
  const userId = verified.json().userId;
  const before = await prisma.session.findFirst({ where: { userId } });
  const initialLastSeen = before.lastSeenAt.getTime();

  fixedNow = new Date(fixedNow.getTime() + 30_000);
  const early = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(early.statusCode, 200);
  const afterThirty = await prisma.session.findFirst({ where: { userId } });
  assert.equal(afterThirty.lastSeenAt.getTime(), initialLastSeen, 'no refresh inside the 60s throttle');

  fixedNow = new Date(fixedNow.getTime() + 40_000);
  const later = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(later.statusCode, 200);
  const afterSeventy = await prisma.session.findFirst({ where: { userId } });
  assert.equal(afterSeventy.lastSeenAt.getTime(), fixedNow.getTime(), 'refresh happens once the 60s throttle elapsed');
});

test('D-08-E: idle policy follows the highest assigned role, not the active role, and reacts to revocation', async (t) => {
  const server = await buildApp(t);
  const mobileE164 = '+989121234515';
  const user = await createTestUser(mobileE164);
  const applicantRole = await prisma.role.findUnique({ where: { code: 'APPLICANT' } });
  const officerRole = await prisma.role.findUnique({ where: { code: 'VERIFICATION_OFFICER' } });
  await prisma.userRole.create({ data: { userId: user.id, roleId: applicantRole.id } });
  const officerMembership = await prisma.userRole.create({ data: { userId: user.id, roleId: officerRole.id } });

  const otp = await requestOtp(server, mobileE164);
  const { cookie } = await establishSession(server, otp);
  const selected = await server.inject({
    method: 'POST',
    url: '/api/me/active-role',
    headers: { cookie },
    payload: { roleCode: 'APPLICANT' },
  });
  assert.equal(selected.statusCode, 200);

  // Active role is APPLICANT (60m idle) but the highest role is VO (20m) — server-side policy wins.
  fixedNow = new Date(fixedNow.getTime() + 21 * 60_000);
  const idleUnderOfficer = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(idleUnderOfficer.statusCode, 401);

  await prisma.userRole.update({ where: { id: officerMembership.id }, data: { revokedAt: new Date() } });
  const otp2 = await requestOtp(server, mobileE164);
  const second = await establishSession(server, otp2);

  fixedNow = new Date(fixedNow.getTime() + 30 * 60_000);
  const aliveUnderApplicant = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie: second.cookie } });
  assert.equal(aliveUnderApplicant.statusCode, 200, 'after revocation the APPLICANT 60m policy applies');
});

test('D-08-E: cookie Max-Age equals the highest role\'s absolute timeout; «unset» keeps the 12h status quo', async (t) => {
  const server = await buildApp(t);

  async function loginWithRoles(mobileE164, roleCodes) {
    const user = await createTestUser(mobileE164);
    for (const code of roleCodes) {
      const role = await prisma.role.findUnique({ where: { code } });
      await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    }
    const otp = await requestOtp(server, mobileE164);
    const response = await server.inject({
      method: 'POST',
      url: '/api/auth/verify-otp',
      payload: { challengeId: otp.challengeId, code: otp.code },
    });
    assert.equal(response.statusCode, 200, response.body);
    const maxAge = /Max-Age=(\d+)/i.exec(String(response.headers['set-cookie']));
    assert.ok(maxAge, `missing Max-Age: ${response.headers['set-cookie']}`);
    return { userId: user.id, maxAge: Number(maxAge[1]), response };
  }

  const applicant = await loginWithRoles('+989121234516', ['APPLICANT']);
  assert.equal(applicant.maxAge, 7 * 24 * 60 * 60);

  const superAdmin = await loginWithRoles('+989121234517', ['SUPER_ADMIN']);
  assert.equal(superAdmin.maxAge, 4 * 60 * 60);

  const franchisor = await loginWithRoles('+989121234518', ['FRANCHISOR']);
  assert.equal(franchisor.maxAge, 12 * 60 * 60, 'FRANCHISOR absolute is «unset» → status-quo 12h');

  const admin = await loginWithRoles('+989121234519', ['ADMIN']);
  assert.equal(admin.maxAge, 12 * 60 * 60, 'ADMIN absolute is «unset» → status-quo 12h');

  const session = await prisma.session.findFirst({
    where: { userId: applicant.userId },
    orderBy: { createdAt: 'desc' },
  });
  assert.equal(session.expiresAt.getTime() - fixedNow.getTime(), 7 * 24 * 60 * 60 * 1000, 'DB expiry matches the cookie');
});

test('D-08-E: switching the active role never extends the session expiry', async (t) => {
  const server = await buildApp(t);
  const mobileE164 = '+989121234520';
  const user = await createTestUser(mobileE164);
  const applicantRole = await prisma.role.findUnique({ where: { code: 'APPLICANT' } });
  const franchisorRole = await prisma.role.findUnique({ where: { code: 'FRANCHISOR' } });
  await prisma.userRole.create({ data: { userId: user.id, roleId: applicantRole.id } });
  await prisma.userRole.create({ data: { userId: user.id, roleId: franchisorRole.id } });

  const otp = await requestOtp(server, mobileE164);
  const { cookie } = await establishSession(server, otp);
  const original = await prisma.session.findFirst({ where: { userId: user.id } });
  const originalExpiresAt = original.expiresAt.getTime();

  const toApplicant = await server.inject({
    method: 'POST',
    url: '/api/me/active-role',
    headers: { cookie },
    payload: { roleCode: 'APPLICANT' },
  });
  assert.equal(toApplicant.statusCode, 200);
  const afterFirst = await prisma.session.findFirst({ where: { userId: user.id } });
  assert.equal(afterFirst.expiresAt.getTime(), originalExpiresAt);

  const toFranchisor = await server.inject({
    method: 'POST',
    url: '/api/me/active-role',
    headers: { cookie },
    payload: { roleCode: 'FRANCHISOR' },
  });
  assert.equal(toFranchisor.statusCode, 200);
  const afterSecond = await prisma.session.findFirst({ where: { userId: user.id } });
  assert.equal(afterSecond.expiresAt.getTime(), originalExpiresAt);
});

test('D-08-E: FRANCHISOR keeps the status-quo session — no idle cutoff inside 12 hours', async (t) => {
  const server = await buildApp(t);
  const mobileE164 = '+989121234521';
  const user = await createTestUser(mobileE164);
  const franchisorRole = await prisma.role.findUnique({ where: { code: 'FRANCHISOR' } });
  await prisma.userRole.create({ data: { userId: user.id, roleId: franchisorRole.id } });

  const otp = await requestOtp(server, mobileE164);
  const { cookie } = await establishSession(server, otp);
  const initial = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(initial.statusCode, 200);

  fixedNow = new Date(fixedNow.getTime() + 11 * 60 * 60_000);
  const later = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie } });
  assert.equal(later.statusCode, 200, 'FRANCHISOR idle is «unset» — no cutoff before the 12h absolute');
});

test('D-08-E: ADMIN idles after 30 minutes and SUPER_ADMIN after 15', async (t) => {
  const server = await buildApp(t);
  const adminUser = await createTestUser('+989121234522');
  const adminRole = await prisma.role.findUnique({ where: { code: 'ADMIN' } });
  await prisma.userRole.create({ data: { userId: adminUser.id, roleId: adminRole.id } });
  const saUser = await createTestUser('+989121234523');
  const saRole = await prisma.role.findUnique({ where: { code: 'SUPER_ADMIN' } });
  await prisma.userRole.create({ data: { userId: saUser.id, roleId: saRole.id } });

  const adminOtp = await requestOtp(server, '+989121234522');
  const adminSession = await establishSession(server, adminOtp);
  const saOtp = await requestOtp(server, '+989121234523');
  const saSession = await establishSession(server, saOtp);
  assert.equal((await server.inject({ method: 'GET', url: '/api/me', headers: { cookie: adminSession.cookie } })).statusCode, 200);
  assert.equal((await server.inject({ method: 'GET', url: '/api/me', headers: { cookie: saSession.cookie } })).statusCode, 200);

  fixedNow = new Date(fixedNow.getTime() + 16 * 60_000);
  const saIdle = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie: saSession.cookie } });
  assert.equal(saIdle.statusCode, 401, 'SUPER_ADMIN idles after 15 minutes');

  fixedNow = new Date(fixedNow.getTime() + 15 * 60_000);
  const adminIdle = await server.inject({ method: 'GET', url: '/api/me', headers: { cookie: adminSession.cookie } });
  assert.equal(adminIdle.statusCode, 401, 'ADMIN idles after 30 minutes');
});
