import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const MAPS_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

function getMapsApiKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
}

// --- Security Helpers ---
function hashSecret(value: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifySecret(value: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(value, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function constantTimeStringMatch(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include at least one special character.';
  return null;
}

function normalizeIdentifier(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  const digits = trimmed.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+254')) return digits.slice(1);
  if (digits.startsWith('0')) return `254${digits.slice(1)}`;
  return digits;
}

interface TokenPayload {
  sub: string;
  role: 'user' | 'business' | 'admin';
  tv: number;
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>, ttlSeconds = 60 * 60 * 24): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!constantTimeStringMatch(providedSig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// --- In-Memory Auth & Rate-Limit Stores ---
interface StoredUser {
  id: string;
  name: string;
  identifier: string;
  county: string;
  subcounty: string;
  role: 'user' | 'business';
  passwordHash: string;
  passwordSalt: string;
  securityQuestion: string;
  securityAnswerHash: string;
  securityAnswerSalt: string;
  twoFactorEnabled: boolean;
  verified: boolean;
  tokenVersion: number;
  createdAt: string;
  lastLoginAt: string | null;
}

interface OtpChallenge {
  id: string;
  userId: string;
  purpose: 'signup' | 'login';
  otpHash: string;
  otpSalt: string;
  attempts: number;
  expiresAt: number;
}

interface RateLimitEntry {
  failures: number;
  lockedUntil: number;
}

const usersById = new globalThis.Map<string, StoredUser>();
const usersByIdentifier = new globalThis.Map<string, StoredUser>();
const otpChallenges = new globalThis.Map<string, OtpChallenge>();
const loginRateLimits = new globalThis.Map<string, RateLimitEntry>();

const MAX_AUTH_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

let adminStore: {
  businessName: string;
  phone: string;
  passcodeHash: string;
  passcodeSalt: string;
  tokenVersion: number;
} | null = null;
let adminTokenVersionEnv = 1;

function checkRateLimit(key: string): { blocked: boolean; retryAfterSec: number } {
  const entry = loginRateLimits.get(key);
  if (!entry) return { blocked: false, retryAfterSec: 0 };
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return { blocked: true, retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    loginRateLimits.delete(key);
  }
  return { blocked: false, retryAfterSec: 0 };
}

function recordFailure(key: string): void {
  const existing = loginRateLimits.get(key) || { failures: 0, lockedUntil: 0 };
  const nextFailures = existing.failures + 1;
  loginRateLimits.set(key, {
    failures: nextFailures,
    lockedUntil: nextFailures >= MAX_AUTH_FAILURES ? Date.now() + LOCKOUT_MS : 0,
  });
}

function clearFailures(key: string): void {
  loginRateLimits.delete(key);
}

function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    name: u.name,
    identifier: u.identifier,
    county: u.county,
    subcounty: u.subcounty,
    type: u.role,
    twoFactorEnabled: u.twoFactorEnabled,
    verified: u.verified,
    securityQuestion: u.securityQuestion,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

interface AuthedRequest extends Request {
  authPayload?: TokenPayload;
  authedUser?: StoredUser;
}

function requireUserAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = token ? verifyToken(token) : null;
  if (!payload || (payload.role !== 'user' && payload.role !== 'business')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const user = usersById.get(payload.sub);
  if (!user || !user.verified || user.tokenVersion !== payload.tv) {
    res.status(401).json({ error: 'Session expired or revoked. Please sign in again.' });
    return;
  }
  req.authPayload = payload;
  req.authedUser = user;
  next();
}

function requireAdminAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = token ? verifyToken(token) : null;
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ error: 'Business Admin authorization required.' });
    return;
  }
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  const expectedTv = envPass ? adminTokenVersionEnv : adminStore?.tokenVersion ?? 0;
  if (payload.tv !== expectedTv) {
    res.status(401).json({ error: 'Admin session expired.' });
    return;
  }
  req.authPayload = payload;
  next();
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // --- Google Maps Platform Proxy Routes (Server-Side Key & Attribution) ---
  app.post('/api/location/geolocate', async (_req: Request, res: Response) => {
    const apiKey = getMapsApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured.' });
      return;
    }

    try {
      const response = await fetch(
        `https://www.googleapis.com/geolocation/v1/geolocate?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Maps-Solution-ID': MAPS_ATTRIBUTION_ID,
          },
          body: JSON.stringify({ considerIp: true }),
        }
      );

      const data = (await response.json()) as {
        location?: { lat: number; lng: number };
        accuracy?: number;
        error?: { code?: number; status?: string; message?: string };
      };

      if (response.status === 429 || data.error?.status === 'RESOURCE_EXHAUSTED') {
        res.status(429).json({
          quotaExceeded: true,
          error: 'Google Maps geolocation quota exceeded.',
        });
        return;
      }

      if (!response.ok || !data.location) {
        res.status(response.status || 502).json({
          error: data.error?.message || 'Unable to detect location via Google Maps.',
        });
        return;
      }

      res.json({
        lat: data.location.lat,
        lng: data.location.lng,
        accuracy: data.accuracy ?? null,
      });
    } catch {
      res.status(502).json({ error: 'Failed to reach Google Maps Geolocation service.' });
    }
  });

  app.get('/api/location/reverse', async (req: Request, res: Response) => {
    const apiKey = getMapsApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured.' });
      return;
    }

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    try {
      const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      url.searchParams.set('location.latitude', String(lat));
      url.searchParams.set('location.longitude', String(lng));
      url.searchParams.set('languageCode', 'en');

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents',
          'X-Goog-Maps-Solution-ID': MAPS_ATTRIBUTION_ID,
        },
      });

      const data = (await response.json()) as {
        results?: Array<{
          placeId?: string;
          formattedAddress?: string;
          addressComponents?: Array<{
            longText?: string;
            shortText?: string;
            types?: string[];
          }>;
        }>;
        error?: { code?: number; status?: string; message?: string };
      };

      if (response.status === 429 || data.error?.status === 'RESOURCE_EXHAUSTED') {
        res.status(429).json({
          quotaExceeded: true,
          error: 'Google Maps geocoding quota exceeded.',
        });
        return;
      }

      if (!response.ok) {
        res.status(response.status || 502).json({
          error: data.error?.message || 'Reverse geocoding failed.',
        });
        return;
      }

      const top = data.results?.[0];
      const components = top?.addressComponents || [];
      const pick = (type: string) =>
        components.find((c) => c.types?.includes(type))?.longText || '';

      const neighborhood =
        pick('sublocality_level_1') ||
        pick('neighborhood') ||
        pick('sublocality') ||
        pick('route');
      const city = pick('locality') || pick('administrative_area_level_2');
      const county = pick('administrative_area_level_1');

      const areaName =
        [neighborhood, city || county].filter(Boolean).join(', ') ||
        top?.formattedAddress ||
        `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

      res.json({
        placeId: top?.placeId || null,
        formattedAddress: top?.formattedAddress || areaName,
        areaName,
        county: county || city || '',
        subcounty: neighborhood || city || '',
      });
    } catch {
      res.status(502).json({ error: 'Failed to reach Google Maps Geocoding service.' });
    }
  });

  // --- Secure Auth Routes ---
  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const {
      name,
      identifier,
      password,
      county,
      subcounty,
      role,
      securityQuestion,
      securityAnswer,
    } = req.body as Record<string, unknown>;

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'Enter your full name (2–80 characters).' });
      return;
    }
    if (typeof identifier !== 'string' || identifier.trim().length < 5 || identifier.trim().length > 100) {
      res.status(400).json({ error: 'Enter a valid phone number or email address.' });
      return;
    }

    const normId = normalizeIdentifier(identifier);
    const isEmail = normId.includes('@') && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normId);
    const isPhone = !normId.includes('@') && /^\d{10,15}$/.test(normId);
    if (!isEmail && !isPhone) {
      res.status(400).json({ error: 'Provide a valid email address or Kenyan phone number.' });
      return;
    }

    const pwError = validatePasswordStrength(String(password ?? ''));
    if (pwError) {
      res.status(400).json({ error: pwError });
      return;
    }

    if (typeof securityQuestion !== 'string' || securityQuestion.trim().length < 5) {
      res.status(400).json({ error: 'Select a security recovery question.' });
      return;
    }
    if (typeof securityAnswer !== 'string' || securityAnswer.trim().length < 2) {
      res.status(400).json({ error: 'Enter a security answer (at least 2 characters).' });
      return;
    }

    const existing = usersByIdentifier.get(normId);
    if (existing && existing.verified) {
      res.status(409).json({ error: 'An account with this phone or email already exists.' });
      return;
    }

    const pwHashed = hashSecret(String(password));
    const secHashed = hashSecret(securityAnswer.trim().toLowerCase());
    const userId = existing?.id || `usr_${crypto.randomUUID()}`;

    const user: StoredUser = {
      id: userId,
      name: name.trim(),
      identifier: normId,
      county: typeof county === 'string' && county.trim() ? county.trim() : 'Nairobi',
      subcounty: typeof subcounty === 'string' && subcounty.trim() ? subcounty.trim() : 'Westlands',
      role: role === 'business' ? 'business' : 'user',
      passwordHash: pwHashed.hash,
      passwordSalt: pwHashed.salt,
      securityQuestion: securityQuestion.trim(),
      securityAnswerHash: secHashed.hash,
      securityAnswerSalt: secHashed.salt,
      twoFactorEnabled: true,
      verified: false,
      tokenVersion: 1,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };

    usersById.set(userId, user);
    usersByIdentifier.set(normId, user);

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHashed = hashSecret(otp);
    const challengeId = `chl_${crypto.randomUUID()}`;
    otpChallenges.set(challengeId, {
      id: challengeId,
      userId,
      purpose: 'signup',
      otpHash: otpHashed.hash,
      otpSalt: otpHashed.salt,
      attempts: 0,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    res.status(201).json({
      challengeId,
      expiresInSec: 300,
      ...(IS_PROD ? {} : { previewOtp: otp }),
    });
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const { challengeId, otp } = req.body as Record<string, unknown>;
    if (typeof challengeId !== 'string' || typeof otp !== 'string' || !/^\d{6}$/.test(otp.trim())) {
      res.status(400).json({ error: 'Enter a valid 6-digit verification code.' });
      return;
    }

    const challenge = otpChallenges.get(challengeId);
    if (!challenge) {
      res.status(400).json({ error: 'Verification challenge not found or expired.' });
      return;
    }

    if (Date.now() > challenge.expiresAt) {
      otpChallenges.delete(challengeId);
      res.status(400).json({ error: 'Verification code expired. Please request a new one.' });
      return;
    }

    if (challenge.attempts >= 5) {
      otpChallenges.delete(challengeId);
      res.status(429).json({ error: 'Too many incorrect codes. Start verification again.' });
      return;
    }

    const valid = verifySecret(otp.trim(), challenge.otpSalt, challenge.otpHash);
    if (!valid) {
      challenge.attempts += 1;
      res.status(401).json({ error: `Incorrect code. ${5 - challenge.attempts} attempts remaining.` });
      return;
    }

    otpChallenges.delete(challengeId);
    const user = usersById.get(challenge.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    user.verified = true;
    user.lastLoginAt = new Date().toISOString();
    clearFailures(`login:${user.identifier}`);

    const token = signToken({ sub: user.id, role: user.role, tv: user.tokenVersion });
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, password } = req.body as Record<string, unknown>;
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Phone/email and password are required.' });
      return;
    }

    const normId = normalizeIdentifier(identifier);
    const rateKey = `login:${normId}`;
    const rate = checkRateLimit(rateKey);
    if (rate.blocked) {
      res.status(429).json({
        error: `Account temporarily locked after failed attempts. Retry in ${Math.ceil(rate.retryAfterSec / 60)} min.`,
      });
      return;
    }

    const user = usersByIdentifier.get(normId);
    if (!user || !user.verified || !verifySecret(password, user.passwordSalt, user.passwordHash)) {
      recordFailure(rateKey);
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    clearFailures(rateKey);

    if (user.twoFactorEnabled) {
      const otp = String(crypto.randomInt(100000, 1000000));
      const otpHashed = hashSecret(otp);
      const challengeId = `chl_${crypto.randomUUID()}`;
      otpChallenges.set(challengeId, {
        id: challengeId,
        userId: user.id,
        purpose: 'login',
        otpHash: otpHashed.hash,
        otpSalt: otpHashed.salt,
        attempts: 0,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });

      res.json({
        requiresOtp: true,
        challengeId,
        expiresInSec: 300,
        ...(IS_PROD ? {} : { previewOtp: otp }),
      });
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    const token = signToken({ sub: user.id, role: user.role, tv: user.tokenVersion });
    res.json({ requiresOtp: false, token, user: sanitizeUser(user) });
  });

  app.get('/api/auth/me', requireUserAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: sanitizeUser(req.authedUser!) });
  });

  app.post('/api/auth/change-password', requireUserAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authedUser!;
    const { currentPassword, newPassword } = req.body as Record<string, unknown>;
    if (typeof currentPassword !== 'string' || !verifySecret(currentPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const pwError = validatePasswordStrength(String(newPassword ?? ''));
    if (pwError) {
      res.status(400).json({ error: pwError });
      return;
    }

    const updated = hashSecret(String(newPassword));
    user.passwordHash = updated.hash;
    user.passwordSalt = updated.salt;
    user.tokenVersion += 1;

    const token = signToken({ sub: user.id, role: user.role, tv: user.tokenVersion });
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/toggle-2fa', requireUserAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authedUser!;
    const { enabled } = req.body as Record<string, unknown>;
    user.twoFactorEnabled = Boolean(enabled);
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/revoke-sessions', requireUserAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authedUser!;
    user.tokenVersion += 1;
    res.json({ revoked: true });
  });

  app.post('/api/auth/recover', (req: Request, res: Response) => {
    const { identifier, securityAnswer, newPassword } = req.body as Record<string, unknown>;
    if (typeof identifier !== 'string' || typeof securityAnswer !== 'string') {
      res.status(400).json({ error: 'Identifier and security answer are required.' });
      return;
    }

    const normId = normalizeIdentifier(identifier);
    const rateKey = `recover:${normId}`;
    const rate = checkRateLimit(rateKey);
    if (rate.blocked) {
      res.status(429).json({
        error: `Too many recovery attempts. Retry in ${Math.ceil(rate.retryAfterSec / 60)} min.`,
      });
      return;
    }

    const user = usersByIdentifier.get(normId);
    if (
      !user ||
      !user.verified ||
      !verifySecret(securityAnswer.trim().toLowerCase(), user.securityAnswerSalt, user.securityAnswerHash)
    ) {
      recordFailure(rateKey);
      res.status(401).json({ error: 'Recovery verification failed.' });
      return;
    }

    const pwError = validatePasswordStrength(String(newPassword ?? ''));
    if (pwError) {
      res.status(400).json({ error: pwError });
      return;
    }

    clearFailures(rateKey);
    const updated = hashSecret(String(newPassword));
    user.passwordHash = updated.hash;
    user.passwordSalt = updated.salt;
    user.tokenVersion += 1;
    res.json({ recovered: true });
  });

  // --- Business Admin Setup / Auth Routes ---
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    res.json({
      envConfigured: Boolean(envPass),
      claimed: Boolean(envPass || adminStore),
      businessName: adminStore?.businessName || null,
    });
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass || adminStore) {
      res.status(409).json({ error: 'Business Admin passcode is already configured. Please sign in.' });
      return;
    }

    const { businessName, phone, passcode } = req.body as Record<string, unknown>;
    if (typeof businessName !== 'string' || businessName.trim().length < 2) {
      res.status(400).json({ error: 'Enter your business name.' });
      return;
    }
    const pwError = validatePasswordStrength(String(passcode ?? ''));
    if (pwError) {
      res.status(400).json({ error: pwError.replace('Password', 'Admin passcode') });
      return;
    }

    const hashed = hashSecret(String(passcode));
    adminStore = {
      businessName: businessName.trim(),
      phone: typeof phone === 'string' ? phone.trim() : '',
      passcodeHash: hashed.hash,
      passcodeSalt: hashed.salt,
      tokenVersion: 1,
    };

    const token = signToken({ sub: 'admin', role: 'admin', tv: adminStore.tokenVersion });
    res.status(201).json({
      token,
      business: { name: adminStore.businessName, phone: adminStore.phone },
    });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const rate = checkRateLimit('admin:login');
    if (rate.blocked) {
      res.status(429).json({ error: `Too many admin attempts. Retry in ${Math.ceil(rate.retryAfterSec / 60)} min.` });
      return;
    }

    const { businessName, phone, passcode } = req.body as Record<string, unknown>;
    if (typeof passcode !== 'string' || !passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass) {
      if (!constantTimeStringMatch(passcode, envPass)) {
        recordFailure('admin:login');
        res.status(401).json({ error: 'Invalid Business Admin passcode.' });
        return;
      }
      clearFailures('admin:login');
      const token = signToken({ sub: 'admin', role: 'admin', tv: adminTokenVersionEnv });
      res.json({
        token,
        business: {
          name: typeof businessName === 'string' && businessName.trim() ? businessName.trim() : 'Verified Business',
          phone: typeof phone === 'string' ? phone.trim() : '',
        },
      });
      return;
    }

    if (!adminStore || !verifySecret(passcode, adminStore.passcodeSalt, adminStore.passcodeHash)) {
      recordFailure('admin:login');
      res.status(401).json({ error: 'Invalid Business Admin passcode.' });
      return;
    }

    clearFailures('admin:login');
    const token = signToken({ sub: 'admin', role: 'admin', tv: adminStore.tokenVersion });
    res.json({
      token,
      business: { name: adminStore.businessName, phone: adminStore.phone },
    });
  });

  app.post('/api/admin/products', requireAdminAuth, (req: AuthedRequest, res: Response) => {
    const { name, price, cat } = req.body as Record<string, unknown>;
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
      res.status(400).json({ error: 'Enter a valid product name.' });
      return;
    }
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 1000000) {
      res.status(400).json({ error: 'Enter a valid price in KES.' });
      return;
    }
    const category = cat === 'Mboga' || cat === 'Food' ? cat : 'Duka';
    res.status(201).json({
      id: `soko-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      price: Math.round(parsedPrice),
      cat: category,
    });
  });

  // --- Safaricom Daraja M-PESA Live Transaction Routes ---
  interface ServerMpesaTx {
    id: string;
    items: string;
    amount: number;
    phone: string;
    accountReference: string;
    transactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
    status: 'Pending' | 'Paid' | 'Failed';
    mode: 'daraja' | 'sandbox-local';
    checkoutRequestId?: string;
    merchantRequestId?: string;
    mpesaCode?: string;
    resultDesc?: string;
    createdAt: string;
    createdAtMs: number;
  }

  const mpesaTransactions = new globalThis.Map<string, ServerMpesaTx>();
  const mpesaByCheckoutId = new globalThis.Map<string, string>();
  const INITIAL_WALLET_BASE_KES = 12450;

  function getDarajaConfig() {
    const env = process.env.MPESA_ENV === 'production' ? 'production' : 'sandbox';
    const consumerKey = (process.env.MPESA_CONSUMER_KEY || '').trim();
    const consumerSecret = (process.env.MPESA_CONSUMER_SECRET || '').trim();
    const shortcode = (process.env.MPESA_SHORTCODE || '').trim();
    const tillNumber = (process.env.MPESA_TILL_NUMBER || '').trim();
    const passkey = (process.env.MPESA_PASSKEY || '').trim();
    const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
    const callbackUrl =
      (process.env.MPESA_CALLBACK_URL || '').trim() ||
      (appUrl ? `${appUrl}/api/mpesa/callback` : '');
    const baseUrl = env === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
    const liveConfigured = Boolean(consumerKey && consumerSecret && shortcode && passkey);
    return {
      env,
      consumerKey,
      consumerSecret,
      shortcode,
      tillNumber,
      passkey,
      callbackUrl,
      baseUrl,
      liveConfigured,
    } as const;
  }

  function getKenyanTimestamp(): string {
    const eat = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      String(eat.getUTCFullYear()) +
      pad(eat.getUTCMonth() + 1) +
      pad(eat.getUTCDate()) +
      pad(eat.getUTCHours()) +
      pad(eat.getUTCMinutes()) +
      pad(eat.getUTCSeconds())
    );
  }

  function normalizeMpesaPhone(raw: string): string | null {
    const digits = raw.replace(/[\s\-()]/g, '').replace(/^\+/, '');
    let normalized = digits;
    if (normalized.startsWith('0')) normalized = `254${normalized.slice(1)}`;
    else if (normalized.startsWith('7') || normalized.startsWith('1')) normalized = `254${normalized}`;
    return /^254[17]\d{8}$/.test(normalized) ? normalized : null;
  }

  async function fetchDarajaToken(
    baseUrl: string,
    consumerKey: string,
    consumerSecret: string
  ): Promise<string> {
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const res = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` },
    });
    if (!res.ok) {
      throw new Error(`Daraja OAuth failed (${res.status})`);
    }
    const data = (await res.json()) as { access_token?: string };
    if (!data.access_token) {
      throw new Error('Daraja OAuth response missing access_token');
    }
    return data.access_token;
  }

  function generateReceiptCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'SJ';
    for (let i = 0; i < 8; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    return code;
  }

  function listPublicTransactions() {
    return Array.from(mpesaTransactions.values())
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map(({ createdAtMs: _ts, merchantRequestId: _m, ...rest }) => rest);
  }

  function computeWalletBalance() {
    let paidSum = 0;
    for (const tx of mpesaTransactions.values()) {
      if (tx.status === 'Paid') paidSum += tx.amount;
    }
    return INITIAL_WALLET_BASE_KES + paidSum;
  }

  app.get('/api/mpesa/config', (_req: Request, res: Response) => {
    const cfg = getDarajaConfig();
    const masked = cfg.shortcode
      ? `${'*'.repeat(Math.max(0, cfg.shortcode.length - 3))}${cfg.shortcode.slice(-3)}`
      : null;
    res.json({
      liveConfigured: cfg.liveConfigured,
      environment: cfg.env,
      shortcodeMasked: masked,
      tillConfigured: Boolean(cfg.tillNumber),
    });
  });

  app.get('/api/mpesa/transactions', (_req: Request, res: Response) => {
    res.json({
      transactions: listPublicTransactions(),
      walletBalance: computeWalletBalance(),
    });
  });

  app.post('/api/mpesa/stk-push', async (req: Request, res: Response) => {
    const { phone, amount, items, accountReference, transactionType } = req.body as Record<
      string,
      unknown
    >;
    const normalizedPhone = typeof phone === 'string' ? normalizeMpesaPhone(phone) : null;
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Enter a valid Kenyan M-PESA phone number (e.g. 0712 345 678).' });
      return;
    }

    const parsedAmount = Math.round(Number(amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1 || parsedAmount > 150000) {
      res.status(400).json({ error: 'Enter a valid amount between KES 1 and KES 150,000.' });
      return;
    }

    const itemsDesc =
      typeof items === 'string' && items.trim()
        ? items.trim().slice(0, 120)
        : 'Jirani Payment';
    const rawRef = typeof accountReference === 'string' ? accountReference.trim() : '';
    const ref = rawRef.replace(/[^A-Za-z0-9\-_ ]/g, '').slice(0, 12) || `JRN${crypto.randomInt(1000, 9999)}`;
    const txType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline' =
      transactionType === 'CustomerBuyGoodsOnline'
        ? 'CustomerBuyGoodsOnline'
        : 'CustomerPayBillOnline';

    const cfg = getDarajaConfig();
    const txId = `TX-${Date.now()}-${crypto.randomInt(100, 999)}`;
    const createdAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (cfg.liveConfigured) {
      if (!cfg.callbackUrl) {
        res.status(500).json({
          error: 'MPESA_CALLBACK_URL or APP_URL must be configured for live Daraja STK Push.',
        });
        return;
      }

      if (txType === 'CustomerBuyGoodsOnline' && !cfg.tillNumber && cfg.shortcode === '174379') {
        res.status(400).json({
          error:
            'Sandbox Paybill shortcode ***379 supports Paybill (CustomerPayBillOnline). Add MPESA_TILL_NUMBER in Secrets for Buy Goods (Till).',
        });
        return;
      }

      try {
        const accessToken = await fetchDarajaToken(
          cfg.baseUrl,
          cfg.consumerKey,
          cfg.consumerSecret
        );
        const timestamp = getKenyanTimestamp();
        const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString(
          'base64'
        );
        const partyB =
          txType === 'CustomerBuyGoodsOnline' && cfg.tillNumber
            ? cfg.tillNumber
            : cfg.shortcode;

        const stkRes = await fetch(`${cfg.baseUrl}/mpesa/stkpush/v1/processrequest`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            BusinessShortCode: cfg.shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: txType,
            Amount: parsedAmount,
            PartyA: normalizedPhone,
            PartyB: partyB,
            PhoneNumber: normalizedPhone,
            CallBackURL: cfg.callbackUrl,
            AccountReference: ref,
            TransactionDesc: itemsDesc.slice(0, 13) || 'Jirani',
          }),
        });

        const stkData = (await stkRes.json()) as {
          MerchantRequestID?: string;
          CheckoutRequestID?: string;
          ResponseCode?: string;
          ResponseDescription?: string;
          CustomerMessage?: string;
          errorMessage?: string;
        };

        if (!stkRes.ok || stkData.ResponseCode !== '0' || !stkData.CheckoutRequestID) {
          res.status(502).json({
            error:
              stkData.errorMessage ||
              stkData.ResponseDescription ||
              'Safaricom Daraja rejected the STK Push request.',
          });
          return;
        }

        const tx: ServerMpesaTx = {
          id: txId,
          items: itemsDesc,
          amount: parsedAmount,
          phone: normalizedPhone,
          accountReference: ref,
          transactionType: txType,
          status: 'Pending',
          mode: 'daraja',
          checkoutRequestId: stkData.CheckoutRequestID,
          merchantRequestId: stkData.MerchantRequestID,
          resultDesc: stkData.CustomerMessage || 'STK Push sent to your phone.',
          createdAt,
          createdAtMs: Date.now(),
        };

        mpesaTransactions.set(txId, tx);
        mpesaByCheckoutId.set(stkData.CheckoutRequestID, txId);

        res.status(201).json({
          mode: 'daraja',
          transaction: tx,
          customerMessage: stkData.CustomerMessage || 'Check your phone and enter M-PESA PIN.',
          walletBalance: computeWalletBalance(),
        });
        return;
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to communicate with Safaricom Daraja API.',
        });
        return;
      }
    }

    // Local server-backed test STK mode when Daraja keys are not yet configured
    const checkoutRequestId = `ws_CO_${Date.now()}_${crypto.randomInt(1000, 9999)}`;
    const tx: ServerMpesaTx = {
      id: txId,
      items: itemsDesc,
      amount: parsedAmount,
      phone: normalizedPhone,
      accountReference: ref,
      transactionType: txType,
      status: 'Pending',
      mode: 'sandbox-local',
      checkoutRequestId,
      resultDesc: 'Awaiting test PIN confirmation',
      createdAt,
      createdAtMs: Date.now(),
    };
    mpesaTransactions.set(txId, tx);
    mpesaByCheckoutId.set(checkoutRequestId, txId);

    res.status(201).json({
      mode: 'sandbox-local',
      transaction: tx,
      customerMessage: 'Test STK prompt issued (configure MPESA_* secrets for live Safaricom pushes).',
      walletBalance: computeWalletBalance(),
    });
  });

  app.post('/api/mpesa/callback', (req: Request, res: Response) => {
    const body = req.body as {
      Body?: {
        stkCallback?: {
          CheckoutRequestID?: string;
          ResultCode?: number;
          ResultDesc?: string;
          CallbackMetadata?: {
            Item?: Array<{ Name?: string; Value?: unknown }>;
          };
        };
      };
    };

    const callback = body?.Body?.stkCallback;
    const checkoutId = callback?.CheckoutRequestID;
    if (typeof checkoutId === 'string') {
      const txId = mpesaByCheckoutId.get(checkoutId);
      const tx = txId ? mpesaTransactions.get(txId) : undefined;
      if (tx && tx.status === 'Pending') {
        if (callback?.ResultCode === 0) {
          const metaItems = callback.CallbackMetadata?.Item || [];
          const receiptItem = metaItems.find((i) => i.Name === 'MpesaReceiptNumber');
          tx.status = 'Paid';
          tx.mpesaCode =
            typeof receiptItem?.Value === 'string' ? receiptItem.Value : generateReceiptCode();
          tx.resultDesc = callback.ResultDesc || 'Confirmed via M-PESA';
        } else {
          tx.status = 'Failed';
          tx.resultDesc = callback?.ResultDesc || 'Payment cancelled or failed';
        }
      }
    }

    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  });

  app.get('/api/mpesa/status/:id', async (req: Request, res: Response) => {
    const rawId = String(req.params.id || '');
    const resolvedId = mpesaTransactions.has(rawId) ? rawId : mpesaByCheckoutId.get(rawId);
    const tx = resolvedId ? mpesaTransactions.get(resolvedId) : undefined;
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }

    if (tx.mode === 'daraja' && tx.status === 'Pending' && tx.checkoutRequestId) {
      const cfg = getDarajaConfig();
      if (cfg.liveConfigured) {
        try {
          const accessToken = await fetchDarajaToken(
            cfg.baseUrl,
            cfg.consumerKey,
            cfg.consumerSecret
          );
          const timestamp = getKenyanTimestamp();
          const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString(
            'base64'
          );

          const queryRes = await fetch(`${cfg.baseUrl}/mpesa/stkpushquery/v1/query`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              BusinessShortCode: cfg.shortcode,
              Password: password,
              Timestamp: timestamp,
              CheckoutRequestID: tx.checkoutRequestId,
            }),
          });

          const qData = (await queryRes.json()) as {
            ResultCode?: string | number;
            ResultDesc?: string;
          };

          if (qData.ResultCode !== undefined) {
            const codeNum = Number(qData.ResultCode);
            if (codeNum === 0) {
              tx.status = 'Paid';
              tx.mpesaCode = tx.mpesaCode || generateReceiptCode();
              tx.resultDesc = qData.ResultDesc || 'Service request processed successfully.';
            } else if (Number.isFinite(codeNum)) {
              tx.status = 'Failed';
              tx.resultDesc = qData.ResultDesc || 'Transaction was cancelled or timed out.';
            }
          }
        } catch {
          // Keep current Pending state when Daraja query is still processing
        }
      }
    }

    res.json({
      transaction: tx,
      walletBalance: computeWalletBalance(),
    });
  });

  app.post('/api/mpesa/simulate-confirm', (req: Request, res: Response) => {
    const { id } = req.body as Record<string, unknown>;
    if (typeof id !== 'string') {
      res.status(400).json({ error: 'Transaction ID is required.' });
      return;
    }
    const tx = mpesaTransactions.get(id);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (tx.mode === 'daraja') {
      res.status(403).json({
        error: 'Live Safaricom Daraja transactions can only be confirmed by M-PESA.',
      });
      return;
    }
    if (tx.status === 'Pending') {
      tx.status = 'Paid';
      tx.mpesaCode = generateReceiptCode();
      tx.resultDesc = 'Confirmed in test STK mode';
    }
    res.json({
      transaction: tx,
      walletBalance: computeWalletBalance(),
    });
  });

  app.post('/api/mpesa/cancel', (req: Request, res: Response) => {
    const { id } = req.body as Record<string, unknown>;
    if (typeof id !== 'string') {
      res.status(400).json({ error: 'Transaction ID is required.' });
      return;
    }
    const tx = mpesaTransactions.get(id);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (tx.status === 'Pending') {
      tx.status = 'Failed';
      tx.resultDesc = 'Cancelled by user';
    }
    res.json({
      transaction: tx,
      walletBalance: computeWalletBalance(),
    });
  });

  // --- Vite Dev / Static Prod Mount ---
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jirani server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Jirani server:', err);
  process.exit(1);
});
