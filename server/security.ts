import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { isMongoConnected } from './db';
import { hashPassword, verifyPassword } from './auth';
import { BlockedIpModel, DevConfigModel, ErrorLogModel, SecurityEventModel, TrafficLogModel } from './models';

export type SecuritySeverity = 'low' | 'medium' | 'high' | 'critical';

export interface SecurityEventRecord {
  id: string;
  ip: string;
  type: string;
  severity: SecuritySeverity;
  path: string;
  method: string;
  userAgent: string;
  country: string;
  city: string;
  actorEmail: string;
  details: string;
  resolved: boolean;
  createdAt: string;
}

export interface BlockedIpRecord {
  id: string;
  ip: string;
  reason: string;
  blockedBy: string;
  expiresAt?: string | null;
  createdAt: string;
}

export interface TrafficLogRecord {
  id: string;
  ip: string;
  path: string;
  method: string;
  referrer: string;
  source: string;
  country: string;
  city: string;
  device: string;
  browser: string;
  statusCode: number;
  responseMs: number;
  createdAt: string;
}

export interface DevConfigRecord {
  email: string;
  passwordHash: string;
  panelManaged?: boolean;
  setupCompletedAt?: string | null;
  maintenanceMode: boolean;
  registrationLocked: boolean;
  strictRateLimit: boolean;
  updatedAt?: string;
}

const MAX_MEMORY_EVENTS = 500;
const MAX_MEMORY_TRAFFIC = 1500;
const MAX_MEMORY_ERRORS = 400;

export type AppErrorSource = 'frontend' | 'backend' | 'api';
export type AppErrorSeverity = 'warning' | 'error' | 'critical';

export interface AppErrorRecord {
  id: string;
  source: AppErrorSource;
  severity: AppErrorSeverity;
  message: string;
  stack: string;
  route: string;
  component: string;
  statusCode: number;
  method: string;
  ip: string;
  userAgent: string;
  occurrences: number;
  lastSeenAt: string;
  resolved: boolean;
  createdAt: string;
}

const devState = {
  events: [] as SecurityEventRecord[],
  blockedIps: new Map<string, BlockedIpRecord>(),
  traffic: [] as TrafficLogRecord[],
  errors: [] as AppErrorRecord[],
  config: {
    email: '',
    passwordHash: '',
    panelManaged: false,
    setupCompletedAt: null,
    maintenanceMode: false,
    registrationLocked: false,
    strictRateLimit: true,
    updatedAt: '',
  } as DevConfigRecord,
  configLoadedFromMongo: false,
  blockedLoadedFromMongo: false,
};

function docToPlain<T = any>(doc: any): T {
  const plain = typeof doc.toObject === 'function' ? doc.toObject({ virtuals: true }) : { ...doc };
  if (plain._id && !plain.id) plain.id = String(plain._id);
  delete plain._id;
  delete plain.__v;
  if (plain.createdAt instanceof Date) plain.createdAt = plain.createdAt.toISOString();
  if (plain.updatedAt instanceof Date) plain.updatedAt = plain.updatedAt.toISOString();
  if (plain.expiresAt instanceof Date) plain.expiresAt = plain.expiresAt.toISOString();
  return plain as T;
}

export function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function extractGeo(req: Request): { country: string; city: string } {
  const rawCountry =
    (req.headers['x-vercel-ip-country'] as string) ||
    (req.headers['cf-ipcountry'] as string) ||
    (req.headers['x-country-code'] as string) ||
    '';
  const rawCity =
    (req.headers['x-vercel-ip-city'] as string) ||
    (req.headers['cf-ipcity'] as string) ||
    '';

  let country = rawCountry.trim().toUpperCase();
  if (!country) {
    const ip = extractClientIp(req);
    if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip.startsWith('10.') || ip.startsWith('192.168.')) {
      country = 'LOCAL';
    } else {
      country = 'PK';
    }
  }
  let city = '';
  try {
    city = rawCity ? decodeURIComponent(rawCity) : '';
  } catch {
    city = rawCity;
  }
  return { country, city };
}

