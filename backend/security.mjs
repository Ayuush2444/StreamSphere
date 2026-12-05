import { createHmac, randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export const digest = value => createHash('sha256').update(value).digest('hex');
export const opaque = () => randomBytes(32).toString('base64url');
export const passwordHash = (password, salt = randomBytes(16).toString('hex')) =>
  salt + ':' + scryptSync(password, salt, 64).toString('hex');

export function equal(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const matchesPassword = (value, stored) => equal(passwordHash(value, stored.split(':')[0]), stored);
export const signature = (body, secret) => createHmac('sha256', secret).update(body).digest('base64url');

export function sign(claims, purpose, secret, ttl, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({...claims, purpose, exp: now + ttl})).toString('base64url');
  return body + '.' + signature(body, secret);
}

export function verify(token, purpose, secret, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [body, mac, extra] = token.split('.');
  if (!body || !mac || extra !== undefined || !equal(signature(body, secret), mac)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, 'base64url'));
    return claims.purpose === purpose && Number.isSafeInteger(claims.exp) && claims.exp > now ? claims : null;
  } catch {
    return null;
  }
}

export function playbackDecision({ published, ready, premium, status, expiresAt, entitled }, now = Date.now()) {
  if (!published || !ready) return 'MEDIA_UNAVAILABLE';
  if (premium && (status !== 'active' || !(new Date(expiresAt).getTime() > now) || !entitled)) return 'ENTITLEMENT_REQUIRED';
  return null;
}
