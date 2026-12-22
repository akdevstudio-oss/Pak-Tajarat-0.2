import crypto from 'crypto';
import express from 'express';
import { z } from 'zod';
import { getDbStatus, isMongoConnected } from './db';
import { getR2Status } from './r2';
import { store } from './store';
import {
  clearDevSessionCookie,
  createDevSessionToken,
  DeveloperRequest,
  rateLimitAuth,
  readDevSession,
  requireDeveloper,
  setDevSessionCookie,
} from './auth';
import {
  blockIpAddress,
  claimDeveloperOnce,
  clearResolvedAppErrors,
  clearResolvedSecurityEvents,
  getDevConfig,
  hasDeveloperConfigured,
  listAppErrors,
  listBlockedIps,
  listSecurityEvents,
  listTrafficLogs,
  logSecurityEvent,
  resolveAppError,
  resolveSecurityEvent,
  saveDevConfig,
  unblockIpAddress,
  verifyDeveloperCredentials,
} from './security';
import {
  approveGuardianRepair,
  enqueueErrorForAnalysis,
  getGuardianSnapshot,
  markGuardianNotificationRead,
  recordGuardianAudit,
  registerGuardianSseClient,
  rejectGuardianRepair,
  rollbackGuardianRepair,
  runGeminiHealthCheck,
  setGuardianKillSwitch,
  upsertGuardianProject,
  verifyGuardianRepair,
} from './guardianEngine';

const ALL_PERMISSIONS = [
  'products',
  'orders',
  'inventory',
  'customers',
  'marketing',
  'cms',
  'reports',
  'settings',
  'staff',
  'blogs',
];

function generateSecurePassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[crypto.randomInt(0, pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function sanitizeUser(user: any) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return {
    ...safe,
    hasPassword: Boolean(passwordHash),
    credentialProtection: 'scrypt-hashed',
  };
}

export function createDevRouter() {
  const router = express.Router();

  // Status endpoint for /21360 gate
  router.get('/status', async (req, res) => {
    try {
      const cfg = await hasDeveloperConfigured();
      const db = getDbStatus();
      const session = readDevSession(req);
      res.json({
        setupRequired: !cfg.configured,
        envConfigured: cfg.envConfigured,
        panelManaged: cfg.panelManaged,
        setupCompletedAt: cfg.setupCompletedAt,
        dbUnavailable: Boolean(cfg.dbUnavailable),
        persistentDb: isMongoConnected(),
        dbProvider: db.provider,
        authenticated: Boolean(session),
        developer: session ? { email: session.email } : null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Status check failed.' });
    }
  });

  // One-time initial Developer setup/claim (atomic & permanently locked once set)
  const setupSchema = z.object({
    email: z.string().trim().email().max(150),
    password: z.string().min(8).max(128),
  });

  router.post('/setup', rateLimitAuth(8), async (req, res) => {
    try {
      const parsed = setupSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a valid email and 8+ character password.' });
      }
      const claimed = await claimDeveloperOnce(parsed.data.email, parsed.data.password);
      if (!claimed.ok) {
        return res.status(403).json({ error: claimed.error || 'Developer access is already configured. Please sign in.' });
      }
      const cleanEmail = parsed.data.email.trim().toLowerCase();
      const token = createDevSessionToken(cleanEmail);
      setDevSessionCookie(res, token);
      await logSecurityEvent({
        req,
        type: 'dev_setup',
        severity: 'medium',
        actorEmail: cleanEmail,
        details: isMongoConnected()
          ? 'One-time Developer Console account claimed and saved permanently to MongoDB.'
          : 'One-time Developer Console account claimed (in-memory fallback — attach MONGODB_URI for Vercel persistence).',
      });
      res.status(201).json({
        developer: { email: cleanEmail },
        token,
        persistentDb: isMongoConnected(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Developer setup failed.' });
    }
  });

  // Developer Sign In
  const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  });

  router.post('/login', rateLimitAuth(8), async (req, res) => {
    try {
      const status = await hasDeveloperConfigured();
      if (!status.configured) {
        return res.status(403).json({ error: 'Developer account is not set up yet.' });
      }
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Valid developer email and password are required.' });
      }
      const check = await verifyDeveloperCredentials(parsed.data.email, parsed.data.password);
      if (!check.ok) {
        await logSecurityEvent({
          req,
          type: 'dev_auth_fail',
          severity: 'critical',
          actorEmail: parsed.data.email,
          details: 'Failed sign-in attempt on restricted developer route /21360',
        });
        return res.status(401).json({ error: 'Invalid developer credentials.' });
      }
      const token = createDevSessionToken(check.email);
      setDevSessionCookie(res, token);
      await logSecurityEvent({
        req,
        type: 'dev_login',
        severity: 'low',
        actorEmail: check.email,
        details: 'Authorized developer signed into security console.',
      });
      res.json({ developer: { email: check.email }, token });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Developer sign-in failed.' });
    }
  });

  router.post('/logout', (_req, res) => {
    clearDevSessionCookie(res);
    res.json({ ok: true });
  });

  // ---------------- PROTECTED DEVELOPER ROUTES ----------------
  router.use(requireDeveloper);

  router.get('/overview', async (req: DeveloperRequest, res) => {
    try {
      const range = String(req.query.range || '7d');
      const now = Date.now();
      let sinceMs = 0;
      if (range === '24h') sinceMs = now - 24 * 3600_000;
      else if (range === '7d') sinceMs = now - 7 * 86400_000;
      else if (range === '30d') sinceMs = now - 30 * 86400_000;
      const sinceIso = sinceMs ? new Date(sinceMs).toISOString() : undefined;

      const [events, blockedIps, trafficLogs, errorLogs, users, products, orders, categories, devCfg, credStatus] = await Promise.all([
        listSecurityEvents(200),
        listBlockedIps(),
        listTrafficLogs(sinceIso, 800),
        listAppErrors(200),
        store.listUsers(),
        store.listProducts({ includeDrafts: true, includeCostPrice: true }),
        store.listOrders(),
        store.listCategories(true),
        getDevConfig(),
        hasDeveloperConfigured(),
      ]);

      // Build Traffic Analytics aggregations
      const sourceMap: Record<string, number> = {};
      const countryMap: Record<string, number> = {};
      const deviceMap: Record<string, number> = {};
      const browserMap: Record<string, number> = {};
      const routeMap: Record<string, { count: number; totalMs: number }> = {};
      const timelineMap: Record<string, { label: string; visits: number; threats: number }> = {};

      const bucketKey = (iso: string) => {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return 'Now';
        if (range === '24h') {
          return `${String(d.getHours()).padStart(2, '0')}:00`;
        }
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      };

      const uniqueIps = new Set<string>();
      for (const hit of trafficLogs) {
        if (hit.ip && hit.ip !== 'unknown') uniqueIps.add(hit.ip);
        sourceMap[hit.source || 'Direct'] = (sourceMap[hit.source || 'Direct'] || 0) + 1;
        countryMap[hit.country || 'Unknown'] = (countryMap[hit.country || 'Unknown'] || 0) + 1;
        deviceMap[hit.device || 'Desktop'] = (deviceMap[hit.device || 'Desktop'] || 0) + 1;
        browserMap[hit.browser || 'Other'] = (browserMap[hit.browser || 'Other'] || 0) + 1;
        const r = routeMap[hit.path] || { count: 0, totalMs: 0 };
        r.count += 1;
        r.totalMs += Number(hit.responseMs || 0);
        routeMap[hit.path] = r;

        const key = bucketKey(hit.createdAt);
        const bucket = timelineMap[key] || { label: key, visits: 0, threats: 0 };
        bucket.visits += 1;
        timelineMap[key] = bucket;
      }

      const eventSeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 };
      const eventTypeCounts: Record<string, number> = {};
      const oneDayAgo = now - 24 * 3600_000;
      let failedLogins24h = 0;
      let unresolvedThreats = 0;

      for (const ev of events) {
        if (ev.severity in eventSeverityCounts) {
          eventSeverityCounts[ev.severity as keyof typeof eventSeverityCounts] += 1;
        }
        eventTypeCounts[ev.type] = (eventTypeCounts[ev.type] || 0) + 1;
        const evTime = new Date(ev.createdAt).getTime();
        if (evTime >= oneDayAgo && (ev.type === 'failed_login' || ev.type === 'dev_auth_fail')) {
          failedLogins24h += 1;
        }
        if (!ev.resolved && (ev.severity === 'high' || ev.severity === 'critical')) {
          unresolvedThreats += 1;
        }
        if (!sinceMs || evTime >= sinceMs) {
          const key = bucketKey(ev.createdAt);
          const bucket = timelineMap[key] || { label: key, visits: 0, threats: 0 };
          if (ev.severity === 'high' || ev.severity === 'critical' || ev.type === 'rate_limited' || ev.type === 'failed_login') {
            bucket.threats += 1;
          }
          timelineMap[key] = bucket;
        }
      }

      const activeOrders = orders.filter((o: any) => o.status !== 'Cancelled' && o.status !== 'Refunded');
      const totalRevenue = activeOrders.reduce((s: number, o: any) => s + Number(o.total || 0), 0);

      // Clean list sorting
      const toSorted = (m: Record<string, number>, limit = 8) =>
        Object.entries(m)
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, limit);

      const topRoutes = Object.entries(routeMap)
        .map(([path, info]) => ({
          path,
          visits: info.count,
          avgMs: info.count ? Math.round(info.totalMs / info.count) : 0,
        }))
        .sort((a, b) => b.visits - a.visits)
        .slice(0, 10);

      const timeline = Object.values(timelineMap).reverse().slice(-14);

      const sanitizedUsers = users.map((u: any) => ({
        ...u,
        credentialProtection: 'scrypt-hashed',
        isEnvAdmin:
          Boolean(process.env.PAK_TAJARAT_ADMIN_EMAIL) &&
          String(u.email || '').toLowerCase() === String(process.env.PAK_TAJARAT_ADMIN_EMAIL || '').toLowerCase(),
      }));

      const errorSummary = {
        total: errorLogs.length,
        unresolved: errorLogs.filter((e) => !e.resolved).length,
        critical: errorLogs.filter((e) => !e.resolved && e.severity === 'critical').length,
        frontend: errorLogs.filter((e) => e.source === 'frontend').length,
        backend: errorLogs.filter((e) => e.source === 'backend').length,
        api: errorLogs.filter((e) => e.source === 'api').length,
      };

      res.json({
        developer: req.devSession,
        summary: {
          totalVisits: trafficLogs.length,
          uniqueVisitors: uniqueIps.size,
          totalEvents: events.length,
          unresolvedThreats,
          unresolvedErrors: errorSummary.unresolved,
          failedLogins24h,
          blockedIpCount: blockedIps.length,
          totalUsers: users.length,
          adminCount: users.filter((u: any) => ['Super Admin', 'Admin', 'Staff'].includes(u.role)).length,
          totalProducts: products.length,
          totalOrders: orders.length,
          totalRevenue,
        },
        errors: {
          logs: errorLogs,
          summary: errorSummary,
        },
        security: {
          events,
          blockedIps,
          severityCounts: eventSeverityCounts,
          eventTypes: toSorted(eventTypeCounts, 8),
        },
        traffic: {
          timeline,
          sources: toSorted(sourceMap, 8),
          countries: toSorted(countryMap, 8),
          devices: toSorted(deviceMap, 6),
          browsers: toSorted(browserMap, 6),
          topRoutes,
          recentHits: trafficLogs.slice(0, 60),
        },
        users: sanitizedUsers,
        products,
        categories,
        config: {
          maintenanceMode: devCfg.maintenanceMode,
          registrationLocked: devCfg.registrationLocked,
          strictRateLimit: devCfg.strictRateLimit,
          envConfigured: credStatus.envConfigured,
          panelManaged: credStatus.panelManaged,
          setupCompletedAt: credStatus.setupCompletedAt,
          db: getDbStatus(),
          storage: getR2Status(),
          adminEnvEmailConfigured: Boolean(process.env.PAK_TAJARAT_ADMIN_EMAIL?.trim()),
          adminEnvPasswordConfigured: Boolean(
            process.env.PAK_TAJARAT_ADMIN_PASSWORD?.trim() || process.env.ADMIN_PASSCODE?.trim()
          ),
        },
        availablePermissions: ALL_PERMISSIONS,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load developer console data.' });
    }
  });

  // IP Block / Unblock
  router.post('/blocked-ips', async (req: DeveloperRequest, res) => {
    const schema = z.object({
      ip: z.string().trim().min(3).max(80),
      reason: z.string().trim().max(200).optional(),
      hours: z.number().min(0).max(8760).nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid IP address is required.' });
    const record = await blockIpAddress({
      ip: parsed.data.ip,
      reason: parsed.data.reason,
      blockedBy: req.devSession?.email || 'developer',
      hours: parsed.data.hours ?? null,
    });
    await logSecurityEvent({
      req,
      ip: parsed.data.ip,
      type: 'ip_blocked',
      severity: 'medium',
      actorEmail: req.devSession?.email,
      details: `IP blocked by developer: ${record.reason}`,
    });
    res.status(201).json({ blockedIp: record });
  });

  router.delete('/blocked-ips/:ip', async (req: DeveloperRequest, res) => {
    const ip = decodeURIComponent(req.params.ip);
    await unblockIpAddress(ip);
    await logSecurityEvent({
      req,
      ip,
      type: 'ip_unblocked',
      severity: 'low',
      actorEmail: req.devSession?.email,
      details: 'IP removed from blocklist by developer.',
    });
    res.json({ ok: true });
  });

  // Security Event actions
  router.patch('/events/:id/resolve', async (req, res) => {
    await resolveSecurityEvent(req.params.id);
    res.json({ ok: true });
  });

  router.post('/events/clear-resolved', async (_req, res) => {
    const removed = await clearResolvedSecurityEvents();
    res.json({ ok: true, removed });
  });

  // Bug / Error Log actions
  router.patch('/errors/:id/resolve', async (req, res) => {
    await resolveAppError(req.params.id);
    res.json({ ok: true });
  });

  router.post('/errors/clear-resolved', async (_req, res) => {
    const removed = await clearResolvedAppErrors();
    res.json({ ok: true, removed });
  });

  // RBAC User / Admin / Staff Management
  const createUserSchema = z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(150),
    phone: z.string().trim().max(30).optional().default(''),
    password: z.string().min(6).max(128).optional(),
    autoGeneratePassword: z.boolean().optional(),
    role: z.enum(['Customer', 'Staff', 'Admin', 'Super Admin']),
    permissions: z.array(z.string()).optional().default([]),
  });

  router.post('/users', async (req: DeveloperRequest, res) => {
    try {
      const parsed = createUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account details.' });
      }
      const existing = await store.findUserByEmail(parsed.data.email);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      const finalPassword = parsed.data.autoGeneratePassword || !parsed.data.password
        ? generateSecurePassword(14)
        : parsed.data.password;

      const filteredPermissions =
        parsed.data.role === 'Super Admin' || parsed.data.role === 'Admin'
          ? ALL_PERMISSIONS
          : parsed.data.role === 'Staff'
          ? parsed.data.permissions.filter((p) => ALL_PERMISSIONS.includes(p))
          : [];

      const created = await store.createUser({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        password: finalPassword,
        role: parsed.data.role,
        permissions: filteredPermissions,
      });

      await logSecurityEvent({
        req,
        type: 'account_created',
        severity: 'low',
        actorEmail: req.devSession?.email,
        details: `Created ${parsed.data.role} account (${parsed.data.email}) with permissions: ${filteredPermissions.join(', ') || 'none'}`,
      });

      res.status(201).json({
        user: sanitizeUser(created),
        issuedPassword: finalPassword,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to create account.' });
    }
  });

  router.patch('/users/:id', async (req: DeveloperRequest, res) => {
    try {
      const schema = z.object({
        fullName: z.string().trim().min(2).max(100).optional(),
        email: z.string().trim().email().max(150).optional(),
        role: z.enum(['Customer', 'Staff', 'Admin', 'Super Admin']).optional(),
        permissions: z.array(z.string()).optional(),
        isActive: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid account update.' });
      }

      const patch: any = { ...parsed.data };
      if (patch.email) {
        const normalizedEmail = patch.email.toLowerCase();
        const conflict = await store.findUserByEmail(normalizedEmail);
        if (conflict && String(conflict.id) !== String(req.params.id)) {
          return res.status(409).json({ error: 'Another account is already using this email address.' });
        }
        patch.email = normalizedEmail;
      }
      if (patch.permissions) {
        patch.permissions = patch.permissions.filter((p: string) => ALL_PERMISSIONS.includes(p));
      }
      if (patch.role === 'Super Admin' || patch.role === 'Admin') {
        patch.permissions = ALL_PERMISSIONS;
      } else if (patch.role === 'Customer') {
        patch.permissions = [];
      }

      const updated = await store.updateUser(req.params.id, patch);
      if (!updated) return res.status(404).json({ error: 'Account not found.' });

      await logSecurityEvent({
        req,
        type: 'access_updated',
        severity: 'medium',
        actorEmail: req.devSession?.email,
        details: `Updated account ${updated.email} -> role: ${updated.role}, active: ${updated.isActive}, perms: ${(updated.permissions || []).join(',')}`,
      });

      res.json({ user: sanitizeUser(updated) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to update account.' });
    }
  });

  router.post('/users/:id/reset-password', async (req: DeveloperRequest, res) => {
    try {
      const schema = z.object({
        newPassword: z.string().min(6).max(128).optional(),
        autoGenerate: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body || {});
      if (!parsed.success) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

      const passwordToSet =
        parsed.data.autoGenerate || !parsed.data.newPassword
          ? generateSecurePassword(14)
          : parsed.data.newPassword;

      const updated = await store.updateUser(req.params.id, { newPassword: passwordToSet });
      if (!updated) return res.status(404).json({ error: 'Account not found.' });

      await logSecurityEvent({
        req,
        type: 'password_reset',
        severity: 'medium',
        actorEmail: req.devSession?.email,
        details: `Password securely reset (scrypt) for ${updated.email}`,
      });

      res.json({ user: sanitizeUser(updated), issuedPassword: passwordToSet });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to reset password.' });
    }
  });

  router.delete('/users/:id', async (req: DeveloperRequest, res) => {
    await store.deleteUser(req.params.id);
    await logSecurityEvent({
      req,
      type: 'account_deleted',
      severity: 'medium',
      actorEmail: req.devSession?.email,
      details: `Deleted user account ID: ${req.params.id}`,
    });
    res.json({ ok: true });
  });

  // Direct Developer Product Management
  router.post('/products', async (req: DeveloperRequest, res) => {
    try {
      const product = await store.upsertProduct(req.body, req.devSession?.email || 'developer');
      res.status(201).json({ product });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to save product.' });
    }
  });

  router.patch('/products/:id/stock', async (req: DeveloperRequest, res) => {
    const stock = Number(req.body?.stock);
    if (Number.isNaN(stock) || stock < 0) return res.status(400).json({ error: 'Invalid stock count.' });
    const product = await store.adjustProductStock(
      req.params.id,
      stock,
      'Developer console adjustment',
      req.devSession?.email || 'developer'
    );
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    res.json({ product });
  });

  router.delete('/products/:id', async (req, res) => {
    await store.deleteProduct(req.params.id);
    res.json({ ok: true });
  });

  // Security Config toggles
  router.put('/security-config', async (req: DeveloperRequest, res) => {
    const schema = z.object({
      maintenanceMode: z.boolean().optional(),
      registrationLocked: z.boolean().optional(),
      strictRateLimit: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid configuration payload.' });
    const saved = await saveDevConfig(parsed.data);
    await logSecurityEvent({
      req,
      type: 'security_config_updated',
      severity: 'medium',
      actorEmail: req.devSession?.email,
      details: `maintenance=${saved.maintenanceMode}, regLocked=${saved.registrationLocked}, strictRL=${saved.strictRateLimit}`,
    });
    res.json({
      config: {
        maintenanceMode: saved.maintenanceMode,
        registrationLocked: saved.registrationLocked,
        strictRateLimit: saved.strictRateLimit,
      },
    });
  });

  // Change Developer Email and/or Password from inside the Developer Panel
  router.post('/change-credentials', async (req: DeveloperRequest, res) => {
    try {
      const schema = z.object({
        currentPassword: z.string().min(1, 'Current password is required.'),
        newEmail: z.string().trim().email('Enter a valid email address.').max(150).optional(),
        newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128).optional(),
      });
      const parsed = schema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials payload.' });
      }
      if (!parsed.data.newEmail && !parsed.data.newPassword) {
        return res.status(400).json({ error: 'Enter a new email or a new password to update.' });
      }
      const currentEmail = req.devSession!.email;
      const check = await verifyDeveloperCredentials(currentEmail, parsed.data.currentPassword);
      if (!check.ok) {
        return res.status(400).json({ error: 'Current developer password is incorrect.' });
      }

      const targetEmail = (parsed.data.newEmail || currentEmail).trim().toLowerCase();
      await saveDevConfig({
        email: targetEmail,
        ...(parsed.data.newPassword ? { newPassword: parsed.data.newPassword } : {}),
        panelManaged: true,
        setupCompletedAt: (await getDevConfig(true)).setupCompletedAt || new Date().toISOString(),
      });

      const refreshedToken = createDevSessionToken(targetEmail);
      setDevSessionCookie(res, refreshedToken);

      await logSecurityEvent({
        req,
        type: 'dev_credentials_changed',
        severity: 'high',
        actorEmail: targetEmail,
        details: `Developer credentials updated (${parsed.data.newEmail ? `email -> ${targetEmail}` : 'email unchanged'}${parsed.data.newPassword ? ', password rotated' : ''}).`,
      });

      res.json({
        ok: true,
        developer: { email: targetEmail },
        token: refreshedToken,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to update developer credentials.' });
    }
  });

  router.post('/change-password', async (req: DeveloperRequest, res) => {
    try {
      const schema = z.object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(8).max(128),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'New password must be at least 8 characters.' });
      const check = await verifyDeveloperCredentials(req.devSession!.email, parsed.data.currentPassword);
      if (!check.ok) return res.status(400).json({ error: 'Current password is incorrect.' });
      await saveDevConfig({
        email: req.devSession!.email,
        newPassword: parsed.data.newPassword,
        panelManaged: true,
        setupCompletedAt: (await getDevConfig(true)).setupCompletedAt || new Date().toISOString(),
      });
      await logSecurityEvent({
        req,
        type: 'dev_password_changed',
        severity: 'high',
        actorEmail: req.devSession?.email,
        details: 'Developer Console password rotated successfully.',
      });
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to rotate password.' });
    }
  });

  // ---------------- AK AI GUARDIAN (PROTECTED) ----------------
  router.get('/guardian/overview', async (req, res) => {
    try {
      const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
      const snapshot = await getGuardianSnapshot(projectId);
      res.json(snapshot);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load AK AI Guardian snapshot.' });
    }
  });

  router.get('/guardian/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, at: new Date().toISOString() })}\n\n`);
    registerGuardianSseClient(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
    });
  });

  router.post('/guardian/health-check/gemini', async (req: DeveloperRequest, res) => {
    try {
      const projectId = req.body?.projectId ? String(req.body.projectId) : undefined;
      const result = await runGeminiHealthCheck(projectId);
      await recordGuardianAudit({
        projectId,
        actor: req.devSession?.email || 'developer',
        action: 'GEMINI_HEALTH_CHECK',
        entityType: 'integration',
        entityId: 'gemini',
        details: `${result.state}: ${result.detail}`,
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Gemini health check failed.' });
    }
  });

  const analyzeSchema = z.object({
    projectId: z.string().max(60).optional(),
    errorId: z.string().max(80).optional(),
    source: z.enum(['frontend', 'backend', 'api']).optional().default('frontend'),
    severity: z.enum(['warning', 'error', 'critical']).optional().default('error'),
    message: z.string().trim().min(1).max(500).optional(),
    stack: z.string().max(3000).optional(),
    route: z.string().max(200).optional(),
    component: z.string().max(120).optional(),
  });

  router.post('/guardian/analyze', async (req: DeveloperRequest, res) => {
    try {
      const parsed = analyzeSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid error payload.' });
      }
      let payload = { ...parsed.data };
      if (payload.errorId && !payload.message) {
        const errors = await listAppErrors(200);
        const found = errors.find((e) => e.id === payload.errorId);
        if (!found) return res.status(404).json({ error: 'Error log not found.' });
        payload = {
          projectId: payload.projectId,
          errorId: found.id,
          source: found.source,
          severity: found.severity,
          message: found.message,
          stack: found.stack,
          route: found.route,
          component: found.component,
        };
      }
      if (!payload.message) {
        return res.status(400).json({ error: 'Provide an errorId or error message to analyze.' });
      }
      const repair = await enqueueErrorForAnalysis({
        projectId: payload.projectId,
        errorId: payload.errorId,
        source: payload.source,
        severity: payload.severity,
        message: payload.message,
        stack: payload.stack,
        route: payload.route,
        component: payload.component,
        actor: req.devSession?.email || 'developer',
      });
      res.status(202).json({ repair });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to enqueue AI analysis.' });
    }
  });

  router.post('/guardian/repairs/:repairId/approve', async (req: DeveloperRequest, res) => {
    const repair = await approveGuardianRepair(req.params.repairId, req.devSession?.email || 'developer');
    if (!repair) return res.status(404).json({ error: 'Repair proposal not found.' });
    res.json({ repair });
  });

  router.post('/guardian/repairs/:repairId/reject', async (req: DeveloperRequest, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 200) : 'Rejected by developer';
    const repair = await rejectGuardianRepair(req.params.repairId, req.devSession?.email || 'developer', reason);
    if (!repair) return res.status(404).json({ error: 'Repair proposal not found.' });
    res.json({ repair });
  });

  router.post('/guardian/repairs/:repairId/rollback', async (req: DeveloperRequest, res) => {
    const repair = await rollbackGuardianRepair(req.params.repairId, req.devSession?.email || 'developer');
    if (!repair) return res.status(404).json({ error: 'Repair proposal not found.' });
    res.json({ repair });
  });

  router.post('/guardian/repairs/:repairId/verify', async (req: DeveloperRequest, res) => {
    const repair = await verifyGuardianRepair(req.params.repairId, req.devSession?.email || 'developer');
    if (!repair) return res.status(404).json({ error: 'Repair proposal not found.' });
    res.json({ repair });
  });

  const projectSchema = z.object({
    projectId: z.string().max(60).optional(),
    name: z.string().trim().min(2).max(80).optional(),
    type: z.enum(['ecommerce', 'school', 'business', 'saas', 'custom']).optional(),
    domain: z.string().max(200).optional(),
    mode: z.enum(['monitor', 'safe_auto', 'approval']).optional(),
    model: z.enum(['gemini-helium', 'gemini-3.5-flash-lite']).optional(),
    killSwitch: z.boolean().optional(),
    samplingRate: z.number().min(0.05).max(1).optional(),
    perfBudgetMs: z.number().min(100).max(5000).optional(),
    githubRepo: z.string().max(140).optional(),
    vercelProjectId: z.string().max(120).optional(),
    isActive: z.boolean().optional(),
  });

  router.put('/guardian/projects', async (req: DeveloperRequest, res) => {
    try {
      const parsed = projectSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project policy.' });
      }
      const project = await upsertGuardianProject(parsed.data, req.devSession?.email || 'developer');
      res.json({ project });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save project.' });
    }
  });

  router.post('/guardian/kill-switch', async (req: DeveloperRequest, res) => {
    const enabled = Boolean(req.body?.enabled);
    const projectId = req.body?.projectId ? String(req.body.projectId) : undefined;
    setGuardianKillSwitch(enabled, projectId);
    await recordGuardianAudit({
      projectId,
      actor: req.devSession?.email || 'developer',
      action: enabled ? 'KILL_SWITCH_ENABLED' : 'KILL_SWITCH_DISABLED',
      entityType: 'system',
      entityId: projectId || 'pak-tajarat-main',
      details: enabled
        ? 'Emergency kill switch activated — AI background queue cleared and paused.'
        : 'AI Guardian background monitoring resumed.',
    });
    res.json({ ok: true, killSwitch: enabled });
  });

  router.post('/guardian/notifications/read', (req, res) => {
    const id = String(req.body?.id || 'all');
    markGuardianNotificationRead(id);
    res.json({ ok: true });
  });

  return router;
}