export function classifyReferrer(referrer: string, host: string): string {
  if (!referrer) return 'Direct';
  try {
    const url = new URL(referrer);
    const refHost = url.hostname.toLowerCase();
    const currentHost = (host || '').split(':')[0].toLowerCase();
    if (currentHost && (refHost === currentHost || refHost.endsWith(`.${currentHost}`))) {
      return 'Internal';
    }
    if (refHost.includes('google.')) return 'Google';
    if (refHost.includes('facebook.') || refHost.includes('fb.com') || refHost.includes('l.facebook')) return 'Facebook';
    if (refHost.includes('instagram.')) return 'Instagram';
    if (refHost.includes('whatsapp.') || refHost.includes('wa.me')) return 'WhatsApp';
    if (refHost.includes('tiktok.')) return 'TikTok';
    if (refHost.includes('youtube.') || refHost.includes('youtu.be')) return 'YouTube';
    if (refHost.includes('twitter.') || refHost === 't.co' || refHost.includes('x.com')) return 'X / Twitter';
    if (refHost.includes('bing.')) return 'Bing';
    return refHost;
  } catch {
    return 'Direct';
  }
}

export function parseUserAgent(ua: string): { device: string; browser: string } {
  const s = (ua || '').toLowerCase();
  let device = 'Desktop';
  if (/ipad|tablet/.test(s)) device = 'Tablet';
  else if (/mobi|android|iphone|ipod/.test(s)) device = 'Mobile';
  else if (/bot|crawl|spider|curl|wget|python|scanner|sqlmap|nikto/.test(s)) device = 'Bot / Script';

  let browser = 'Other';
  if (s.includes('edg/')) browser = 'Edge';
  else if (s.includes('opr/') || s.includes('opera')) browser = 'Opera';
  else if (s.includes('chrome/') && !s.includes('chromium')) browser = 'Chrome';
  else if (s.includes('safari/') && !s.includes('chrome/')) browser = 'Safari';
  else if (s.includes('firefox/')) browser = 'Firefox';
  else if (/curl|wget|python|postman|insomnia/.test(s)) browser = 'CLI / Tool';
  return { device, browser };
}

// ---------------- DEV CONFIG & CREDENTIALS ----------------
export function getEnvDevCredentials() {
  const email = (process.env.PAK_TAJARAT_DEV_EMAIL?.trim() || '').toLowerCase();
  const password = process.env.PAK_TAJARAT_DEV_PASSWORD?.trim() || '';
  const forceReset = String(process.env.PAK_TAJARAT_DEV_FORCE_RESET || '').toLowerCase() === 'true';
  return {
    email,
    password,
    envConfigured: Boolean(password),
    forceReset,
  };
}

export async function getDevConfig(forceFresh = false): Promise<DevConfigRecord> {
  if (isMongoConnected() && (forceFresh || !devState.configLoadedFromMongo)) {
    try {
      const doc = await DevConfigModel.findOne({ key: 'developer' }).lean();
      if (doc) {
        devState.config = {
          email: String(doc.email || ''),
          passwordHash: String(doc.passwordHash || ''),
          panelManaged: Boolean(doc.panelManaged),
          setupCompletedAt: doc.setupCompletedAt instanceof Date ? doc.setupCompletedAt.toISOString() : null,
          maintenanceMode: Boolean(doc.maintenanceMode),
          registrationLocked: Boolean(doc.registrationLocked),
          strictRateLimit: doc.strictRateLimit !== false,
          updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : '',
        };
      }
      devState.configLoadedFromMongo = true;
    } catch {
      // keep in-memory config
    }
  }
  return devState.config;
}

