import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

const SESSION_SECRET =
  process.env.PAK_TAJARAT_SESSION_SECRET?.trim() ||
  process.env.JWT_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');
export const SESSION_COOKIE_NAME = 'pt_session';
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: 'Customer' | 'Staff' | 'Admin' | 'Super Admin';
  permissions: string[];
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex || originalHex.length % 2 !== 0) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function createSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getCookieOptions(includeMaxAge: boolean) {
  const isVercelProd = Boolean(process.env.VERCEL);
  return {
    httpOnly: true,
    secure: true,
    sameSite: isVercelProd ? ('lax' as const) : ('none' as const),
    ...(isVercelProd ? {} : { partitioned: true }),
    ...(includeMaxAge ? { maxAge: TOKEN_TTL_MS } : {}),
    path: '/',
  } as any;
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE_NAME, token, getCookieOptions(true));
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(false));
}

export interface AuthenticatedRequest extends Request {
  sessionUser?: SessionPayload;
}

export function attachSession(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.cookies?.[SESSION_COOKIE_NAME]) {
    token = req.cookies[SESSION_COOKIE_NAME];
  }

  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      req.sessionUser = payload;
    }
  }
  next();
}

export function verifyCsrfForCookieMutation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  // If using explicit Bearer or X-Dev-Token header, CSRF cookie check is not triggered
  if (req.headers.authorization?.startsWith('Bearer ') || req.headers['x-dev-token']) {
    return next();
  }
  // If authenticated via cookie, verify Origin matches host or custom X-Requested-With header is present
  if (req.cookies?.[SESSION_COOKIE_NAME] || req.cookies?.[DEV_SESSION_COOKIE_NAME]) {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    const customHeader = req.headers['x-requested-with'];
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost === host) return next();
      } catch {
        // invalid origin
      }
    }
    if (customHeader === 'PakTajaratSPA') {
      return next();
    }
    return res.status(403).json({ error: 'Cross-site request verification failed.' });
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.sessionUser) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.sessionUser) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  const allowedRoles = new Set(['Staff', 'Admin', 'Super Admin']);
  if (!allowedRoles.has(req.sessionUser.role)) {
    return res.status(403).json({ error: 'Insufficient permissions for administrative access.' });
  }
  next();
}

export function requirePermission(permission: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.sessionUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.sessionUser.role === 'Super Admin' || req.sessionUser.role === 'Admin') {
      return next();
    }
    if (req.sessionUser.role === 'Staff' && req.sessionUser.permissions.includes(permission)) {
      return next();
    }
    return res.status(403).json({ error: `Permission '${permission}' is required.` });
  };
}

export const DEV_SESSION_COOKIE_NAME = 'pt_dev_session';
const DEV_TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface DevSessionPayload {
  email: string;
  scope: 'developer';
  exp: number;
}

export function createDevSessionToken(email: string): string {
  const payload: DevSessionPayload = {
    email: email.trim().toLowerCase(),
    scope: 'developer',
    exp: Date.now() + DEV_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', `${SESSION_SECRET}:dev`).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyDevSessionToken(token: string): DevSessionPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', `${SESSION_SECRET}:dev`).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as DevSessionPayload;
    if (parsed.scope !== 'developer' || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setDevSessionCookie(res: Response, token: string) {
  const isVercelProd = Boolean(process.env.VERCEL);
  res.cookie(DEV_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: isVercelProd ? ('lax' as const) : ('none' as const),
    ...(isVercelProd ? {} : { partitioned: true }),
    maxAge: DEV_TOKEN_TTL_MS,
    path: '/',
  } as any);
}

export function clearDevSessionCookie(res: Response) {
  const isVercelProd = Boolean(process.env.VERCEL);
  res.clearCookie(DEV_SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: isVercelProd ? ('lax' as const) : ('none' as const),
    ...(isVercelProd ? {} : { partitioned: true }),
    path: '/',
  } as any);
}

export interface DeveloperRequest extends AuthenticatedRequest {
  devSession?: DevSessionPayload;
}

export function readDevSession(req: Request): DevSessionPayload | null {
  const xDevToken = req.headers['x-dev-token'];
  const authHeader = req.headers.authorization;
  let token = '';
  if (typeof xDevToken === 'string' && xDevToken.trim()) {
    token = xDevToken.trim();
  } else if (authHeader && authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (verifyDevSessionToken(candidate)) {
      token = candidate;
    }
  }
  if (!token && req.cookies?.[DEV_SESSION_COOKIE_NAME]) {
    token = req.cookies[DEV_SESSION_COOKIE_NAME];
  }
  return token ? verifyDevSessionToken(token) : null;
}

export function requireDeveloper(req: DeveloperRequest, res: Response, next: NextFunction) {
  const session = readDevSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Developer authentication required.' });
  }
  req.devSession = session;
  next();
}

// In-memory rate limiter for login, admin & developer auth routes
const attemptBuckets = new Map<string, { count: number; resetAt: number }>();
let rateLimitListener: ((req: Request, ip: string, attempts: number) => void) | null = null;

export function setRateLimitListener(fn: (req: Request, ip: string, attempts: number) => void) {
  rateLimitListener = fn;
}

export function rateLimitAuth(maxAttempts = 15, windowMs = 15 * 60 * 1000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const bucket = attemptBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      attemptBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxAttempts) {
      if (rateLimitListener) {
        rateLimitListener(req, ip, bucket.count);
      }
      return res.status(429).json({
        error: 'Too many authentication attempts. Please wait a few minutes and try again.',
      });
    }
    bucket.count += 1;
    next();
  };
}
