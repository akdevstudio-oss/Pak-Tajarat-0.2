import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { getDbStatus } from './db';
import {
  AuthenticatedRequest,
  clearSessionCookie,
  createSessionToken,
  rateLimitAuth,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from './auth';
import { ORDER_STATUSES, store } from './store';
import { createR2PresignedUpload, deleteObjectFromR2, getObjectFromR2, getR2Status, uploadBufferToR2 } from './r2';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function sanitizeUser(user: any) {
  if (!user) return null;
  const { passwordHash: _p, sessionVersion: _sessionVersion, ...safe } = user;
  return safe;
}

const STAFF_PERMISSION_KEYS = [
  'products', 'orders', 'inventory', 'customers', 'marketing', 'cms', 'reports', 'settings', 'blogs',
] as const;

export function createApiRouter() {
  const router = express.Router();

  const requireLiveAdmin = async (req: AuthenticatedRequest, res: any, next: any) => {
    try {
      if (!req.sessionUser) return res.status(401).json({ error: 'Admin authentication required.' });
      const user = await store.findUserById(req.sessionUser.userId);
      if (!user || user.isActive === false) {
        clearSessionCookie(res);
        return res.status(401).json({ error: 'This admin account is inactive or no longer exists. Please sign in again.' });
      }
      if (!['Staff', 'Admin', 'Super Admin'].includes(user.role)) {
        return res.status(403).json({ error: 'Administrative access is not enabled for this account.' });
      }
      if ((user.sessionVersion || 0) !== (req.sessionUser.sessionVersion || 0)) {
        clearSessionCookie(res);
        return res.status(401).json({ error: 'Your session expired after a security update. Please sign in again.' });
      }
      req.sessionUser = { ...req.sessionUser, email: user.email, fullName: user.fullName, role: user.role, permissions: user.permissions || [],
        sessionVersion: user.sessionVersion || 0 };
      next();
    } catch (err) { next(err); }
  };

  const requireLivePermission = (permission: string) => async (req: AuthenticatedRequest, res: any, next: any) => {
    try {
      if (!req.sessionUser) return res.status(401).json({ error: 'Admin authentication required.' });
      const user = await store.findUserById(req.sessionUser.userId);
      if (!user || user.isActive === false) {
        clearSessionCookie(res);
        return res.status(401).json({ error: 'This admin account is inactive or no longer exists. Please sign in again.' });
      }
      if ((user.sessionVersion || 0) !== (req.sessionUser.sessionVersion || 0)) {
        clearSessionCookie(res);
        return res.status(401).json({ error: 'Your session expired after a security update. Please sign in again.' });
      }
      req.sessionUser = { ...req.sessionUser, email: user.email, fullName: user.fullName, role: user.role, permissions: user.permissions || [], sessionVersion: user.sessionVersion || 0 };
      if (!['Staff', 'Admin', 'Super Admin'].includes(user.role)) return res.status(403).json({ error: 'Administrative access is not enabled for this account.' });
      if (user.role === 'Admin' || user.role === 'Super Admin' || (user.permissions || []).includes(permission)) return next();
      return res.status(403).json({ error: `Permission '${permission}' is required.` });
    } catch (err) { next(err); }
  };

  // ---------------- HEALTH & STOREFRONT BOOTSTRAP ----------------
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'pak-tajarat-api',
      db: getDbStatus(),
      storage: getR2Status(),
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
        sessionVersion: user.sessionVersion || 0,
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
        sessionVersion: user.sessionVersion || 0,
      });
      setSessionCookie(res, token);
      res.json({ user: sanitizeUser(user), token });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Sign in failed.' });
    }
  });

  router.post('/auth/change-password', requireAuth, rateLimitAuth(8), async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(128),
      confirmPassword: z.string().min(8).max(128),
    }).refine((v) => v.newPassword === v.confirmPassword, { message: 'New passwords do not match.' });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password details.' });
    const user = await store.findUserById(req.sessionUser!.userId);
    if (!user || user.isActive === false) return res.status(401).json({ error: 'Account is unavailable. Please sign in again.' });
    if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) return res.status(400).json({ error: 'Current password is incorrect.' });
    const updatedUser = await store.updateUser(user.id, { newPassword: parsed.data.newPassword });
    if (!updatedUser) return res.status(500).json({ error: 'Could not save the new password.' });
    const token = createSessionToken({ userId: updatedUser.id, email: updatedUser.email, fullName: updatedUser.fullName, role: updatedUser.role, permissions: updatedUser.permissions || [], sessionVersion: updatedUser.sessionVersion || 0 });
    setSessionCookie(res, token);
    await store.logActivity({ actorId: user.id, actorEmail: user.email, actorRole: user.role, action: 'CHANGE_PASSWORD', entity: 'Auth', details: 'Account password changed by account owner.' });
    res.json({ ok: true, token });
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
    const db = getDbStatus();
    const hasAdmin = db.connected ? await store.hasAnyAdmin() : false;
    const adminEmail = (
      process.env.PAK_TAJARAT_ADMIN_EMAIL?.trim() ||
      process.env.ADMIN_EMAIL?.trim() ||
      'akdevstudiosolutions@gmail.com'
    ).toLowerCase();
    res.json({
      hasAdmin,
      dbConnected: db.connected,
      dbProvider: db.provider,
      dbMessage: db.message,
      adminEmail,
      sessionReady: Boolean(
        process.env.PAK_TAJARAT_SESSION_SECRET?.trim() ||
        process.env.JWT_SECRET?.trim() ||
        process.env.MONGODB_URI?.trim() ||
        process.env.MONGODB_URL?.trim()
      ),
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
      if (process.env.NODE_ENV === 'production' && !getDbStatus().connected) {
        return res.status(503).json({ error: 'Admin setup is temporarily unavailable because the production database is not connected.' });
      }
      const hasAdmin = await store.hasAnyAdmin();
      if (hasAdmin) {
        return res.status(403).json({ error: 'Super Admin already configured. Please sign in.' });
      }
      const parsed = claimAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin details.' });
      }
      const allowedAdminEmail = (
        process.env.PAK_TAJARAT_ADMIN_EMAIL?.trim() ||
        process.env.ADMIN_EMAIL?.trim() ||
        'akdevstudiosolutions@gmail.com'
      ).toLowerCase();
      if (parsed.data.email.toLowerCase() !== allowedAdminEmail) {
        return res.status(403).json({ error: 'Use the configured owner email to create the first Super Admin account.' });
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
        sessionVersion: adminUser.sessionVersion || 0,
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
      if (process.env.NODE_ENV === 'production' && !getDbStatus().connected) {
        return res.status(503).json({ error: 'Admin login is temporarily unavailable because the production database is not connected.' });
      }
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Valid admin email and password are required.' });
      }
      const user = await store.findUserByEmail(parsed.data.email);
      if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
        return res.status(401).json({ error: 'Invalid admin credentials.' });
      }
      if (!['Staff', 'Admin', 'Super Admin'].includes(user.role)) {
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
        sessionVersion: user.sessionVersion || 0,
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

  router.post('/orders', async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid checkout information.' });
      }
      const order = await store.createOrder({
        userId: req.sessionUser?.userId || 'guest',
        customerEmail: req.sessionUser?.email || parsed.data.shippingAddress.email || '',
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
    await store.updateUser(user.id, { newPassword: parsed.data.newPassword });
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
  router.get('/admin/overview', requireLiveAdmin, async (req: AuthenticatedRequest, res) => {
    try {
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
        store.listProducts({ includeDrafts: true, includeCostPrice: true }),
        store.listCategories(true),
        store.listBrands(),
        store.listOrders(),
        store.listUsers(),
        store.listCoupons(false),
        store.listReviews({ onlyApproved: false }),
        store.listBanners(false),
        store.listHomepageSections(),
        store.getSiteSettings(),
        store.listStaticPages(),
        store.listBlogs(false),
        store.listMediaAssets(),
        store.listInventoryLogs(),
        store.listActivityLogs(),
      ]);

      const actor = req as AuthenticatedRequest;
      const isFullAdmin = actor.sessionUser?.role === 'Admin' || actor.sessionUser?.role === 'Super Admin';
      const can = (key: string) => isFullAdmin || Boolean(actor.sessionUser?.permissions?.includes(key));
      res.json({
        products: can('products') || can('inventory') || can('reports') ? (isFullAdmin ? products : products.map((product: any) => { const { costPrice: _costPrice, ...safeProduct } = product; return safeProduct; })) : [],
        categories: can('products') ? categories : [],
        brands: can('products') ? brands : [],
        orders: can('orders') || can('reports') ? orders : [],
        users: isFullAdmin ? users : can('customers') ? users.filter((user: any) => user.role === 'Customer') : [],
        coupons: can('marketing') ? coupons : [],
        reviews: can('products') ? reviews : [],
        banners: can('cms') ? banners : [],
        homepageSections: can('cms') ? homepageSections : [],
        siteSettings: can('settings') ? siteSettings : {},
        staticPages: can('cms') ? staticPages : [],
        blogs: can('blogs') ? blogs : [],
        mediaAssets: can('products') || can('cms') || can('blogs') ? mediaAssets : [],
        inventoryLogs: can('inventory') ? inventoryLogs : [],
        activityLogs: isFullAdmin ? activityLogs : [],
        systemStatus: can('settings') ? { db: getDbStatus(), storage: getR2Status() } : {},
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load admin overview.' });
    }
  });

  router.post('/admin/products', requireLiveAdmin, requireLivePermission('products'), async (req: AuthenticatedRequest, res) => {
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
      const responseProduct = req.sessionUser!.role === 'Staff'
        ? (({ costPrice: _costPrice, ...safeProduct }: any) => safeProduct)(product)
        : product;
      res.status(201).json({ product: responseProduct });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to save product.' });
    }
  });

  router.patch('/admin/products/:id/stock', requireLiveAdmin, requireLivePermission('inventory'), async (req: AuthenticatedRequest, res) => {
    const stock = Number(req.body?.stock);
    const reason = String(req.body?.reason || 'Manual stock adjustment');
    if (Number.isNaN(stock) || stock < 0) return res.status(400).json({ error: 'Invalid stock count.' });
    const product = await store.adjustProductStock(req.params.id, stock, reason, req.sessionUser!.email);
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    const responseProduct = req.sessionUser!.role === 'Staff'
      ? (({ costPrice: _costPrice, ...safeProduct }: any) => safeProduct)(product)
      : product;
    res.json({ product: responseProduct });
  });

  router.delete('/admin/products/:id', requireLiveAdmin, requireLivePermission('products'), async (req: AuthenticatedRequest, res) => {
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

  router.post('/admin/categories', requireLiveAdmin, requireLivePermission('products'), async (req: AuthenticatedRequest, res) => {
    const category = await store.upsertCategory(req.body);
    res.status(201).json({ category });
  });

  router.delete('/admin/categories/:id', requireLiveAdmin, requireLivePermission('products'), async (req, res) => {
    await store.deleteCategory(req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/brands', requireLiveAdmin, requireLivePermission('products'), async (req, res) => {
    const brand = await store.upsertBrand(req.body);
    res.status(201).json({ brand });
  });

  router.delete('/admin/brands/:id', requireLiveAdmin, requireLivePermission('products'), async (req, res) => {
    await store.deleteBrand(req.params.id);
    res.json({ ok: true });
  });

  router.patch('/admin/orders/:id/status', requireLiveAdmin, requireLivePermission('orders'), async (req: AuthenticatedRequest, res) => {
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

  router.post('/admin/coupons', requireLiveAdmin, requireLivePermission('marketing'), async (req, res) => {
    const coupon = await store.upsertCoupon(req.body);
    res.status(201).json({ coupon });
  });

  router.delete('/admin/coupons/:codeOrId', requireLiveAdmin, requireLivePermission('marketing'), async (req, res) => {
    await store.deleteCoupon(req.params.codeOrId);
    res.json({ ok: true });
  });

  router.patch('/admin/reviews/:id', requireLiveAdmin, requireLivePermission('products'), async (req, res) => {
    const review = await store.toggleReviewApproval(req.params.id, Boolean(req.body?.isApproved));
    res.json({ review });
  });

  router.delete('/admin/reviews/:id', requireLiveAdmin, requireLivePermission('products'), async (req, res) => {
    await store.deleteReview(req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/banners', requireLiveAdmin, requireLivePermission('cms'), async (req, res) => {
    const banner = await store.upsertBanner(req.body);
    res.status(201).json({ banner });
  });

  router.delete('/admin/banners/:id', requireLiveAdmin, requireLivePermission('cms'), async (req, res) => {
    await store.deleteBanner(req.params.id);
    res.json({ ok: true });
  });

  router.put('/admin/homepage-sections', requireLiveAdmin, requireLivePermission('cms'), async (req, res) => {
    const sections = await store.saveHomepageSections(Array.isArray(req.body?.sections) ? req.body.sections : []);
    res.json({ homepageSections: sections });
  });

  router.put('/admin/settings', requireLiveAdmin, requireLivePermission('settings'), async (req: AuthenticatedRequest, res) => {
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

  router.put('/admin/pages/:slug', requireLiveAdmin, requireLivePermission('cms'), async (req, res) => {
    const page = await store.upsertStaticPage({
      slug: req.params.slug,
      title: req.body?.title || req.params.slug,
      content: req.body?.content || '',
      metaTitle: req.body?.metaTitle || '',
      metaDescription: req.body?.metaDescription || '',
    });
    res.json({ page });
  });

  router.post('/admin/blogs', requireLiveAdmin, requireLivePermission('blogs'), async (req, res) => {
    const blog = await store.upsertBlog(req.body);
    res.status(201).json({ blog });
  });

  router.delete('/admin/blogs/:id', requireLiveAdmin, requireLivePermission('blogs'), async (req, res) => {
    await store.deleteBlog(req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/users', requireLiveAdmin, requireLivePermission('staff'), async (req: AuthenticatedRequest, res) => {
    if (!['Admin', 'Super Admin'].includes(req.sessionUser!.role)) return res.status(403).json({ error: 'Only an administrator can create employee accounts.' });
    const schema = z.object({
      fullName: z.string().trim().min(2).max(100),
      email: z.string().trim().email().max(150),
      password: z.string().min(8).max(128),
      permissions: z.array(z.enum(STAFF_PERMISSION_KEYS)).max(STAFF_PERMISSION_KEYS.length).default([]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid employee details.' });
    const exists = await store.findUserByEmail(parsed.data.email);
    if (exists) return res.status(409).json({ error: 'An account with this email already exists.' });
    const created = await store.createUser({ ...parsed.data, role: 'Staff' });
    await store.logActivity({ actorId: req.sessionUser!.userId, actorEmail: req.sessionUser!.email, actorRole: req.sessionUser!.role, action: 'CREATE_EMPLOYEE', entity: 'User', entityId: created.id, details: `Created employee ${created.email}` });
    res.status(201).json({ user: sanitizeUser(created) });
  });

  router.patch('/admin/users/:id', requireLiveAdmin, requireLivePermission('staff'), async (req: AuthenticatedRequest, res) => {
    if (!['Admin', 'Super Admin'].includes(req.sessionUser!.role)) return res.status(403).json({ error: 'Only an administrator can manage employee accounts.' });
    const target = await store.findUserById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Employee not found.' });
    if (target.role === 'Super Admin' || (target.role === 'Admin' && req.sessionUser!.role !== 'Super Admin')) return res.status(403).json({ error: 'You cannot modify this administrator account.' });
    if (target.id === req.sessionUser!.userId && req.body?.isActive === false) return res.status(400).json({ error: 'You cannot deactivate your own account.' });
    const schema = z.object({
      fullName: z.string().trim().min(2).max(100).optional(),
      permissions: z.array(z.enum(STAFF_PERMISSION_KEYS)).max(STAFF_PERMISSION_KEYS.length).optional(),
      isActive: z.boolean().optional(),
      newPassword: z.string().min(8).max(128).optional(),
    }).strict();
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid employee update.' });
    if (target.role !== 'Staff' && parsed.data.permissions) return res.status(403).json({ error: 'Only Staff accounts can receive scoped permissions.' });
    const updated = await store.updateUser(target.id, parsed.data);
    await store.logActivity({ actorId: req.sessionUser!.userId, actorEmail: req.sessionUser!.email, actorRole: req.sessionUser!.role, action: 'UPDATE_EMPLOYEE', entity: 'User', entityId: target.id, details: `Updated employee ${target.email}` });
    res.json({ user: sanitizeUser(updated) });
  });

  router.delete('/admin/users/:id', requireLiveAdmin, requireLivePermission('staff'), async (req: AuthenticatedRequest, res) => {
    if (!['Admin', 'Super Admin'].includes(req.sessionUser!.role)) return res.status(403).json({ error: 'Only an administrator can remove employee accounts.' });
    const target = await store.findUserById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Employee not found.' });
    if (target.role !== 'Staff') return res.status(403).json({ error: 'Only Staff accounts can be removed here.' });
    await store.deleteUser(target.id);
    res.json({ ok: true });
  });

  // ---------------- CLOUDFLARE R2 MEDIA UPLOAD ----------------
  router.post('/admin/media/upload', requireLiveAdmin, upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      const file = (req as any).file;
      if (!file) return res.status(400).json({ error: 'No image file provided.' });
      const folder = String(req.body?.folder || 'products');
      const requiredPermission = folder === 'branding' ? 'settings' : folder === 'blogs' ? 'blogs' : ['banners', 'cms'].includes(folder) ? 'cms' : 'products';
      if (req.sessionUser?.role === 'Staff' && !(req.sessionUser.permissions || []).includes(requiredPermission)) {
        return res.status(403).json({ error: `Permission '${requiredPermission}' is required to upload into this folder.` });
      }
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

  router.post('/admin/media/presign', requireLiveAdmin, async (req, res) => {
    try {
      const { fileName, mimeType, sizeBytes, folder } = req.body || {};
      const uploadFolder = String(folder || 'products');
      const requiredPermission = uploadFolder === 'branding' ? 'settings' : uploadFolder === 'blogs' ? 'blogs' : ['banners', 'cms'].includes(uploadFolder) ? 'cms' : 'products';
      if (req.sessionUser?.role === 'Staff' && !(req.sessionUser.permissions || []).includes(requiredPermission)) {
        return res.status(403).json({ error: `Permission '${requiredPermission}' is required to upload into this folder.` });
      }
      const presigned = await createR2PresignedUpload({
        fileName: String(fileName || 'upload.webp'),
        mimeType: String(mimeType || 'image/webp'),
        sizeBytes: Number(sizeBytes || 1000),
        folder: uploadFolder,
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

  router.delete('/admin/media/:id', requireLiveAdmin, async (req: AuthenticatedRequest, res) => {
    const assets = await store.listMediaAssets();
    const target = assets.find((asset: any) => asset.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Media asset not found.' });
    const requiredPermission = target.folder === 'blogs' ? 'blogs' : ['banners', 'cms'].includes(target.folder) ? 'cms' : 'products';
    if (req.sessionUser!.role === 'Staff' && !(req.sessionUser!.permissions || []).includes(requiredPermission)) {
      return res.status(403).json({ error: 'You do not have permission to delete this media asset.' });
    }
    const deleted = await store.deleteMediaAsset(req.params.id);
    if (deleted?.key) await deleteObjectFromR2(deleted.key).catch(() => undefined);
    res.json({ ok: true });
  });

  router.post('/admin/migrate-import', requireLiveAdmin, async (req: AuthenticatedRequest, res) => {
    if (!['Admin', 'Super Admin'].includes(req.sessionUser!.role)) {
      return res.status(403).json({ error: 'Only an administrator can import legacy data.' });
    }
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