export async function saveDevConfig(
  patch: Partial<DevConfigRecord> & { newPassword?: string }
): Promise<DevConfigRecord> {
  const current = await getDevConfig(true);
  const next: DevConfigRecord = {
    email: patch.email !== undefined ? patch.email.trim().toLowerCase() : current.email,
    passwordHash: patch.newPassword ? hashPassword(patch.newPassword) : patch.passwordHash ?? current.passwordHash,
    panelManaged: patch.panelManaged !== undefined ? Boolean(patch.panelManaged) : current.panelManaged,
    setupCompletedAt:
      patch.setupCompletedAt !== undefined ? patch.setupCompletedAt : current.setupCompletedAt || null,
    maintenanceMode: patch.maintenanceMode !== undefined ? Boolean(patch.maintenanceMode) : current.maintenanceMode,
    registrationLocked: patch.registrationLocked !== undefined ? Boolean(patch.registrationLocked) : current.registrationLocked,
    strictRateLimit: patch.strictRateLimit !== undefined ? Boolean(patch.strictRateLimit) : current.strictRateLimit,
    updatedAt: new Date().toISOString(),
  };
  devState.config = next;

  if (isMongoConnected()) {
    try {
      await DevConfigModel.findOneAndUpdate(
        { key: 'developer' },
        {
          $set: {
            email: next.email,
            passwordHash: next.passwordHash,
            panelManaged: Boolean(next.panelManaged),
            setupCompletedAt: next.setupCompletedAt ? new Date(next.setupCompletedAt) : null,
            maintenanceMode: next.maintenanceMode,
            registrationLocked: next.registrationLocked,
            strictRateLimit: next.strictRateLimit,
          },
        },
        { upsert: true, new: true }
      );
      devState.configLoadedFromMongo = true;
    } catch {
      // keep memory fallback
    }
  }
  return next;
}

/**
 * Atomic one-time developer setup claim (prevents race overwrites on Vercel serverless).
 * Fails cleanly if developer credentials already exist in DB or via env vars.
 */
