'use strict';

// D-08-E session policy (FP007_CTO_DECISIONS.md §۲.۱) — the single server-side
// module mapping each role to its { idle, absolute } timeouts. The policy is
// chosen by the highest assigned role (computed here, server-side only; the UI
// never decides). Roles whose value stays open («unset») keep the status-quo
// behaviour: a null idleSeconds means no idle cutoff, and a null
// absoluteSeconds falls back to FALLBACK_ABSOLUTE_SECONDS (the legacy 12h).

const FALLBACK_ABSOLUTE_SECONDS = 12 * 60 * 60;
const LAST_SEEN_THROTTLE_MS = 60_000;

// Highest-role order used to pick the policy:
//   SUPER_ADMIN > ADMIN > VERIFICATION_OFFICER > FRANCHISOR > APPLICANT
// Working assumption confirmed for implementation — «فرض، در انتظار تأیید مالک»
// (annotated in FP007_CTO_DECISIONS.md §۲.۱).
const ROLE_RANK = Object.freeze({
  SUPER_ADMIN: 50,
  ADMIN: 40,
  VERIFICATION_OFFICER: 30,
  FRANCHISOR: 20,
  APPLICANT: 10,
});

const SESSION_POLICY = Object.freeze({
  APPLICANT: Object.freeze({ idleSeconds: 60 * 60, absoluteSeconds: 7 * 24 * 60 * 60 }),
  FRANCHISOR: Object.freeze({ idleSeconds: null, absoluteSeconds: null }),
  VERIFICATION_OFFICER: Object.freeze({ idleSeconds: 20 * 60, absoluteSeconds: 8 * 60 * 60 }),
  ADMIN: Object.freeze({ idleSeconds: 30 * 60, absoluteSeconds: null }),
  SUPER_ADMIN: Object.freeze({ idleSeconds: 15 * 60, absoluteSeconds: 4 * 60 * 60 }),
});

function resolveSessionPolicy(roleCodes) {
  let bestCode = null;
  let bestRank = -1;
  for (const code of roleCodes) {
    const rank = ROLE_RANK[code] ?? 0;
    if (rank > bestRank) {
      bestRank = rank;
      bestCode = code;
    }
  }
  const policy = bestCode === null ? null : SESSION_POLICY[bestCode];
  if (!policy) {
    return { roleCode: bestCode, idleSeconds: null, absoluteSeconds: FALLBACK_ABSOLUTE_SECONDS };
  }
  return {
    roleCode: bestCode,
    idleSeconds: policy.idleSeconds,
    absoluteSeconds: policy.absoluteSeconds === null ? FALLBACK_ABSOLUTE_SECONDS : policy.absoluteSeconds,
  };
}

function isIdleExpired(policy, lastSeenAtMs, nowMs) {
  if (policy.idleSeconds === null) return false;
  return nowMs - lastSeenAtMs > policy.idleSeconds * 1000;
}

function shouldTouchLastSeen(lastSeenAtMs, nowMs) {
  return nowMs - lastSeenAtMs >= LAST_SEEN_THROTTLE_MS;
}

module.exports = {
  FALLBACK_ABSOLUTE_SECONDS,
  LAST_SEEN_THROTTLE_MS,
  ROLE_RANK,
  SESSION_POLICY,
  resolveSessionPolicy,
  isIdleExpired,
  shouldTouchLastSeen,
};
