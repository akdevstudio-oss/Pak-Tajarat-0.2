import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { getDbStatus } from './db';
import {
  AuthenticatedRequest,
  clearSessionCookie,
  createSessionToken,
  hashPassword,
  rateLimitAuth,
  requireAdmin,
  requireAuth,
  requirePermission,
  setSessionCookie,
  verifyPassword,
} from './auth';
import { ORDER_STATUSES, store } from './store';
import { createR2PresignedUpload, deleteObjectFromR2, getObjectFromR2, getR2Status, uploadBufferToR2 } from './r2';
import { getDevConfig, logAppError, logSecurityEvent } from './security';
import { recordPerfSample } from './guardianEngine';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function sanitizeUser(user: any) {
  if (!user) return null;
  const { passwordHash: _p, ...safe } = user;
  return safe;
}

export function createApiRouter() {
  const router = express.Router();

  // ---------------- HEALTH & STOREFRONT BOOTSTRAP ----------------
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'pak-tajarat-api',
      db: getDbStatus(),
      storage: getR2Status(),
    });
  });

  // Public rate-limited client error/bug reporter (sanitized & bounded)
  const clientErrorSchema = z.object({
    source: z.enum(['frontend', 'api']).optional().default('frontend'),
    severity: z.enum(['warning', 'error', 'critical']).optional().default('error'),
    message: z.string().trim().min(1).max(500),
    stack: z.string().max(3000).optional().default(''),
    route: z.string().max(200).optional().default(''),
    component: z.string().max(120).optional().default(''),
    statusCode: z.number().int().min(0).max(599).optional().default(0),
    method: z.string().max(12).optional().default(''),
  });

  router.post('/telemetry/error', rateLimitAuth(40, 5 * 60 * 1000), async (req, res) => {
    try {
      const parsed = clientErrorSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ ok: false });
      await logAppError({
        req,
        source: parsed.data.source,
        severity: parsed.data.severity,
        message: parsed.data.message,
        stack: parsed.data.stack,
        route: parsed.data.route,
        component: parsed.data.component,
        statusCode: parsed.data.statusCode,
        method: parsed.data.method,
      });
      res.status(202).json({ ok: true });
    } catch {
      res.status(202).json({ ok: false });
    }
  });

  // Public rate-limited, zero-blocking Core Web Vitals telemetry endpoint
  const clientPerfSchema = z.object({
    route: z.string().max(140).optional().default('/'),
    lcp: z.number().min(0).max(60000).optional().default(0),
    inp: z.number().min(0).max(15000).optional().default(0),
    cls: z.number().min(0).max(10).optional().default(0),
    ttfb: z.number().min(0).max(30000).optional().default(0),
    apiLatencyMs: z.number().min(0).max(30000).optional().default(0),
    overheadMs: z.number().min(0).max(5000).optional().default(0),
    device: z.string().max(24).optional().default('Desktop'),
  });

  router.post('/telemetry/perf', rateLimitAuth(60, 5 * 60 * 1000), (req, res) => {
    const parsed = clientPerfSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(202).json({ ok: false });
    }
    const payload = parsed.data;
    // Respond immediately so visitor navigation/unload never waits
    res.status(202).json({ ok: true });
    setImmediate(() => {
      void recordPerfSample(payload).catch(() => undefined);
    });
  });

  router.get('/storefront', async (_req, res) => {
    try {
      const [products, categories, brands, banners, homepageSections, siteSettings, staticPages, blogs, reviews] =
        await Promise.all([
          store.listProducts({ includeDrafts: false, includeCostPrice: false }),
          store.listCategories(false),
          store.listBrands(),
          store.listBanners(true),
          store.listHomepageSections(),
          store.getSiteSettings(),
          store.listStaticPages(),
          store.listBlogs(true),
          store.listReviews({ onlyApproved: true }),
        ]);

      // Attach accurate product counts per category
      const categoryCounts: Record<string, number> = {};
      for (const p of products) {
        categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
      }
      const enrichedCategories = categories.map((c: any) => ({
        ...c,
        productCount: categoryCounts[c.name] || 0,
      }));

      res.json({
        products,
        categories: enrichedCategories,
        brands,
        banners,
        homepageSections,
        siteSettings,
        staticPages,
        blogs,
        reviews,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load storefront data.' });
    }
  });

  // ---------------- AUTHENTICATION ----------------
  const registerSchema = z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(150),
    phone: z.string().trim().max(30).optional().default(''),
    password: z.string().min(6).max(128),
  });

  router.post('/auth/register', rateLimitAuth(20), async (req, res) => {
    try {
      const devCfg = await getDevConfig();
      if (devCfg.registrationLocked) {
        return res.status(403).json({ error: 'New account registration is temporarily paused by site security.' });
      }
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input.' });
      }
      const existing = await store.findUserByEmail(parsed.data.email);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      const user = await store.createUser({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        password: parsed.data.password,
        role: 'Customer',
      });
      const token = createSessionToken({
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        permissions: user.permissions || [],
      });
      setSessionCookie(res, token);
      res.status(201).json({ user: sanitizeUser(user), token });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Registration failed.' });
    }
  });

  const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  });

  router.post('/auth/login', rateLimitAuth(20), async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Valid email and password are required.' });
      }
      const user = await store.findUserByEmail(parsed.data.email);
      if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
        void logSecurityEvent({
          req,
          type: 'failed_login',
          severity: 'medium',
          actorEmail: parsed.data.email,
          details: 'Invalid customer sign-in credentials',
        });
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      if (user.isActive === false) {
        return res.status(403).json({ error: 'Account is suspended. Contact Pak-Tajarat support.' });
      }
      const token = createSessionToken({
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        permissions: user.permissions || [],
      });
      setSessionCookie(res, token);
      res.json({ user: sanitizeUser(user), token });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Sign in failed.' });
    }
  });

  router.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get('/auth/me', async (req: AuthenticatedRequest, res) => {
    if (!req.sessionUser) {
      return res.json({ user: null });
    }
    const user = await store.findUserById(req.sessionUser.userId);
    if (!user) {
      clearSessionCookie(res);
      return res.json({ user: null });
    }
    res.json({ user: sanitizeUser(user) });
  });

  router.get('/auth/admin-status', async (_req, res) => {
    const hasAdmin = await store.hasAnyAdmin();
    res.json({
      hasAdmin,
      passcodeConfigured: Boolean(
        process.env.PAK_TAJARAT_ADMIN_PASSWORD?.trim() || process.env.ADMIN_PASSCODE?.trim()
      ),
    });
  });

  const claimAdminSchema = z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email(),
    password: z.string().min(8).max(128),
  });

  router.post('/auth/claim-admin', rateLimitAuth(10), async (req, res) => {
    try {
      const hasAdmin = await store.hasAnyAdmin();
      if (hasAdmin) {
        return res.status(403).json({ error: 'Super Admin already configured. Please sign in.' });
      }
      const parsed = claimAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin details.' });
      }
      const existing = await store.findUserByEmail(parsed.data.email);
      let adminUser: any;
      if (existing) {
        adminUser = await store.updateUser(existing.id, {
          fullName: parsed.data.fullName,
          role: 'Super Admin',
          permissions: ['products', 'orders', 'inventory', 'customers', 'marketing', 'cms', 'reports', 'settings', 'staff', 'blogs'],
          newPassword: parsed.data.password,
          isActive: true,
        });
      } else {
        adminUser = await store.createUser({
          fullName: parsed.data.fullName,
          email: parsed.data.email,
          password: parsed.data.password,
          role: 'Super Admin',
          permissions: ['products', 'orders', 'inventory', 'customers', 'marketing', 'cms', 'reports', 'settings', 'staff', 'blogs'],
        });
      }
      const token = createSessionToken({
        userId: adminUser.id,
        email: adminUser.email,
        fullName: adminUser.fullName,
        role: adminUser.role,
        permissions: adminUser.permissions || [],
      });
      setSessionCookie(res, token);
      await store.logActivity({
        actorId: adminUser.id,
        actorEmail: adminUser.email,
        actorRole: 'Super Admin',
        action: 'CLAIM_SUPER_ADMIN',
        entity: 'Auth',
        details: 'Initial Super Admin claimed access.',
      });
      res.status(201).json({ user: sanitizeUser(adminUser), token });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Could not setup Super Admin.' });
    }
  });

  router.post('/auth/admin-login', rateLimitAuth(12), async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Valid admin email and password are required.' });
      }

      const submittedEmail = parsed.data.email.trim().toLowerCase();
      const submittedPassword = parsed.data.password;
      const envAdminEmail = (
        process.env.PAK_TAJARAT_ADMIN_EMAIL?.trim() ||
        process.env.ADMIN_EMAIL?.trim() ||
        ''
      ).toLowerCase();
      const envAdminPass =
        process.env.PAK_TAJARAT_ADMIN_PASSWORD?.trim() ||
        process.env.ADMIN_PASSCODE?.trim() ||
        '';
      const matchesEnvAdmin = Boolean(
        envAdminPass &&
          submittedPassword === envAdminPass &&
          (!envAdminEmail || submittedEmail === envAdminEmail)
      );

      let user = await store.findUserByEmail(submittedEmail);
      const allPermissions = [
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

      if (matchesEnvAdmin) {
        if (!user) {
          user = await store.createUser({
            fullName: 'Pak-Tajarat Super Admin',
            email: submittedEmail,
            phone: '+92 3274267371',
            password: submittedPassword,
            role: 'Super Admin',
            permissions: allPermissions,
          });
        } else if (!verifyPassword(submittedPassword, user.passwordHash) || !['Staff', 'Admin', 'Super Admin'].includes(user.role)) {
          user = await store.updateUser(user.id, {
            role: 'Super Admin',
            permissions: allPermissions,
            newPassword: submittedPassword,
            isActive: true,
          });
        }
      } else if (!user || !verifyPassword(submittedPassword, user.passwordHash)) {
        void logSecurityEvent({
          req,
          type: 'failed_login',
          severity: 'high',
          actorEmail: submittedEmail,
          details: 'Failed admin panel sign-in attempt',
        });
        return res.status(401).json({ error: 'Invalid admin credentials.' });
      }

      if (!['Staff', 'Admin', 'Super Admin'].includes(user.role)) {
        void logSecurityEvent({
          req,
          type: 'unauthorized_access',
          severity: 'high',
          actorEmail: submittedEmail,
          details: 'Customer account attempted to sign in to Admin panel',
        });
        return res.status(403).json({ error: 'This account does not have administrative privileges.' });
      }
      if (user.isActive === false) {
        return res.status(403).json({ error: 'Admin account is deactivated.' });
      }
      const token = createSessionToken({
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        permissions: user.permissions || [],
      });
      setSessionCookie(res, token);
      await store.logActivity({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'ADMIN_LOGIN',
        entity: 'Auth',
      });
      res.json({ user: sanitizeUser(user), token });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Admin login failed.' });
    }
  });

  // ---------------- CATALOGUE & SEARCH ----------------
  router.get('/products', async (req, res) => {
    try {
      const all = await store.listProducts({ includeDrafts: false, includeCostPrice: false });
      const q = String(req.query.q || '').trim().toLowerCase();
      const category = String(req.query.category || '').trim().toLowerCase();
      const subcategory = String(req.query.subcategory || '').trim().toLowerCase();
      const brand = String(req.query.brand || '').trim().toLowerCase();
      const filterTag = String(req.query.filter || '').trim().toLowerCase();
      const minPrice = Number(req.query.minPrice || 0);
      const maxPrice = Number(req.query.maxPrice || 0);
      const inStock = req.query.inStock === 'true';
      const minRating = Number(req.query.rating || 0);
      const sort = String(req.query.sort || 'featured');
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(60, Math.max(1, Number(req.query.limit || 24)));

      let filtered = all.filter((p: any) => {
        if (q) {
          const hay = `${p.name} ${p.category} ${p.subcategory || ''} ${p.brand || ''} ${(p.tags || []).join(' ')} ${p.shortDescription || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (category && category !== 'all') {
          const catSlug = p.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          if (p.category.toLowerCase() !== category && catSlug !== category) return false;
        }
        if (subcategory) {
          const subSlug = (p.subcategory || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
          if ((p.subcategory || '').toLowerCase() !== subcategory && subSlug !== subcategory) return false;
        }
        if (brand && (p.brand || '').toLowerCase() !== brand) return false;
        if (filterTag === 'deals' && !p.isTodayDeal && !(p.originalPrice && p.originalPrice > p.price)) return false;
        if (filterTag === 'trending' && !p.isTrending) return false;
        if (filterTag === 'new' && !p.isNewArrival) return false;
        if (filterTag === 'bestsellers' && !p.isBestSeller) return false;
        if (filterTag === 'offers' && !p.isSpecialOffer) return false;
        if (minPrice > 0 && p.price < minPrice) return false;
        if (maxPrice > 0 && p.price > maxPrice) return false;
        if (inStock && p.stock <= 0) return false;
        if (minRating > 0 && (p.rating || 0) < minRating) return false;
        return true;
      });

      if (sort === 'price-asc') filtered.sort((a: any, b: any) => a.price - b.price);
      else if (sort === 'price-desc') filtered.sort((a: any, b: any) => b.price - a.price);
      else if (sort === 'rating') filtered.sort((a: any, b: any) => (b.rating || 0) - (a.rating || 0));
      else if (sort === 'popular') filtered.sort((a: any, b: any) => (b.salesCount || 0) - (a.salesCount || 0));
      else if (sort === 'newest') filtered.sort((a: any, b: any) => Number(b.isNewArrival ? 1 : 0) - Number(a.isNewArrival ? 1 : 0));

      const total = filtered.length;
      const start = (page - 1) * limit;
      const paginated = filtered.slice(start, start + limit);

      res.json({ products: paginated, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to fetch products.' });
    }
  });

  router.get('/products/search', async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) return res.json({ suggestions: [] });
    const all = await store.listProducts({ includeDrafts: false, includeCostPrice: false });
    const suggestions = all
      .filter((p: any) =>
        `${p.name} ${p.category} ${p.subcategory || ''} ${p.brand || ''} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q)
      )
      .slice(0, 8)
      .map((p: any) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        category: p.category,
        price: p.price,
        originalPrice: p.originalPrice,
        image: p.image,
      }));
    res.json({ suggestions });
  });

  router.get('/products/:slugOrId', async (req, res) => {
    const product = await store.getProductByIdOrSlug(req.params.slugOrId, false);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const reviews = await store.listReviews({ productId: product.id, onlyApproved: true });
    res.json({ product, reviews });
  });

  const reviewSchema = z.object({
    userName: z.string().trim().min(2).max(80),
    userEmail: z.string().trim().email().optional().or(z.literal('')),
    rating: z.number().min(1).max(5),
    comment: z.string().trim().min(4).max(1000),
  });

  router.post('/products/:id/reviews', async (req: AuthenticatedRequest, res) => {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review data.' });
    }
    const product = await store.getProductByIdOrSlug(req.params.id, false);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    const review = await store.createReview({
      productId: product.id,
      userId: req.sessionUser?.userId || '',
      userName: req.sessionUser?.fullName || parsed.data.userName,
      userEmail: req.sessionUser?.email || parsed.data.userEmail || '',
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });
    res.status(201).json({ review });
  });

  router.get('/categories', async (_req, res) => {
    const categories = await store.listCategories(false);
    res.json({ categories });
  });

  router.get('/brands', async (_req, res) => {
    const brands = await store.listBrands();
    res.json({ brands });
  });

  router.get('/pages/:slug', async (req, res) => {
    const page = await store.getStaticPage(req.params.slug);
    if (!page) return res.status(404).json({ error: 'Page not found.' });
    res.json({ page });
  });

  // ---------------- CART & COUPONS ----------------
  router.get('/cart', async (req: AuthenticatedRequest, res) => {
    const sessionKey = req.sessionUser?.userId || String(req.headers['x-cart-session'] || 'guest-default');
    const cart = await store.getCart(sessionKey);
    res.json({ cart });
  });

  router.put('/cart', async (req: AuthenticatedRequest, res) => {
    const sessionKey = req.sessionUser?.userId || String(req.headers['x-cart-session'] || 'guest-default');
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode : '';
    const cart = await store.saveCart(sessionKey, items, couponCode, req.sessionUser?.userId);
    res.json({ cart });
  });

  router.post('/coupons/validate', async (req, res) => {
    const code = String(req.body?.code || '');
    const subtotal = Number(req.body?.subtotal || 0);
    if (!code) return res.status(400).json({ valid: false, message: 'Please enter a coupon code.' });
    const result = await store.validateCoupon(code, subtotal);
    res.json(result);
  });

  // ---------------- ORDERS & TRACKING ----------------
  const createOrderSchema = z.object({
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.number().int().min(1).max(50),
          variantId: z.string().optional(),
        })
      )
      .min(1),
    shippingAddress: z.object({
      fullName: z.string().trim().min(2).max(100),
      phone: z.string().trim().min(7).max(25),
      email: z.string().trim().email().optional().or(z.literal('')),
      city: z.string().trim().min(2).max(80),
      province: z.string().trim().min(2).max(80),
      addressLine: z.string().trim().min(5).max(300),
      zipCode: z.string().trim().max(20).optional().default(''),
    }),
    couponCode: z.string().trim().max(40).optional().default(''),
    orderNotes: z.string().trim().max(500).optional().default(''),
    paymentMethod: z.string().trim().max(50).optional().default('Cash on Delivery'),
    idempotencyKey: z.string().trim().max(100).optional(),
  });

  router.post('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const devCfg = await getDevConfig();
      if (devCfg.maintenanceMode) {
        return res.status(503).json({ error: 'Store checkout is temporarily paused for maintenance. Please try again shortly.' });
      }
      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid checkout information.' });
      }
      const order = await store.createOrder({
        userId: req.sessionUser!.userId,
        customerEmail: req.sessionUser!.email || parsed.data.shippingAddress.email || '',
        items: parsed.data.items,
        shippingAddress: parsed.data.shippingAddress,
        couponCode: parsed.data.couponCode,
        orderNotes: parsed.data.orderNotes,
        paymentMethod: parsed.data.paymentMethod,
        idempotencyKey: parsed.data.idempotencyKey,
      });
      res.status(201).json({ order });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Unable to place order.' });
    }
  });

  router.get('/orders/track/:orderNumber', async (req, res) => {
    const order = await store.getOrderByIdOrNumber(req.params.orderNumber);
    if (!order) {
      return res.status(404).json({ error: 'Order not found. Please check your Order Number.' });
    }
    const phoneQuery = String(req.query.phone || '').replace(/\D/g, '');
    const orderPhone = String(order.shippingAddress?.phone || '').replace(/\D/g, '');
    if (phoneQuery && orderPhone && !orderPhone.endsWith(phoneQuery.slice(-7))) {
      return res.status(403).json({ error: 'Phone number does not match this order.' });
    }
    res.json({
      order: {
        orderNumber: order.orderNumber,
        status: order.status,
        date: order.date,
        total: order.total,
        subtotal: order.subtotal,
        shipping: order.shipping,
        discount: order.discount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        city: order.shippingAddress?.city,
        province: order.shippingAddress?.province,
        items: order.items,
        statusHistory: order.statusHistory,
      },
    });
  });

  // ---------------- CUSTOMER ACCOUNT ----------------
  router.get('/customer/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
    const orders = await store.listOrders({ userId: req.sessionUser!.userId });
    res.json({ orders });
  });

  router.patch('/customer/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(100),
      phone: z.string().trim().max(30).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid profile details.' });
    const updated = await store.updateUser(req.sessionUser!.userId, parsed.data);
    res.json({ user: sanitizeUser(updated) });
  });

  router.post('/customer/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(6).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    const user = await store.findUserById(req.sessionUser!.userId);
    if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    await store.updateUser(user.id, { passwordHash: hashPassword(parsed.data.newPassword) });
    res.json({ ok: true });
  });

  router.put('/customer/addresses', requireAuth, async (req: AuthenticatedRequest, res) => {
    const addresses = Array.isArray(req.body?.addresses) ? req.body.addresses : [];
    const updated = await store.updateUser(req.sessionUser!.userId, { addresses });
    res.json({ user: sanitizeUser(updated) });
  });

  router.put('/customer/wishlist', requireAuth, async (req: AuthenticatedRequest, res) => {
    const wishlist = Array.isArray(req.body?.wishlist) ? req.body.wishlist.map(String) : [];
    const updated = await store.updateUser(req.sessionUser!.userId, { wishlist });
    res.json({ user: sanitizeUser(updated) });
  });

  // ---------------- NEWSLETTER & CONTACT ----------------
  router.post('/newsletter/subscribe', async (req, res) => {
    const parsed = z.object({ email: z.string().trim().email() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please enter a valid email address.' });
    await store.subscribeNewsletter(parsed.data.email);
    res.json({ ok: true, message: 'Subscribed to Pak-Tajarat updates & offers.' });
  });

  router.post('/contact', async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email(),
      phone: z.string().trim().max(30).optional().default(''),
      subject: z.string().trim().min(2).max(150),
      message: z.string().trim().min(5).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please complete all required fields.' });
    await store.logActivity({
      actorEmail: parsed.data.email,
      actorRole: 'Customer',
      action: 'CONTACT_INQUIRY',
      entity: 'Support',
      details: `${parsed.data.subject}: ${parsed.data.message.slice(0, 120)}`,
    });
    res.status(201).json({ ok: true, message: 'Thank you! Our Pak-Tajarat support team will reply within 24 hours.' });
  });

  // ---------------- ADMIN API ROUTES ----------------
  router.get('/admin/overview', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const role = req.sessionUser!.role;
      const perms = new Set(req.sessionUser!.permissions || []);
      const isFullAdmin = role === 'Super Admin' || role === 'Admin';
      const can = (p: string) => isFullAdmin || perms.has(p);

      const [
        products,
        categories,
        brands,
        orders,
        users,
        coupons,
        reviews,
        banners,
        homepageSections,
        siteSettings,
        staticPages,
        blogs,
        mediaAssets,
        inventoryLogs,
        activityLogs,
      ] = await Promise.all([
        can('products') || can('inventory') || can('reports')
          ? store.listProducts({ includeDrafts: true, includeCostPrice: isFullAdmin || can('reports') })
          : Promise.resolve([]),
        can('products') ? store.listCategories(true) : Promise.resolve([]),
        can('products') ? store.listBrands() : Promise.resolve([]),
        can('orders') || can('reports') ? store.listOrders() : Promise.resolve([]),
        can('customers') || can('staff') ? store.listUsers() : Promise.resolve([]),
        can('marketing') ? store.listCoupons(false) : Promise.resolve([]),
        can('products') ? store.listReviews({ onlyApproved: false }) : Promise.resolve([]),
        can('cms') ? store.listBanners(false) : Promise.resolve([]),
        can('cms') ? store.listHomepageSections() : Promise.resolve([]),
        store.getSiteSettings(),
        can('cms') ? store.listStaticPages() : Promise.resolve([]),
        can('blogs') || can('cms') ? store.listBlogs(false) : Promise.resolve([]),
        can('products') || can('cms') ? store.listMediaAssets() : Promise.resolve([]),
        can('inventory') ? store.listInventoryLogs() : Promise.resolve([]),
        isFullAdmin || can('settings') ? store.listActivityLogs() : Promise.resolve([]),
      ]);

      res.json({
        products,
        categories,
        brands,
        orders,
        users,
        coupons,
        reviews,
        banners,
        homepageSections,
        siteSettings,
        staticPages,
        blogs,
        mediaAssets,
        inventoryLogs,
        activityLogs,
        accessScope: {
          role,
          isFullAdmin,
          permissions: Array.from(perms),
        },
        systemStatus: isFullAdmin || can('settings')
          ? {
              db: getDbStatus(),
              storage: getR2Status(),
            }
          : null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load admin overview.' });
    }
  });

  router.post('/admin/products', requireAdmin, requirePermission('products'), async (req: AuthenticatedRequest, res) => {
    try {
      const product = await store.upsertProduct(req.body, req.sessionUser!.email);
      await store.logActivity({
        actorId: req.sessionUser!.userId,
        actorEmail: req.sessionUser!.email,
        actorRole: req.sessionUser!.role,
        action: req.body.id ? 'UPDATE_PRODUCT' : 'CREATE_PRODUCT',
        entity: 'Product',
        entityId: product.id,
        details: product.name,
      });
      res.status(201).json({ product });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to save product.' });
    }
  });

  router.patch('/admin/products/:id/stock', requireAdmin, requirePermission('inventory'), async (req: AuthenticatedRequest, res) => {
    const stock = Number(req.body?.stock);
    const reason = String(req.body?.reason || 'Manual stock adjustment');
    if (Number.isNaN(stock) || stock < 0) return res.status(400).json({ error: 'Invalid stock count.' });
    const product = await store.adjustProductStock(req.params.id, stock, reason, req.sessionUser!.email);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    res.json({ product });
  });

  router.delete('/admin/products/:id', requireAdmin, requirePermission('products'), async (req: AuthenticatedRequest, res) => {
    await store.deleteProduct(req.params.id);
    await store.logActivity({
      actorId: req.sessionUser!.userId,
      actorEmail: req.sessionUser!.email,
      actorRole: req.sessionUser!.role,
      action: 'DELETE_PRODUCT',
      entity: 'Product',
      entityId: req.params.id,
    });
    res.json({ ok: true });
  });

  router.post('/admin/categories', requireAdmin, requirePermission('products'), async (req: AuthenticatedRequest, res) => {
    const category = await store.upsertCategory(req.body);
    res.status(201).json({ category });
  });

  router.delete('/admin/categories/:id', requireAdmin, requirePermission('products'), async (req, res) => {
    await store.deleteCategory(req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/brands', requireAdmin, requirePermission('products'), async (req, res) => {
    const brand = await store.upsertBrand(req.body);
    res.status(201).json({ brand });
  });

  router.delete('/admin/brands/:id', requireAdmin, requirePermission('products'), async (req, res) => {
    await store.deleteBrand(req.params.id);
    res.json({ ok: true });
  });

  router.patch('/admin/orders/:id/status', requireAdmin, requirePermission('orders'), async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      status: z.enum(ORDER_STATUSES as unknown as [string, ...string[]]).optional(),
      trackingNumber: z.string().max(80).optional(),
      courierName: z.string().max(80).optional(),
      adminNotes: z.string().max(500).optional(),
      paymentStatus: z.enum(['Pending', 'Paid', 'Failed', 'Refunded']).optional(),
      note: z.string().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid order update payload.' });
    const order = await store.updateOrderStatus(req.params.id, parsed.data as any, req.sessionUser!.email);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    await store.logActivity({
      actorId: req.sessionUser!.userId,
      actorEmail: req.sessionUser!.email,
      actorRole: req.sessionUser!.role,
      action: 'UPDATE_ORDER',
      entity: 'Order',
      entityId: order.orderNumber,
      details: `Status: ${order.status}`,
    });
    res.json({ order });
  });

  router.post('/admin/coupons', requireAdmin, requirePermission('marketing'), async (req, res) => {
    const coupon = await store.upsertCoupon(req.body);
    res.status(201).json({ coupon });
  });

  router.delete('/admin/coupons/:codeOrId', requireAdmin, requirePermission('marketing'), async (req, res) => {
    await store.deleteCoupon(req.params.codeOrId);
    res.json({ ok: true });
  });

  router.patch('/admin/reviews/:id', requireAdmin, requirePermission('products'), async (req, res) => {
    const review = await store.toggleReviewApproval(req.params.id, Boolean(req.body?.isApproved));
    res.json({ review });
  });

  router.delete('/admin/reviews/:id', requireAdmin, requirePermission('products'), async (req, res) => {
    await store.deleteReview(req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/banners', requireAdmin, requirePermission('cms'), async (req, res) => {
    const banner = await store.upsertBanner(req.body);
    res.status(201).json({ banner });
  });

  router.delete('/admin/banners/:id', requireAdmin, requirePermission('cms'), async (req, res) => {
    await store.deleteBanner(req.params.id);
    res.json({ ok: true });
  });

  router.put('/admin/homepage-sections', requireAdmin, requirePermission('cms'), async (req, res) => {
    const sections = await store.saveHomepageSections(Array.isArray(req.body?.sections) ? req.body.sections : []);
    res.json({ homepageSections: sections });
  });

  router.put('/admin/settings', requireAdmin, requirePermission('settings'), async (req: AuthenticatedRequest, res) => {
    const siteSettings = await store.updateSiteSettings(req.body);
    await store.logActivity({
      actorId: req.sessionUser!.userId,
      actorEmail: req.sessionUser!.email,
      actorRole: req.sessionUser!.role,
      action: 'UPDATE_SETTINGS',
      entity: 'SiteSettings',
    });
    res.json({ siteSettings });
  });

  router.put('/admin/pages/:slug', requireAdmin, requirePermission('cms'), async (req, res) => {
    const page = await store.upsertStaticPage({
      slug: req.params.slug,
      title: req.body?.title || req.params.slug,
      content: req.body?.content || '',
      metaTitle: req.body?.metaTitle || '',
      metaDescription: req.body?.metaDescription || '',
    });
    res.json({ page });
  });

  router.post('/admin/blogs', requireAdmin, requirePermission('blogs'), async (req, res) => {
    const blog = await store.upsertBlog(req.body);
    res.status(201).json({ blog });
  });

  router.delete('/admin/blogs/:id', requireAdmin, requirePermission('blogs'), async (req, res) => {
    await store.deleteBlog(req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/users', requireAdmin, requirePermission('staff'), async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2),
      email: z.string().trim().email(),
      password: z.string().min(6),
      role: z.enum(['Staff', 'Admin', 'Super Admin', 'Customer']),
      permissions: z.array(z.string()).optional().default([]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user data.' });
    if (parsed.data.role === 'Super Admin' && req.sessionUser!.role !== 'Super Admin') {
      return res.status(403).json({ error: 'Only Super Admin can assign the Super Admin role.' });
    }
    const exists = await store.findUserByEmail(parsed.data.email);
    if (exists) return res.status(409).json({ error: 'Email already exists.' });
    const created = await store.createUser(parsed.data);
    res.status(201).json({ user: sanitizeUser(created) });
  });

  router.patch('/admin/users/:id', requireAdmin, requirePermission('staff'), async (req: AuthenticatedRequest, res) => {
    const safeSchema = z.object({
      fullName: z.string().trim().min(2).max(100).optional(),
      role: z.enum(['Customer', 'Staff', 'Admin', 'Super Admin']).optional(),
      permissions: z.array(z.string()).optional(),
      isActive: z.boolean().optional(),
      newPassword: z.string().min(6).max(128).optional(),
    });
    const parsed = safeSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid user update payload.' });
    if (parsed.data.role === 'Super Admin' && req.sessionUser!.role !== 'Super Admin') {
      return res.status(403).json({ error: 'Only Super Admin can promote to Super Admin.' });
    }
    const updated = await store.updateUser(req.params.id, parsed.data);
    res.json({ user: sanitizeUser(updated) });
  });

  router.delete('/admin/users/:id', requireAdmin, requirePermission('staff'), async (req: AuthenticatedRequest, res) => {
    const target = await store.findUserById(req.params.id);
    if (target?.role === 'Super Admin' && req.sessionUser!.role !== 'Super Admin') {
      return res.status(403).json({ error: 'Only Super Admin can remove a Super Admin account.' });
    }
    await store.deleteUser(req.params.id);
    res.json({ ok: true });
  });

  // ---------------- CLOUDFLARE R2 MEDIA UPLOAD ----------------
  router.post('/admin/media/upload', requireAdmin, upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      const file = (req as any).file;
      if (!file) return res.status(400).json({ error: 'No image file provided.' });
      const folder = String(req.body?.folder || 'products');
      const altText = String(req.body?.altText || '');
      const uploaded = await uploadBufferToR2({
        buffer: file.buffer,
        originalName: file.originalname,
        mimeType: file.mimetype,
        folder,
      });
      const asset = await store.addMediaAsset({
        name: file.originalname,
        key: uploaded.key,
        url: uploaded.url,
        size: file.size,
        mimeType: file.mimetype,
        folder,
        altText,
      });
      res.status(201).json({ asset, storageProvider: uploaded.storageProvider });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Upload failed.' });
    }
  });

  router.post('/admin/media/presign', requireAdmin, async (req, res) => {
    try {
      const { fileName, mimeType, sizeBytes, folder } = req.body || {};
      const presigned = await createR2PresignedUpload({
        fileName: String(fileName || 'upload.webp'),
        mimeType: String(mimeType || 'image/webp'),
        sizeBytes: Number(sizeBytes || 1000),
        folder: String(folder || 'products'),
      });
      if (!presigned) {
        return res.json({ supported: false, message: 'R2 credentials not set; use /api/admin/media/upload fallback.' });
      }
      res.json({ supported: true, ...presigned });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Could not generate presigned URL.' });
    }
  });

  router.get('/media/object/*', async (req, res) => {
    try {
      const rawKey = decodeURIComponent((req.params as Record<string, string>)[0] || '');
      if (!rawKey || rawKey.includes('..')) {
        return res.status(400).json({ error: 'Invalid object key.' });
      }
      const obj = await getObjectFromR2(rawKey);
      if (!obj) {
        return res.status(404).json({ error: 'Media asset not found.' });
      }
      res.setHeader('Content-Type', obj.contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(obj.body);
    } catch {
      res.status(404).json({ error: 'Media asset not found.' });
    }
  });

  router.delete('/admin/media/:id', requireAdmin, async (req, res) => {
    const deleted = await store.deleteMediaAsset(req.params.id);
    if (deleted?.key) {
      await deleteObjectFromR2(deleted.key).catch(() => undefined);
    }
    res.json({ ok: true });
  });

  router.post('/admin/migrate-import', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const summary = await store.importData(req.body || {}, req.sessionUser!.email);
    res.json({ ok: true, imported: summary });
  });

  return router;
}

export async function renderSitemapXml(baseUrl: string): Promise<string> {
  const [products, categories, blogs] = await Promise.all([
    store.listProducts({ includeDrafts: false }),
    store.listCategories(false),
    store.listBlogs(true),
  ]);
  const cleanBase = baseUrl.replace(/\/$/, '');
  const urls = [
    `${cleanBase}/`,
    `${cleanBase}/products`,
    `${cleanBase}/about`,
    `${cleanBase}/contact`,
    `${cleanBase}/blog`,
    `${cleanBase}/track-order`,
    ...categories.map((c: any) => `${cleanBase}/category/${c.slug}`),
    ...products.map((p: any) => `${cleanBase}/products/${p.slug || p.id}`),
    ...blogs.map((b: any) => `${cleanBase}/blog/${b.slug}`),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>`;
}