export async function claimDeveloperOnce(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const env = getEnvDevCredentials();
  if (env.envConfigured && !env.forceReset) {
    return { ok: false, error: 'Developer access is already configured via environment variables.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const passwordHash = hashPassword(password);
  const now = new Date();

  if (isMongoConnected()) {
    try {
      // Ensure doc doesn't already have a passwordHash set
      const existing = await DevConfigModel.findOne({ key: 'developer' }).lean();
      if (existing?.passwordHash) {
        devState.config = {
          ...devState.config,
          email: String(existing.email || ''),
          passwordHash: String(existing.passwordHash || ''),
          panelManaged: Boolean(existing.panelManaged),
          setupCompletedAt: existing.setupCompletedAt instanceof Date ? existing.setupCompletedAt.toISOString() : null,
        };
        devState.configLoadedFromMongo = true;
        return { ok: false, error: 'Developer access has already been claimed. Please sign in.' };
      }

      if (existing) {
        // Atomic update only when passwordHash is still empty
        const claimed = await DevConfigModel.findOneAndUpdate(
          { key: 'developer', $or: [{ passwordHash: '' }, { passwordHash: { $exists: false } }] },
          {
            $set: {
              email: cleanEmail,
              passwordHash,
              panelManaged: true,
              setupCompletedAt: now,
            },
          },
          { new: true }
        );
        if (!claimed) {
          return { ok: false, error: 'Developer access has already been claimed. Please sign in.' };
        }
      } else {
        await DevConfigModel.create({
          key: 'developer',
          email: cleanEmail,
          passwordHash,
          panelManaged: true,
          setupCompletedAt: now,
          maintenanceMode: false,
          registrationLocked: false,
          strictRateLimit: true,
        });
      }

      devState.config = {
        ...devState.config,
        email: cleanEmail,
        passwordHash,
        panelManaged: true,
        setupCompletedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      devState.configLoadedFromMongo = true;
      return { ok: true };
    } catch (err: any) {
      // Duplicate key error means another concurrent request won the one-time setup race
      if (err?.code === 11000) {
        return { ok: false, error: 'Developer access has already been claimed. Please sign in.' };
      }
      return { ok: false, error: err?.message || 'Failed to save developer credentials.' };
    }
  }

  // Fail closed when a database URI is configured but temporarily disconnected
  const hasMongoEnv = Boolean(process.env.MONGODB_URI?.trim() || process.env.MONGODB_URL?.trim());
  if (hasMongoEnv) {
    return {
      ok: false,
      error: 'Database is temporarily unavailable. Please try again in a moment.',
    };
  }

  // In-memory fallback (local/preview without MONGODB_URI)
  if (devState.config.passwordHash) {
    return { ok: false, error: 'Developer access has already been claimed. Please sign in.' };
  }
  devState.config = {
    ...devState.config,
    email: cleanEmail,
    passwordHash,
    panelManaged: true,
    setupCompletedAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  return { ok: true };
}

export async function hasDeveloperConfigured(): Promise<{
  configured: boolean;
  envConfigured: boolean;
  panelManaged: boolean;
  dbUnavailable?: boolean;
  emailHint: string;
  setupCompletedAt: string | null;
}> {
  const env = getEnvDevCredentials();
  const hasMongoEnv = Boolean(process.env.MONGODB_URI?.trim() || process.env.MONGODB_URL?.trim());
  if (hasMongoEnv && !isMongoConnected()) {
    return {
      configured: true,
      envConfigured: env.envConfigured,
      panelManaged: false,
      dbUnavailable: true,
      emailHint: env.email || '',
      setupCompletedAt: null,
    };
  }
  const cfg = await getDevConfig(true);
  if (cfg.passwordHash && (cfg.panelManaged || !env.envConfigured || !env.forceReset)) {
    return {
      configured: true,
      envConfigured: env.envConfigured && !cfg.panelManaged,
      panelManaged: true,
      emailHint: cfg.email || env.email || '',
      setupCompletedAt: cfg.setupCompletedAt || null,
    };
  }
  if (env.envConfigured) {
    return {
      configured: true,
      envConfigured: true,
      panelManaged: false,
      emailHint: env.email || '',
      setupCompletedAt: cfg.setupCompletedAt || null,
    };
  }
  return {
    configured: false,
    envConfigured: false,
    panelManaged: false,
    emailHint: '',
    setupCompletedAt: null,
  };
}

export async function verifyDeveloperCredentials(email: string, password: string): Promise<{ ok: boolean; email: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const env = getEnvDevCredentials();
  const cfg = await getDevConfig(true);

  // If emergency force reset env flag is explicitly enabled, allow env credentials
  if (env.envConfigured && env.forceReset) {
    const emailOk = !env.email || cleanEmail === env.email;
    const passBuf = Buffer.from(password);
    const envBuf = Buffer.from(env.password);
    const passOk = passBuf.length === envBuf.length && crypto.timingSafeEqual(passBuf, envBuf);
    if (emailOk && passOk) {
      return { ok: true, email: env.email || cleanEmail };
    }
  }

  // Credentials created via one-time setup or updated from Developer Panel always win
  if (cfg.passwordHash) {
    const emailOk = !cfg.email || cleanEmail === cfg.email;
    const passOk = verifyPassword(password, cfg.passwordHash);
    return { ok: emailOk && passOk, email: cfg.email || cleanEmail };
  }

  // Bootstrap fallback if env vars were set before first DB write
  if (env.envConfigured) {
    const emailOk = !env.email || cleanEmail === env.email;
    const passBuf = Buffer.from(password);
    const envBuf = Buffer.from(env.password);
    const passOk = passBuf.length === envBuf.length && crypto.timingSafeEqual(passBuf, envBuf);
    return { ok: emailOk && passOk, email: env.email || cleanEmail };
  }

  return { ok: false, email: cleanEmail };
}

// ---------------- SECURITY EVENTS ----------------
export async function logSecurityEvent(input: {
  ip?: string;
  req?: Request;
  type: string;
  severity: SecuritySeverity;
  path?: string;
  method?: string;
  userAgent?: string;
  actorEmail?: string;
  details?: string;
}) {
  const req = input.req;
  const ip = input.ip || (req ? extractClientIp(req) : 'unknown');
  const geo = req ? extractGeo(req) : { country: 'Unknown', city: '' };
  const record: SecurityEventRecord = {
    id: `sec-${crypto.randomBytes(6).toString('hex')}`,
    ip,
    type: input.type,
    severity: input.severity,
    path: input.path || req?.originalUrl || req?.path || '',
    method: input.method || req?.method || 'GET',
    userAgent: String(input.userAgent || req?.headers['user-agent'] || '').slice(0, 240),
    country: geo.country,
    city: geo.city,
    actorEmail: String(input.actorEmail || '').slice(0, 120),
    details: String(input.details || '').slice(0, 360),
    resolved: false,
    createdAt: new Date().toISOString(),
  };

  devState.events.unshift(record);
  if (devState.events.length > MAX_MEMORY_EVENTS) {
    devState.events.length = MAX_MEMORY_EVENTS;
  }

  if (isMongoConnected()) {
    try {
      const { id: _id, createdAt: _c, ...dbDoc } = record;
      await SecurityEventModel.create(dbDoc);
    } catch {
      // non-fatal
    }
  }
  return record;
}

export async function listSecurityEvents(limit = 150): Promise<SecurityEventRecord[]> {
  if (isMongoConnected()) {
    try {
      const docs = await SecurityEventModel.find().sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map((d) => docToPlain<SecurityEventRecord>(d));
    } catch {
      // fallback
    }
  }
  return devState.events.slice(0, limit);
}

export async function resolveSecurityEvent(id: string): Promise<boolean> {
  let updated = false;
  const idx = devState.events.findIndex((e) => e.id === id);
  if (idx !== -1) {
    devState.events[idx] = { ...devState.events[idx], resolved: true };
    updated = true;
  }
  if (isMongoConnected() && /^[a-f0-9]{24}$/i.test(id)) {
    try {
      await SecurityEventModel.findByIdAndUpdate(id, { $set: { resolved: true } });
      updated = true;
    } catch {
      // ignore
    }
  }
  return updated;
}

export async function clearResolvedSecurityEvents(): Promise<number> {
  const before = devState.events.length;
  devState.events = devState.events.filter((e) => !e.resolved);
  let removed = before - devState.events.length;
  if (isMongoConnected()) {
    try {
      const res = await SecurityEventModel.deleteMany({ resolved: true });
      removed = res.deletedCount || removed;
    } catch {
      // ignore
    }
  }
  return removed;
}

// ---------------- IP BLOCKLIST ----------------
async function ensureBlockedLoaded() {
  if (isMongoConnected() && !devState.blockedLoadedFromMongo) {
    try {
      const docs = await BlockedIpModel.find().lean();
      devState.blockedIps.clear();
      for (const d of docs) {
        const plain = docToPlain<BlockedIpRecord>(d);
        devState.blockedIps.set(plain.ip, plain);
      }
      devState.blockedLoadedFromMongo = true;
    } catch {
      // fallback to memory
    }
  }
}

export function isIpBlockedSync(ip: string): BlockedIpRecord | null {
  if (!ip || ip === 'unknown') return null;
  const rec = devState.blockedIps.get(ip);
  if (!rec) return null;
  if (rec.expiresAt && new Date(rec.expiresAt).getTime() < Date.now()) {
    devState.blockedIps.delete(ip);
    return null;
  }
  return rec;
}

export async function listBlockedIps(): Promise<BlockedIpRecord[]> {
  await ensureBlockedLoaded();
  const now = Date.now();
  const active: BlockedIpRecord[] = [];
  for (const [ip, rec] of devState.blockedIps.entries()) {
    if (rec.expiresAt && new Date(rec.expiresAt).getTime() < now) {
      devState.blockedIps.delete(ip);
      continue;
    }
    active.push(rec);
  }
  return active.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function blockIpAddress(input: {
  ip: string;
  reason?: string;
  blockedBy?: string;
  hours?: number | null;
}): Promise<BlockedIpRecord> {
  const cleanIp = input.ip.trim();
  const expiresAt = input.hours && input.hours > 0 ? new Date(Date.now() + input.hours * 3600_000).toISOString() : null;
  const rec: BlockedIpRecord = {
    id: `blk-${crypto.randomBytes(5).toString('hex')}`,
    ip: cleanIp,
    reason: (input.reason || 'Blocked from Developer Security Console').slice(0, 200),
    blockedBy: input.blockedBy || 'developer',
    expiresAt,
    createdAt: new Date().toISOString(),
  };
  devState.blockedIps.set(cleanIp, rec);

  if (isMongoConnected()) {
    try {
      await BlockedIpModel.findOneAndUpdate(
        { ip: cleanIp },
        {
          $set: {
            reason: rec.reason,
            blockedBy: rec.blockedBy,
            expiresAt: expiresAt ? new Date(expiresAt) : null,
          },
        },
        { upsert: true, new: true }
      );
      devState.blockedLoadedFromMongo = true;
    } catch {
      // memory active
    }
  }
  return rec;
}

export async function unblockIpAddress(ip: string): Promise<boolean> {
  const cleanIp = decodeURIComponent(ip).trim();
  const existed = devState.blockedIps.delete(cleanIp);
  if (isMongoConnected()) {
    try {
      await BlockedIpModel.deleteOne({ ip: cleanIp });
    } catch {
      // ignore
    }
  }
  return existed;
}

// ---------------- TRAFFIC LOGGING ----------------
export async function listTrafficLogs(sinceIso?: string, limit = 600): Promise<TrafficLogRecord[]> {
  if (isMongoConnected()) {
    try {
      const filter = sinceIso ? { createdAt: { $gte: new Date(sinceIso) } } : {};
      const docs = await TrafficLogModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
      return docs.map((d) => docToPlain<TrafficLogRecord>(d));
    } catch {
      // fallback
    }
  }
  const cutoff = sinceIso ? new Date(sinceIso).getTime() : 0;
  return devState.traffic
    .filter((t) => !cutoff || new Date(t.createdAt).getTime() >= cutoff)
    .slice(0, limit);
}

// ---------------- EXPRESS SECURITY & TRAFFIC MIDDLEWARE ----------------
const SUSPICIOUS_PATH_REGEX =
  /(\.env|\.git\/|wp-admin|wp-login|xmlrpc\.php|phpmyadmin|\/etc\/passwd|\.\.\/|\.\.%2f|select\s+.*from|union\s+select|<script|javascript:|eval\()/i;

function hasNoSqlOperatorKey(value: unknown, depth = 0): string | null {
  if (depth > 5 || !value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = hasNoSqlOperatorKey(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k.startsWith('$') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
      return k;
    }
    const hit = hasNoSqlOperatorKey(v, depth + 1);
    if (hit) return hit;
  }
  return null;
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

export function blockedIpMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = extractClientIp(req);
  // Always let developer console health/login paths check auth cleanly only if unblocked; blocked IPs get 403
  const blocked = isIpBlockedSync(ip);
  if (blocked) {
    void logSecurityEvent({
      req,
      ip,
      type: 'blocked_request',
      severity: 'medium',
      details: `Rejected request from blocked IP (${blocked.reason})`,
    });
    return res.status(403).json({ error: 'Access denied from this IP address.' });
  }
  next();
}

export function threatDetectionMiddleware(req: Request, res: Response, next: NextFunction) {
  const rawUrl = req.originalUrl || req.url || '';
  if (rawUrl.startsWith('/api/dev/')) {
    return next();
  }

  let decodedUrl = rawUrl;
  try {
    decodedUrl = decodeURIComponent(rawUrl);
  } catch {
    // malformed encoding is itself suspicious
    void logSecurityEvent({
      req,
      type: 'injection_probe',
      severity: 'high',
      details: 'Malformed URL encoding probe',
    });
    return res.status(400).json({ error: 'Malformed request URL.' });
  }

  if (SUSPICIOUS_PATH_REGEX.test(decodedUrl)) {
    const isScan = /(\.env|\.git\/|wp-admin|wp-login|xmlrpc\.php|phpmyadmin|\/etc\/passwd)/i.test(decodedUrl);
    void logSecurityEvent({
      req,
      type: isScan ? 'path_scan' : 'injection_probe',
      severity: isScan ? 'high' : 'critical',
      details: `Blocked suspicious request pattern: ${decodedUrl.slice(0, 120)}`,
    });
    return res.status(403).json({ error: 'Request blocked by security firewall.' });
  }

  if (req.body && typeof req.body === 'object') {
    const badKey = hasNoSqlOperatorKey(req.body);
    if (badKey) {
      void logSecurityEvent({
        req,
        type: 'injection_probe',
        severity: 'critical',
        details: `Blocked forbidden payload operator key: ${badKey}`,
      });
      return res.status(400).json({ error: 'Invalid payload keys detected.' });
    }
  }
  next();
}

const IGNORED_TRAFFIC_PREFIXES = [
  '/assets/',
  '/@vite/',
  '/@fs/',
  '/node_modules/',
  '/src/',
  '/uploads/',
  '/api/dev/',
  '/api/health',
  '/favicon',
  '/android-chrome',
  '/apple-touch-icon',
  '/og-share',
  '/site.webmanifest',
  '/manifest.json',
  '/sw.js',
  '/registerSW.js',
];

export function trafficTrackerMiddleware(req: Request, res: Response, next: NextFunction) {
  const path = req.path || '/';
  if (
    req.method === 'OPTIONS' ||
    IGNORED_TRAFFIC_PREFIXES.some((p) => path.startsWith(p)) ||
    /\.(js|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|ttf)$/i.test(path)
  ) {
    return next();
  }

  const start = Date.now();
  res.on('finish', () => {
    const responseMs = Date.now() - start;
    const ip = extractClientIp(req);
    const geo = extractGeo(req);
    const ua = String(req.headers['user-agent'] || '');
    const { device, browser } = parseUserAgent(ua);
    const referrer = String(req.headers.referer || req.headers.referrer || '');
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    const source = classifyReferrer(referrer, host);

    if (source === 'Internal' && path.startsWith('/api/')) {
      return; // avoid cluttering traffic view with internal XHR noise
    }

    const record: TrafficLogRecord = {
      id: `trf-${crypto.randomBytes(5).toString('hex')}`,
      ip,
      path: path.slice(0, 160),
      method: req.method,
      referrer: referrer.slice(0, 200),
      source,
      country: geo.country,
      city: geo.city,
      device,
      browser,
      statusCode: res.statusCode,
      responseMs,
      createdAt: new Date().toISOString(),
    };

    devState.traffic.unshift(record);
    if (devState.traffic.length > MAX_MEMORY_TRAFFIC) {
      devState.traffic.length = MAX_MEMORY_TRAFFIC;
    }

    if (isMongoConnected()) {
      const { id: _id, createdAt: _c, ...dbDoc } = record;
      void TrafficLogModel.create(dbDoc).catch(() => undefined);
    }

    // Track unauthorized probes on admin endpoints
    if ((res.statusCode === 401 || res.statusCode === 403) && path.startsWith('/api/admin')) {
      void logSecurityEvent({
        req,
        ip,
        type: 'unauthorized_access',
        severity: 'high',
        path,
        details: `Unauthorized access attempt (${res.statusCode}) on admin endpoint`,
      });
    }

    // Track real 5xx API failures automatically
    if (res.statusCode >= 500 && path.startsWith('/api/') && !path.startsWith('/api/telemetry/')) {
      void logAppError({
        req,
        source: 'api',
        severity: 'critical',
        message: `HTTP ${res.statusCode} failure on ${req.method} ${path}`,
        route: path,
        method: req.method,
        statusCode: res.statusCode,
      });
    }
  });
  next();
}

// ---------------- BUG / ERROR TELEMETRY ----------------
type ErrorEnqueuedListener = (record: AppErrorRecord) => void;
let errorEnqueuedListener: ErrorEnqueuedListener | null = null;

export function setErrorEnqueuedListener(fn: ErrorEnqueuedListener) {
  errorEnqueuedListener = fn;
}

export async function logAppError(input: {
  req?: Request;
  source: AppErrorSource;
  severity: AppErrorSeverity;
  message: string;
  stack?: string;
  route?: string;
  component?: string;
  statusCode?: number;
  method?: string;
  ip?: string;
  userAgent?: string;
}) {
  const req = input.req;
  const cleanMessage = String(input.message || 'Unknown error').slice(0, 500);
  const cleanRoute = String(input.route || req?.originalUrl || req?.path || '').slice(0, 200);
  const cleanStack = String(input.stack || '').slice(0, 3000);
  const nowIso = new Date().toISOString();

  // Deduplicate identical unresolved errors to keep dashboard clean
  const existing = devState.errors.find(
    (e) =>
      !e.resolved &&
      e.source === input.source &&
      e.message === cleanMessage &&
      e.route === cleanRoute
  );
  if (existing) {
    existing.occurrences += 1;
    existing.lastSeenAt = nowIso;
    if (cleanStack && !existing.stack) existing.stack = cleanStack;
    if (isMongoConnected() && /^[a-f0-9]{24}$/i.test(existing.id)) {
      void ErrorLogModel.findByIdAndUpdate(existing.id, {
        $inc: { occurrences: 1 },
        $set: { lastSeenAt: new Date(nowIso) },
      }).catch(() => undefined);
    }
    return existing;
  }

  const record: AppErrorRecord = {
    id: `err-${crypto.randomBytes(6).toString('hex')}`,
    source: input.source,
    severity: input.severity,
    message: cleanMessage,
    stack: cleanStack,
    route: cleanRoute,
    component: String(input.component || '').slice(0, 120),
    statusCode: Number(input.statusCode || 0),
    method: String(input.method || req?.method || '').slice(0, 12),
    ip: input.ip || (req ? extractClientIp(req) : 'unknown'),
    userAgent: String(input.userAgent || req?.headers['user-agent'] || '').slice(0, 240),
    occurrences: 1,
    lastSeenAt: nowIso,
    resolved: false,
    createdAt: nowIso,
  };

  devState.errors.unshift(record);
  if (devState.errors.length > MAX_MEMORY_ERRORS) {
    devState.errors.length = MAX_MEMORY_ERRORS;
  }

  if (isMongoConnected()) {
    try {
      const { id: _id, createdAt: _c, ...dbDoc } = record;
      const saved = await ErrorLogModel.create({
        ...dbDoc,
        lastSeenAt: new Date(nowIso),
      });
      if (saved?._id) record.id = String(saved._id);
    } catch {
      // non-fatal
    }
  }
  if (errorEnqueuedListener && record.severity === 'critical') {
    const listener = errorEnqueuedListener;
    setImmediate(() => {
      try {
        listener(record);
      } catch {
        // Never allow background monitoring to disrupt main app
      }
    });
  }
  return record;
}

export async function listAppErrors(limit = 200): Promise<AppErrorRecord[]> {
  if (isMongoConnected()) {
    try {
      const docs = await ErrorLogModel.find().sort({ lastSeenAt: -1, createdAt: -1 }).limit(limit).lean();
      return docs.map((d) => {
        const plain = docToPlain<AppErrorRecord>(d);
        if (d.lastSeenAt instanceof Date) plain.lastSeenAt = d.lastSeenAt.toISOString();
        return plain;
      });
    } catch {
      // fallback
    }
  }
  return devState.errors.slice(0, limit);
}

export async function resolveAppError(id: string): Promise<boolean> {
  let updated = false;
  const idx = devState.errors.findIndex((e) => e.id === id);
  if (idx !== -1) {
    devState.errors[idx] = { ...devState.errors[idx], resolved: true };
    updated = true;
  }
  if (isMongoConnected() && /^[a-f0-9]{24}$/i.test(id)) {
    try {
      await ErrorLogModel.findByIdAndUpdate(id, { $set: { resolved: true } });
      updated = true;
    } catch {
      // ignore
    }
  }
  return updated;
}

export async function clearResolvedAppErrors(): Promise<number> {
  const before = devState.errors.length;
  devState.errors = devState.errors.filter((e) => !e.resolved);
  let removed = before - devState.errors.length;
  if (isMongoConnected()) {
    try {
      const res = await ErrorLogModel.deleteMany({ resolved: true });
      removed = res.deletedCount || removed;
    } catch {
      // ignore
    }
  }
  return removed;
}

export function expressErrorCaptureMiddleware(
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  const statusCode = Number(err?.status || err?.statusCode || 500);
  void logAppError({
    req,
    source: 'backend',
    severity: statusCode >= 500 ? 'critical' : 'warning',
    message: err?.message || 'Unhandled server error',
    stack: err?.stack || '',
    route: req.originalUrl || req.path,
    method: req.method,
    statusCode,
  });
  if (res.headersSent) return;
  res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
    error: statusCode >= 500 ? 'Internal server error. Our team has been notified.' : err?.message || 'Request failed.',
  });
}
