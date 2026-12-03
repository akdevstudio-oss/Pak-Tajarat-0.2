import crypto from 'crypto';
import { isMongoConnected } from './db';
import { hashPassword } from './auth';
import {
  ActivityLogModel,
  BannerModel,
  BlogModel,
  BrandModel,
  CartModel,
  CategoryModel,
  CouponModel,
  HomepageSectionModel,
  InventoryLogModel,
  MediaAssetModel,
  NewsletterModel,
  OrderModel,
  ProductModel,
  ReviewModel,
  SiteSettingsModel,
  StaticPageModel,
  UserModel,
} from './models';
import {
  SEED_BANNERS,
  SEED_BLOGS,
  SEED_BRANDS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_HOMEPAGE_SECTIONS,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_SAMPLE_ORDERS,
  SEED_SITE_SETTINGS,
  SEED_STATIC_PAGES,
} from './seedData';

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Return Requested',
  'Returned',
  'Refunded',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function docToObj<T = any>(doc: any): T {
  if (!doc) return doc;
  const plain = typeof doc.toObject === 'function' ? doc.toObject({ virtuals: true }) : { ...doc };
  if (plain._id && !plain.id) {
    plain.id = String(plain._id);
  }
  delete plain._id;
  delete plain.__v;
  return plain as T;
}

function computeStockStatus(stock: number): 'in_stock' | 'low_stock' | 'out_of_stock' {
  if (stock <= 0) return 'out_of_stock';
  if (stock <= 10) return 'low_stock';
  return 'in_stock';
}

// In-memory store used when MONGODB_URI is not configured
const memory = {
  users: [] as any[],
  categories: structuredClone(SEED_CATEGORIES) as any[],
  brands: structuredClone(SEED_BRANDS) as any[],
  products: structuredClone(SEED_PRODUCTS) as any[],
  orders: structuredClone(SEED_SAMPLE_ORDERS) as any[],
  carts: new Map<string, { sessionKey: string; userId?: string; items: any[]; couponCode?: string }>(),
  reviews: structuredClone(SEED_REVIEWS) as any[],
  coupons: structuredClone(SEED_COUPONS) as any[],
  inventoryLogs: [] as any[],
  banners: structuredClone(SEED_BANNERS) as any[],
  homepageSections: structuredClone(SEED_HOMEPAGE_SECTIONS) as any[],
  siteSettings: structuredClone(SEED_SITE_SETTINGS) as any,
  staticPages: structuredClone(SEED_STATIC_PAGES) as any[],
  activityLogs: [] as any[],
  mediaAssets: [
    { id: 'med-1', name: 'hero-electronics.jpg', key: 'products/hero-electronics.jpg', url: '/assets/products/hero-electronics.jpg', size: 618496, mimeType: 'image/jpeg', folder: 'products', altText: 'Pak-Tajarat Electronics Showcase', uploadedAt: '2026-12-01' },
    { id: 'med-2', name: 'smartwatch-s4.jpg', key: 'products/smartwatch-s4.jpg', url: '/assets/products/smartwatch-s4.jpg', size: 643072, mimeType: 'image/jpeg', folder: 'products', altText: 'Aura S4 AMOLED Smartwatch', uploadedAt: '2026-12-01' },
    { id: 'med-3', name: 'fashion-shawl.jpg', key: 'products/fashion-shawl.jpg', url: '/assets/products/fashion-shawl.jpg', size: 880640, mimeType: 'image/jpeg', folder: 'products', altText: 'Noor Loom Embroidered Lawn Suit', uploadedAt: '2026-12-01' },
    { id: 'med-4', name: 'kitchen-ceramic.jpg', key: 'products/kitchen-ceramic.jpg', url: '/assets/products/kitchen-ceramic.jpg', size: 726016, mimeType: 'image/jpeg', folder: 'products', altText: 'Hearth & Clay Ceramic Dinner Set', uploadedAt: '2026-12-01' },
    { id: 'med-5', name: 'beauty-serum.jpg', key: 'products/beauty-serum.jpg', url: '/assets/products/beauty-serum.jpg', size: 607232, mimeType: 'image/jpeg', folder: 'products', altText: 'Zayra Vitamin C Radiance Serum', uploadedAt: '2026-12-01' },
    { id: 'med-6', name: 'sports-backpack.jpg', key: 'products/sports-backpack.jpg', url: '/assets/products/sports-backpack.jpg', size: 574464, mimeType: 'image/jpeg', folder: 'products', altText: 'StrideX Urban Laptop Backpack', uploadedAt: '2026-12-01' },
  ] as any[],
  newsletter: [] as string[],
  blogs: structuredClone(SEED_BLOGS) as any[],
};

export async function initializeStore(): Promise<void> {
  // Optional admin auto-seed from environment (supports Vercel PAK_TAJARAT_ADMIN_* & ADMIN_*)
  const adminPass =
    process.env.PAK_TAJARAT_ADMIN_PASSWORD?.trim() ||
    process.env.ADMIN_PASSCODE?.trim();
  const adminEmail = (
    process.env.PAK_TAJARAT_ADMIN_EMAIL?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    'akdevstudiosolutions@gmail.com'
  ).toLowerCase();

  if (!isMongoConnected()) {
    if (adminPass && !memory.users.some((u) => u.role === 'Super Admin' || u.role === 'Admin')) {
      memory.users.push({
        id: 'usr-super-admin',
        fullName: 'Pak-Tajarat Super Admin',
        email: adminEmail,
        phone: '0326-1604808',
        passwordHash: hashPassword(adminPass),
        role: 'Super Admin',
        permissions: ['products', 'orders', 'inventory', 'customers', 'marketing', 'cms', 'reports', 'settings', 'staff', 'blogs'],
        addresses: [],
        wishlist: [],
        isActive: true,
        createdAt: new Date().toISOString(),
      });
    }
    return;
  }

  // MongoDB connected: seed initial storefront documents if collections are empty
  try {
    const [catCount, prodCount, settingsDoc, sectionCount, pageCount] = await Promise.all([
      CategoryModel.countDocuments(),
      ProductModel.countDocuments(),
      SiteSettingsModel.findOne({ key: 'global' }).lean(),
      HomepageSectionModel.countDocuments(),
      StaticPageModel.countDocuments(),
    ]);

    if (catCount === 0) {
      await CategoryModel.insertMany(SEED_CATEGORIES.map(({ id: _id, ...rest }) => rest));
    }
    if ((await BrandModel.countDocuments()) === 0) {
      await BrandModel.insertMany(SEED_BRANDS.map(({ id: _id, ...rest }) => rest));
    }
    if (prodCount === 0) {
      const createdProducts = await ProductModel.insertMany(
        SEED_PRODUCTS.map(({ id, ...rest }) => ({ ...rest, legacyId: id }))
      );
      const idMap = new Map<string, string>();
      createdProducts.forEach((doc, idx) => {
        const seedId = SEED_PRODUCTS[idx]?.id;
        if (seedId) idMap.set(seedId, String(doc._id));
      });
      if ((await ReviewModel.countDocuments()) === 0) {
        await ReviewModel.insertMany(
          SEED_REVIEWS.map(({ id: _id, productId, ...rest }) => ({
            ...rest,
            productId: idMap.get(productId) || productId,
          }))
        );
      }
    }
    if ((await CouponModel.countDocuments()) === 0) {
      await CouponModel.insertMany(SEED_COUPONS.map(({ id: _id, ...rest }) => rest));
    }
    if ((await BannerModel.countDocuments()) === 0) {
      await BannerModel.insertMany(SEED_BANNERS.map(({ id: _id, ...rest }) => rest));
    }
    if (sectionCount === 0) {
      await HomepageSectionModel.insertMany(SEED_HOMEPAGE_SECTIONS.map(({ id: _id, ...rest }) => rest));
    }
    if (!settingsDoc) {
      await SiteSettingsModel.create(SEED_SITE_SETTINGS);
    }
    if (pageCount === 0) {
      await StaticPageModel.insertMany(SEED_STATIC_PAGES);
    }
    if ((await BlogModel.countDocuments()) === 0) {
      await BlogModel.insertMany(SEED_BLOGS.map(({ id: _id, ...rest }) => rest));
    }
    if ((await OrderModel.countDocuments()) === 0) {
      await OrderModel.insertMany(SEED_SAMPLE_ORDERS.map(({ id: _id, ...rest }) => rest));
    }
    if (adminPass) {
      const resetRequested = process.env.PAK_TAJARAT_ADMIN_FORCE_RESET?.trim().toLowerCase() === 'true';
      const existingByEmail = await UserModel.findOne({ email: adminEmail });
      if (existingByEmail && (resetRequested || !(await UserModel.exists({ role: { $in: ['Super Admin', 'Admin'] } })))) {
        existingByEmail.fullName = existingByEmail.fullName || 'Pak-Tajarat Super Admin';
        existingByEmail.role = 'Super Admin';
        existingByEmail.permissions = ['products', 'orders', 'inventory', 'customers', 'marketing', 'cms', 'reports', 'settings', 'staff', 'blogs'];
        existingByEmail.passwordHash = hashPassword(adminPass);
        existingByEmail.isActive = true;
        await existingByEmail.save();
      } else if (!existingByEmail && (resetRequested || !(await UserModel.exists({ role: { $in: ['Super Admin', 'Admin'] } })))) {
        await UserModel.create({
          fullName: 'Pak-Tajarat Super Admin',
          email: adminEmail,
          phone: '0326-1604808',
          passwordHash: hashPassword(adminPass),
          role: 'Super Admin',
          permissions: ['products', 'orders', 'inventory', 'customers', 'marketing', 'cms', 'reports', 'settings', 'staff', 'blogs'],
          isActive: true,
        });
      }
    }
  } catch (err) {
    console.error('[Store] MongoDB seed warning:', err);
  }
}

export const store = {
  // ---------------- USERS & AUTH ----------------
  async hasAnyAdmin(): Promise<boolean> {
    if (isMongoConnected()) {
      const count = await UserModel.countDocuments({ role: { $in: ['Super Admin', 'Admin'] } });
      return count > 0;
    }
    return memory.users.some((u) => u.role === 'Super Admin' || u.role === 'Admin');
  },

  async findUserByEmail(email: string) {
    const clean = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ email: clean });
      return doc ? docToObj(doc) : null;
    }
    return memory.users.find((u) => u.email.toLowerCase() === clean) || null;
  },

  async findUserById(id: string) {
    if (isMongoConnected()) {
      const doc = await UserModel.findById(id).catch(() => null);
      return doc ? docToObj(doc) : null;
    }
    return memory.users.find((u) => u.id === id) || null;
  },

  async createUser(input: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    role?: 'Customer' | 'Staff' | 'Admin' | 'Super Admin';
    permissions?: string[];
  }) {
    const cleanEmail = input.email.trim().toLowerCase();
    const passwordHash = hashPassword(input.password);
    if (isMongoConnected()) {
      const doc = await UserModel.create({
        fullName: input.fullName.trim(),
        email: cleanEmail,
        phone: input.phone || '',
        passwordHash,
        role: input.role || 'Customer',
        permissions: input.permissions || [],
        addresses: [],
        wishlist: [],
        isActive: true,
      });
      return docToObj(doc);
    }
    const created = {
      id: `usr-${crypto.randomBytes(6).toString('hex')}`,
      fullName: input.fullName.trim(),
      email: cleanEmail,
      phone: input.phone || '',
      passwordHash,
      role: input.role || 'Customer',
      permissions: input.permissions || [],
      addresses: [],
      wishlist: [],
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    memory.users.push(created);
    return created;
  },

  async updateUser(id: string, patch: any) {
    const safePatch = { ...patch };
    delete safePatch.id;
    delete safePatch._id;
    if (safePatch.newPassword) {
      safePatch.passwordHash = hashPassword(safePatch.newPassword);
      delete safePatch.newPassword;
    }
    if (isMongoConnected()) {
      if (safePatch.passwordHash || typeof safePatch.isActive === 'boolean') {
        const current = await UserModel.findById(id).select('sessionVersion').lean();
        if (!current) return null;
        safePatch.sessionVersion = Number((current as any).sessionVersion || 0) + 1;
      }
      const doc = await UserModel.findByIdAndUpdate(id, { $set: safePatch }, { new: true });
      return doc ? docToObj(doc) : null;
    }
    const idx = memory.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    if (safePatch.passwordHash || typeof safePatch.isActive === 'boolean') safePatch.sessionVersion = Number(memory.users[idx].sessionVersion || 0) + 1;
    memory.users[idx] = { ...memory.users[idx], ...safePatch, updatedAt: new Date().toISOString() };
    return memory.users[idx];
  },

  async listUsers() {
    if (isMongoConnected()) {
      const docs = await UserModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((d) => {
        const obj = docToObj(d);
        delete obj.passwordHash;
        delete obj.sessionVersion;
        return obj;
      });
    }
    return memory.users.map(({ passwordHash: _p, sessionVersion: _sessionVersion, ...rest }) => rest);
  },

  async deleteUser(id: string) {
    if (isMongoConnected()) {
      await UserModel.findByIdAndDelete(id);
      return true;
    }
    memory.users = memory.users.filter((u) => u.id !== id);
    return true;
  },

  // ---------------- CATEGORIES & BRANDS ----------------
  async listCategories(includeHidden = false) {
    const filter = includeHidden ? {} : { isVisible: true };
    if (isMongoConnected()) {
      const docs = await CategoryModel.find(filter).sort({ order: 1, name: 1 }).lean();
      return docs.map(docToObj);
    }
    return memory.categories
      .filter((c) => includeHidden || c.isVisible !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  },

  async upsertCategory(input: any) {
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    const payload = { ...input, slug };
    if (isMongoConnected()) {
      if (input.id && /^[a-f0-9]{24}$/i.test(input.id)) {
        const doc = await CategoryModel.findByIdAndUpdate(input.id, { $set: payload }, { new: true });
        if (doc) return docToObj(doc);
      }
      const existing = await CategoryModel.findOne({ slug });
      if (existing) {
        const doc = await CategoryModel.findByIdAndUpdate(existing._id, { $set: payload }, { new: true });
        return docToObj(doc);
      }
      const doc = await CategoryModel.create(payload);
      return docToObj(doc);
    }
    const idx = memory.categories.findIndex((c) => c.id === input.id || c.slug === slug);
    if (idx !== -1) {
      memory.categories[idx] = { ...memory.categories[idx], ...payload };
      return memory.categories[idx];
    }
    const created = {
      ...payload,
      id: `cat-${crypto.randomBytes(4).toString('hex')}`,
      subcategories: payload.subcategories || [],
      isVisible: payload.isVisible ?? true,
      order: payload.order ?? memory.categories.length + 1,
    };
    memory.categories.push(created);
    return created;
  },

  async deleteCategory(id: string) {
    if (isMongoConnected()) {
      await CategoryModel.findByIdAndDelete(id);
      return true;
    }
    memory.categories = memory.categories.filter((c) => c.id !== id && c.slug !== id);
    return true;
  },

  async listBrands() {
    if (isMongoConnected()) {
      const docs = await BrandModel.find().sort({ name: 1 }).lean();
      return docs.map(docToObj);
    }
    return memory.brands;
  },

  async upsertBrand(input: any) {
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    const payload = { ...input, slug };
    if (isMongoConnected()) {
      if (input.id && /^[a-f0-9]{24}$/i.test(input.id)) {
        const doc = await BrandModel.findByIdAndUpdate(input.id, { $set: payload }, { new: true });
        if (doc) return docToObj(doc);
      }
      const doc = await BrandModel.create(payload);
      return docToObj(doc);
    }
    const idx = memory.brands.findIndex((b) => b.id === input.id || b.slug === slug);
    if (idx !== -1) {
      memory.brands[idx] = { ...memory.brands[idx], ...payload };
      return memory.brands[idx];
    }
    const created = { ...payload, id: `brand-${crypto.randomBytes(4).toString('hex')}`, isActive: payload.isActive ?? true };
    memory.brands.push(created);
    return created;
  },

  async deleteBrand(id: string) {
    if (isMongoConnected()) {
      await BrandModel.findByIdAndDelete(id);
      return true;
    }
    memory.brands = memory.brands.filter((b) => b.id !== id);
    return true;
  },

  // ---------------- PRODUCTS ----------------
  async listProducts(options: { includeDrafts?: boolean; includeCostPrice?: boolean } = {}) {
    let items: any[] = [];
    if (isMongoConnected()) {
      const filter = options.includeDrafts ? {} : { status: 'active' };
      const docs = await ProductModel.find(filter).sort({ createdAt: -1 }).lean();
      items = docs.map(docToObj);
    } else {
      items = memory.products.filter((p) => options.includeDrafts || p.status === 'active');
    }

    if (!options.includeCostPrice) {
      return items.map(({ costPrice: _cp, ...rest }) => rest);
    }
    return items;
  },

  async getProductByIdOrSlug(idOrSlug: string, includeCostPrice = false) {
    let prod: any = null;
    if (isMongoConnected()) {
      const isObjId = /^[a-f0-9]{24}$/i.test(idOrSlug);
      const doc = await ProductModel.findOne(
        isObjId ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug }, { legacyId: idOrSlug }] } : { $or: [{ slug: idOrSlug }, { legacyId: idOrSlug }] }
      ).lean();
      prod = doc ? docToObj(doc) : null;
    } else {
      prod = memory.products.find((p) => p.id === idOrSlug || p.slug === idOrSlug) || null;
    }
    if (!prod) return null;
    if (!includeCostPrice) {
      const { costPrice: _cp, ...safe } = prod;
      return safe;
    }
    return prod;
  },

  async upsertProduct(input: any, actorEmail = 'admin') {
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    const stock = Math.max(0, Number(input.stock ?? 0));
    const stockStatus = computeStockStatus(stock);
    const payload = {
      ...input,
      slug,
      stock,
      stockStatus,
      images: Array.isArray(input.images) && input.images.length > 0 ? input.images : [input.image],
    };

    if (isMongoConnected()) {
      const id = input.id;
      if (id && /^[a-f0-9]{24}$/i.test(id)) {
        const prev = await ProductModel.findById(id).lean();
        const doc = await ProductModel.findByIdAndUpdate(id, { $set: payload }, { new: true });
        if (prev && prev.stock !== stock) {
          await InventoryLogModel.create({
            productId: String(doc._id),
            productName: doc.name,
            sku: doc.sku,
            change: stock - prev.stock,
            previousStock: prev.stock,
            newStock: stock,
            reason: 'Admin product update',
            actorEmail,
          });
        }
        return docToObj(doc);
      }
      const doc = await ProductModel.create({
        ...payload,
        sku: payload.sku || `PT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      });
      await InventoryLogModel.create({
        productId: String(doc._id),
        productName: doc.name,
        sku: doc.sku,
        change: stock,
        previousStock: 0,
        newStock: stock,
        reason: 'Initial product creation',
        actorEmail,
      });
      return docToObj(doc);
    }

    const idx = memory.products.findIndex((p) => p.id === input.id || (input.id && p.slug === slug));
    if (idx !== -1) {
      const prevStock = memory.products[idx].stock;
      memory.products[idx] = { ...memory.products[idx], ...payload, updatedAt: new Date().toISOString() };
      if (prevStock !== stock) {
        memory.inventoryLogs.unshift({
          id: `inv-${crypto.randomBytes(4).toString('hex')}`,
          productId: memory.products[idx].id,
          productName: memory.products[idx].name,
          sku: memory.products[idx].sku,
          change: stock - prevStock,
          previousStock: prevStock,
          newStock: stock,
          reason: 'Admin product update',
          actorEmail,
          createdAt: new Date().toISOString(),
        });
      }
      return memory.products[idx];
    }

    const created = {
      ...payload,
      id: `prod-${crypto.randomBytes(4).toString('hex')}`,
      sku: payload.sku || `PT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      rating: payload.rating ?? 5.0,
      reviewsCount: payload.reviewsCount ?? 0,
      salesCount: payload.salesCount ?? 0,
      createdAt: new Date().toISOString(),
    };
    memory.products.unshift(created);
    memory.inventoryLogs.unshift({
      id: `inv-${crypto.randomBytes(4).toString('hex')}`,
      productId: created.id,
      productName: created.name,
      sku: created.sku,
      change: stock,
      previousStock: 0,
      newStock: stock,
      reason: 'Initial product creation',
      actorEmail,
      createdAt: new Date().toISOString(),
    });
    return created;
  },

  async adjustProductStock(productId: string, newStock: number, reason: string, actorEmail: string) {
    const cleanStock = Math.max(0, Math.floor(newStock));
    const stockStatus = computeStockStatus(cleanStock);
    if (isMongoConnected()) {
      const prev = await ProductModel.findById(productId).lean();
      if (!prev) return null;
      const doc = await ProductModel.findByIdAndUpdate(
        productId,
        { $set: { stock: cleanStock, stockStatus } },
        { new: true }
      );
      await InventoryLogModel.create({
        productId,
        productName: prev.name,
        sku: prev.sku,
        change: cleanStock - prev.stock,
        previousStock: prev.stock,
        newStock: cleanStock,
        reason,
        actorEmail,
      });
      return docToObj(doc);
    }
    const idx = memory.products.findIndex((p) => p.id === productId);
    if (idx === -1) return null;
    const prevStock = memory.products[idx].stock;
    memory.products[idx] = { ...memory.products[idx], stock: cleanStock, stockStatus };
    memory.inventoryLogs.unshift({
      id: `inv-${crypto.randomBytes(4).toString('hex')}`,
      productId,
      productName: memory.products[idx].name,
      sku: memory.products[idx].sku,
      change: cleanStock - prevStock,
      previousStock: prevStock,
      newStock: cleanStock,
      reason,
      actorEmail,
      createdAt: new Date().toISOString(),
    });
    return memory.products[idx];
  },

  async deleteProduct(id: string) {
    if (isMongoConnected()) {
      await ProductModel.findByIdAndDelete(id);
      return true;
    }
    memory.products = memory.products.filter((p) => p.id !== id);
    return true;
  },

  // ---------------- CART & COUPONS ----------------
  async getCart(sessionKey: string) {
    if (isMongoConnected()) {
      const doc = await CartModel.findOne({ sessionKey }).lean();
      return doc ? docToObj(doc) : { sessionKey, items: [], couponCode: '' };
    }
    return memory.carts.get(sessionKey) || { sessionKey, items: [], couponCode: '' };
  },

  async saveCart(sessionKey: string, items: any[], couponCode = '', userId?: string) {
    if (isMongoConnected()) {
      const doc = await CartModel.findOneAndUpdate(
        { sessionKey },
        { $set: { items, couponCode, ...(userId ? { userId } : {}) } },
        { upsert: true, new: true }
      );
      return docToObj(doc);
    }
    const payload = { sessionKey, userId, items, couponCode };
    memory.carts.set(sessionKey, payload);
    return payload;
  },

  async listCoupons(onlyActive = false) {
    if (isMongoConnected()) {
      const docs = await CouponModel.find(onlyActive ? { isActive: true } : {}).sort({ createdAt: -1 }).lean();
      return docs.map(docToObj);
    }
    return memory.coupons.filter((c) => !onlyActive || c.isActive);
  },

  async upsertCoupon(input: any) {
    const code = String(input.code).trim().toUpperCase();
    const payload = { ...input, code };
    if (isMongoConnected()) {
      const doc = await CouponModel.findOneAndUpdate({ code }, { $set: payload }, { upsert: true, new: true });
      return docToObj(doc);
    }
    const idx = memory.coupons.findIndex((c) => c.code === code || c.id === input.id);
    if (idx !== -1) {
      memory.coupons[idx] = { ...memory.coupons[idx], ...payload };
      return memory.coupons[idx];
    }
    const created = { ...payload, id: `coup-${crypto.randomBytes(4).toString('hex')}`, usageCount: 0, isActive: payload.isActive ?? true };
    memory.coupons.unshift(created);
    return created;
  },

  async deleteCoupon(codeOrId: string) {
    if (isMongoConnected()) {
      await CouponModel.findOneAndDelete({
        $or: [{ code: codeOrId.toUpperCase() }, ...(/^[a-f0-9]{24}$/i.test(codeOrId) ? [{ _id: codeOrId }] : [])],
      });
      return true;
    }
    memory.coupons = memory.coupons.filter((c) => c.code !== codeOrId.toUpperCase() && c.id !== codeOrId);
    return true;
  },

  async validateCoupon(code: string, subtotal: number) {
    const clean = code.trim().toUpperCase();
    const coupons = await this.listCoupons(true);
    const found = coupons.find((c: any) => c.code === clean);
    if (!found) {
      return { valid: false, message: 'Coupon code not found or inactive.' };
    }
    if (found.expiryDate && new Date(found.expiryDate) < new Date()) {
      return { valid: false, message: 'This coupon has expired.' };
    }
    if (found.minSpend && subtotal < found.minSpend) {
      return { valid: false, message: `Minimum order of Rs. ${found.minSpend.toLocaleString()} required for ${found.code}.` };
    }
    let discount =
      found.discountType === 'percentage'
        ? Math.round((subtotal * found.discountValue) / 100)
        : Math.round(found.discountValue);
    if (found.maxDiscount && found.maxDiscount > 0) {
      discount = Math.min(discount, found.maxDiscount);
    }
    discount = Math.min(discount, subtotal);
    return { valid: true, coupon: found, discount };
  },

  // ---------------- ORDERS (SERVER-AUTHORITATIVE) ----------------
  async createOrder(params: {
    userId: string;
    customerEmail?: string;
    items: Array<{ productId: string; quantity: number; variantId?: string }>;
    shippingAddress: {
      fullName: string;
      phone: string;
      email?: string;
      city: string;
      province: string;
      addressLine: string;
      zipCode?: string;
    };
    couponCode?: string;
    orderNotes?: string;
    paymentMethod?: string;
    idempotencyKey?: string;
  }) {
    // 1. Idempotency check to prevent duplicate orders
    if (params.idempotencyKey) {
      if (isMongoConnected()) {
        const dup = await OrderModel.findOne({ idempotencyKey: params.idempotencyKey }).lean();
        if (dup) return docToObj(dup);
      } else {
        const dup = memory.orders.find((o) => o.idempotencyKey === params.idempotencyKey);
        if (dup) return dup;
      }
    }

    const settings = await this.getSiteSettings();
    const orderItems: any[] = [];
    let subtotal = 0;

    // 2. Validate products, variants, prices & stock directly on server
    for (const reqItem of params.items) {
      const product = await this.getProductByIdOrSlug(reqItem.productId, false);
      if (!product || product.status !== 'active') {
        throw new Error(`Product unavailable: ${reqItem.productId}`);
      }
      const qty = Math.max(1, Math.floor(reqItem.quantity));

      let unitPrice = product.price;
      let variantLabel = '';
      let sku = product.sku;
      let availableStock = product.stock;

      if (reqItem.variantId && Array.isArray(product.variants)) {
        const matchedVariant = product.variants.find((v: any) => v.id === reqItem.variantId);
        if (matchedVariant) {
          unitPrice = matchedVariant.price ?? product.price;
          variantLabel = matchedVariant.name;
          sku = matchedVariant.sku || product.sku;
          availableStock = matchedVariant.stock ?? product.stock;
        }
      }

      if (availableStock < qty) {
        throw new Error(`Insufficient stock for ${product.name} (${availableStock} remaining).`);
      }

      subtotal += unitPrice * qty;
      orderItems.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        sku,
        image: product.image,
        category: product.category,
        unitPrice,
        quantity: qty,
        variantId: reqItem.variantId || '',
        variantLabel,
      });
    }

    // 3. Server-side coupon calculation
    let discount = 0;
    let appliedCode = '';
    if (params.couponCode?.trim()) {
      const couponCheck = await this.validateCoupon(params.couponCode, subtotal);
      if (!couponCheck.valid) {
        throw new Error(couponCheck.message || 'Invalid coupon code.');
      }
      discount = couponCheck.discount || 0;
      appliedCode = couponCheck.coupon.code;
    }

    // 4. Server-side shipping calculation
    const shippingFee = Number(settings.shippingFee ?? 199);
    const freeThreshold = Number(settings.freeShippingThreshold ?? 2999);
    const shipping = subtotal >= freeThreshold ? 0 : shippingFee;
    const total = Math.max(0, subtotal - discount + shipping);

    const orderNumber = `PT-${Math.floor(100000 + Math.random() * 900000)}`;
    const nowIso = new Date().toISOString();
    const dateStr = nowIso.slice(0, 10);

    const orderPayload = {
      orderNumber,
      idempotencyKey: params.idempotencyKey || undefined,
      userId: params.userId || 'guest',
      customerEmail: params.customerEmail || params.shippingAddress.email || '',
      items: orderItems,
      subtotal,
      shipping,
      discount,
      couponCode: appliedCode,
      total,
      status: 'Pending' as OrderStatus,
      paymentMethod: params.paymentMethod || 'Cash on Delivery',
      paymentStatus: 'Pending',
      shippingAddress: {
        fullName: params.shippingAddress.fullName,
        phone: params.shippingAddress.phone,
        email: params.shippingAddress.email || '',
        city: params.shippingAddress.city,
        province: params.shippingAddress.province,
        addressLine: params.shippingAddress.addressLine,
        zipCode: params.shippingAddress.zipCode || '',
      },
      orderNotes: params.orderNotes || '',
      trackingNumber: '',
      courierName: 'TCS / Leopards Express',
      adminNotes: '',
      statusHistory: [
        {
          status: 'Pending',
          note: 'Order placed via Cash on Delivery.',
          updatedBy: 'Customer',
          timestamp: nowIso,
        },
      ],
      date: dateStr,
    };

    // 5. Deduct stock and persist order
    for (const item of orderItems) {
      const currentProd = await this.getProductByIdOrSlug(item.productId, false);
      if (currentProd) {
        const nextStock = Math.max(0, currentProd.stock - item.quantity);
        await this.adjustProductStock(item.productId, nextStock, `Order ${orderNumber} placed`, 'checkout');
        if (isMongoConnected()) {
          await ProductModel.findByIdAndUpdate(item.productId, { $inc: { salesCount: item.quantity } });
        } else {
          const mp = memory.products.find((p) => p.id === item.productId);
          if (mp) mp.salesCount = (mp.salesCount || 0) + item.quantity;
        }
      }
    }

    if (appliedCode) {
      if (isMongoConnected()) {
        await CouponModel.findOneAndUpdate({ code: appliedCode }, { $inc: { usageCount: 1 } });
      } else {
        const mc = memory.coupons.find((c) => c.code === appliedCode);
        if (mc) mc.usageCount = (mc.usageCount || 0) + 1;
      }
    }

    if (isMongoConnected()) {
      const doc = await OrderModel.create(orderPayload);
      return docToObj(doc);
    }

    const created = { ...orderPayload, id: `ord-${crypto.randomBytes(5).toString('hex')}`, createdAt: nowIso };
    memory.orders.unshift(created);
    return created;
  },

  async listOrders(filter: { userId?: string } = {}) {
    if (isMongoConnected()) {
      const docs = await OrderModel.find(filter.userId ? { userId: filter.userId } : {})
        .sort({ createdAt: -1 })
        .lean();
      return docs.map(docToObj);
    }
    return memory.orders.filter((o) => !filter.userId || o.userId === filter.userId);
  },

  async getOrderByIdOrNumber(idOrNumber: string) {
    if (isMongoConnected()) {
      const isObjId = /^[a-f0-9]{24}$/i.test(idOrNumber);
      const doc = await OrderModel.findOne(
        isObjId
          ? { $or: [{ _id: idOrNumber }, { orderNumber: idOrNumber.toUpperCase() }] }
          : { orderNumber: idOrNumber.toUpperCase() }
      ).lean();
      return doc ? docToObj(doc) : null;
    }
    return (
      memory.orders.find(
        (o) => o.id === idOrNumber || o.orderNumber.toUpperCase() === idOrNumber.toUpperCase()
      ) || null
    );
  },

  async updateOrderStatus(
    id: string,
    patch: {
      status?: OrderStatus;
      trackingNumber?: string;
      courierName?: string;
      adminNotes?: string;
      paymentStatus?: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
      note?: string;
    },
    actorEmail = 'admin'
  ) {
    const existing = await this.getOrderByIdOrNumber(id);
    if (!existing) return null;

    const historyEntry = patch.status && patch.status !== existing.status
      ? {
          status: patch.status,
          note: patch.note || `Order status updated to ${patch.status}.`,
          updatedBy: actorEmail,
          timestamp: new Date().toISOString(),
        }
      : null;

    // If transitioning into Cancelled or Returned from active order, restore stock once
    const restockStatuses = new Set(['Cancelled', 'Returned']);
    if (
      patch.status &&
      restockStatuses.has(patch.status) &&
      !restockStatuses.has(existing.status)
    ) {
      for (const item of existing.items || []) {
        const prod = await this.getProductByIdOrSlug(item.productId, false);
        if (prod) {
          await this.adjustProductStock(
            item.productId,
            prod.stock + item.quantity,
            `Order ${existing.orderNumber} ${patch.status}`,
            actorEmail
          );
        }
      }
    }

    const updateSet: any = {};
    if (patch.status) updateSet.status = patch.status;
    if (patch.trackingNumber !== undefined) updateSet.trackingNumber = patch.trackingNumber;
    if (patch.courierName !== undefined) updateSet.courierName = patch.courierName;
    if (patch.adminNotes !== undefined) updateSet.adminNotes = patch.adminNotes;
    if (patch.paymentStatus) updateSet.paymentStatus = patch.paymentStatus;

    if (isMongoConnected()) {
      const updateOp: any = { $set: updateSet };
      if (historyEntry) updateOp.$push = { statusHistory: historyEntry };
      const doc = await OrderModel.findByIdAndUpdate(existing.id, updateOp, { new: true });
      return doc ? docToObj(doc) : null;
    }

    const idx = memory.orders.findIndex((o) => o.id === existing.id);
    if (idx === -1) return null;
    memory.orders[idx] = {
      ...memory.orders[idx],
      ...updateSet,
      statusHistory: historyEntry
        ? [...(memory.orders[idx].statusHistory || []), historyEntry]
        : memory.orders[idx].statusHistory,
    };
    return memory.orders[idx];
  },

  // ---------------- REVIEWS ----------------
  async listReviews(options: { productId?: string; onlyApproved?: boolean } = {}) {
    if (isMongoConnected()) {
      const filter: any = {};
      if (options.productId) filter.productId = options.productId;
      if (options.onlyApproved) filter.isApproved = true;
      const docs = await ReviewModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(docToObj);
    }
    return memory.reviews.filter(
      (r) =>
        (!options.productId || r.productId === options.productId) &&
        (!options.onlyApproved || r.isApproved !== false)
    );
  },

  async createReview(input: { productId: string; userId?: string; userName: string; userEmail?: string; rating: number; comment: string }) {
    const payload = {
      ...input,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      isApproved: true,
      date: new Date().toISOString().slice(0, 10),
    };
    let created: any;
    if (isMongoConnected()) {
      const doc = await ReviewModel.create(payload);
      created = docToObj(doc);
    } else {
      created = { ...payload, id: `rev-${crypto.randomBytes(4).toString('hex')}` };
      memory.reviews.unshift(created);
    }

    // Recompute product rating & count
    const productReviews = await this.listReviews({ productId: input.productId, onlyApproved: true });
    if (productReviews.length > 0) {
      const avg = Number(
        (productReviews.reduce((acc: number, r: any) => acc + r.rating, 0) / productReviews.length).toFixed(1)
      );
      if (isMongoConnected()) {
        await ProductModel.findByIdAndUpdate(input.productId, {
          $set: { rating: avg, reviewsCount: productReviews.length },
        });
      } else {
        const prod = memory.products.find((p) => p.id === input.productId);
        if (prod) {
          prod.rating = avg;
          prod.reviewsCount = productReviews.length;
        }
      }
    }
    return created;
  },

  async toggleReviewApproval(id: string, isApproved: boolean) {
    if (isMongoConnected()) {
      const doc = await ReviewModel.findByIdAndUpdate(id, { $set: { isApproved } }, { new: true });
      return doc ? docToObj(doc) : null;
    }
    const idx = memory.reviews.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    memory.reviews[idx] = { ...memory.reviews[idx], isApproved };
    return memory.reviews[idx];
  },

  async deleteReview(id: string) {
    if (isMongoConnected()) {
      await ReviewModel.findByIdAndDelete(id);
      return true;
    }
    memory.reviews = memory.reviews.filter((r) => r.id !== id);
    return true;
  },

  // ---------------- CMS, BANNERS, HOMEPAGE SECTIONS, SETTINGS, PAGES, BLOGS ----------------
  async listBanners(onlyEnabled = false) {
    if (isMongoConnected()) {
      const docs = await BannerModel.find(onlyEnabled ? { isEnabled: true } : {}).sort({ order: 1 }).lean();
      return docs.map(docToObj);
    }
    return memory.banners.filter((b) => !onlyEnabled || b.isEnabled !== false).sort((a, b) => (a.order || 0) - (b.order || 0));
  },

  async upsertBanner(input: any) {
    if (isMongoConnected()) {
      if (input.id && /^[a-f0-9]{24}$/i.test(input.id)) {
        const doc = await BannerModel.findByIdAndUpdate(input.id, { $set: input }, { new: true });
        if (doc) return docToObj(doc);
      }
      const doc = await BannerModel.create(input);
      return docToObj(doc);
    }
    const idx = memory.banners.findIndex((b) => b.id === input.id);
    if (idx !== -1) {
      memory.banners[idx] = { ...memory.banners[idx], ...input };
      return memory.banners[idx];
    }
    const created = { ...input, id: `ban-${crypto.randomBytes(4).toString('hex')}` };
    memory.banners.push(created);
    return created;
  },

  async deleteBanner(id: string) {
    if (isMongoConnected()) {
      await BannerModel.findByIdAndDelete(id);
      return true;
    }
    memory.banners = memory.banners.filter((b) => b.id !== id);
    return true;
  },

  async listHomepageSections() {
    if (isMongoConnected()) {
      const docs = await HomepageSectionModel.find().sort({ order: 1 }).lean();
      return docs.map(docToObj);
    }
    return [...memory.homepageSections].sort((a, b) => (a.order || 0) - (b.order || 0));
  },

  async saveHomepageSections(sections: any[]) {
    if (isMongoConnected()) {
      for (const sec of sections) {
        await HomepageSectionModel.findOneAndUpdate(
          { key: sec.key },
          { $set: { title: sec.title, subtitle: sec.subtitle, isVisible: sec.isVisible, order: sec.order, limit: sec.limit } },
          { upsert: true }
        );
      }
      return this.listHomepageSections();
    }
    memory.homepageSections = sections;
    return this.listHomepageSections();
  },

  async getSiteSettings() {
    if (isMongoConnected()) {
      const doc = await SiteSettingsModel.findOne({ key: 'global' }).lean();
      return doc ? docToObj(doc) : SEED_SITE_SETTINGS;
    }
    return memory.siteSettings;
  },

  async updateSiteSettings(patch: any) {
    const clean = { ...patch, key: 'global' };
    delete clean.id;
    delete clean._id;
    if (isMongoConnected()) {
      const doc = await SiteSettingsModel.findOneAndUpdate({ key: 'global' }, { $set: clean }, { upsert: true, new: true });
      return docToObj(doc);
    }
    memory.siteSettings = { ...memory.siteSettings, ...clean };
    return memory.siteSettings;
  },

  async listStaticPages() {
    if (isMongoConnected()) {
      const docs = await StaticPageModel.find().lean();
      return docs.map(docToObj);
    }
    return memory.staticPages;
  },

  async getStaticPage(slug: string) {
    if (isMongoConnected()) {
      const doc = await StaticPageModel.findOne({ slug }).lean();
      return doc ? docToObj(doc) : null;
    }
    return memory.staticPages.find((p) => p.slug === slug) || null;
  },

  async upsertStaticPage(input: { slug: string; title: string; content: string; metaTitle?: string; metaDescription?: string }) {
    if (isMongoConnected()) {
      const doc = await StaticPageModel.findOneAndUpdate({ slug: input.slug }, { $set: input }, { upsert: true, new: true });
      return docToObj(doc);
    }
    const idx = memory.staticPages.findIndex((p) => p.slug === input.slug);
    if (idx !== -1) {
      memory.staticPages[idx] = { ...memory.staticPages[idx], ...input };
      return memory.staticPages[idx];
    }
    memory.staticPages.push(input);
    return input;
  },

  async listBlogs(onlyPublished = false) {
    if (isMongoConnected()) {
      const docs = await BlogModel.find(onlyPublished ? { isPublished: true } : {}).sort({ date: -1 }).lean();
      return docs.map(docToObj);
    }
    return memory.blogs.filter((b) => !onlyPublished || b.isPublished !== false);
  },

  async upsertBlog(input: any) {
    const slug = input.slug ? slugify(input.slug) : slugify(input.title);
    const payload = { ...input, slug, date: input.date || new Date().toISOString().slice(0, 10) };
    if (isMongoConnected()) {
      if (input.id && /^[a-f0-9]{24}$/i.test(input.id)) {
        const doc = await BlogModel.findByIdAndUpdate(input.id, { $set: payload }, { new: true });
        if (doc) return docToObj(doc);
      }
      const doc = await BlogModel.create(payload);
      return docToObj(doc);
    }
    const idx = memory.blogs.findIndex((b) => b.id === input.id || b.slug === slug);
    if (idx !== -1) {
      memory.blogs[idx] = { ...memory.blogs[idx], ...payload };
      return memory.blogs[idx];
    }
    const created = { ...payload, id: `blog-${crypto.randomBytes(4).toString('hex')}` };
    memory.blogs.unshift(created);
    return created;
  },

  async deleteBlog(id: string) {
    if (isMongoConnected()) {
      await BlogModel.findByIdAndDelete(id);
      return true;
    }
    memory.blogs = memory.blogs.filter((b) => b.id !== id && b.slug !== id);
    return true;
  },

  // ---------------- MEDIA, INVENTORY LOGS, ACTIVITY LOGS, NEWSLETTER ----------------
  async listMediaAssets() {
    if (isMongoConnected()) {
      const docs = await MediaAssetModel.find().sort({ createdAt: -1 }).lean();
      return docs.map(docToObj);
    }
    return memory.mediaAssets;
  },

  async addMediaAsset(input: { name: string; key: string; url: string; size: number; mimeType: string; folder: string; altText?: string }) {
    if (isMongoConnected()) {
      const doc = await MediaAssetModel.create(input);
      return docToObj(doc);
    }
    const created = { ...input, id: `med-${crypto.randomBytes(4).toString('hex')}`, uploadedAt: new Date().toISOString().slice(0, 10) };
    memory.mediaAssets.unshift(created);
    return created;
  },

  async deleteMediaAsset(id: string) {
    if (isMongoConnected()) {
      const doc = await MediaAssetModel.findByIdAndDelete(id).lean();
      return doc ? docToObj(doc) : null;
    }
    const found = memory.mediaAssets.find((m) => m.id === id);
    memory.mediaAssets = memory.mediaAssets.filter((m) => m.id !== id);
    return found || null;
  },

  async listInventoryLogs() {
    if (isMongoConnected()) {
      const docs = await InventoryLogModel.find().sort({ createdAt: -1 }).limit(150).lean();
      return docs.map(docToObj);
    }
    return memory.inventoryLogs.slice(0, 150);
  },

  async logActivity(entry: { actorId?: string; actorEmail: string; actorRole: string; action: string; entity: string; entityId?: string; details?: string }) {
    if (isMongoConnected()) {
      await ActivityLogModel.create(entry);
      return;
    }
    memory.activityLogs.unshift({
      ...entry,
      id: `act-${crypto.randomBytes(4).toString('hex')}`,
      createdAt: new Date().toISOString(),
    });
    if (memory.activityLogs.length > 200) memory.activityLogs.pop();
  },

  async listActivityLogs() {
    if (isMongoConnected()) {
      const docs = await ActivityLogModel.find().sort({ createdAt: -1 }).limit(150).lean();
      return docs.map(docToObj);
    }
    return memory.activityLogs;
  },

  async subscribeNewsletter(email: string) {
    const clean = email.trim().toLowerCase();
    if (isMongoConnected()) {
      await NewsletterModel.findOneAndUpdate({ email: clean }, { $set: { email: clean } }, { upsert: true });
      return { email: clean };
    }
    if (!memory.newsletter.includes(clean)) {
      memory.newsletter.push(clean);
    }
    return { email: clean };
  },

  async importData(payload: { products?: any[]; categories?: any[]; orders?: any[]; blogs?: any[] }, actorEmail: string) {
    let imported = { products: 0, categories: 0, orders: 0, blogs: 0 };
    if (Array.isArray(payload.categories)) {
      for (const cat of payload.categories) {
        if (cat?.name) {
          await this.upsertCategory(cat);
          imported.categories += 1;
        }
      }
    }
    if (Array.isArray(payload.products)) {
      for (const prod of payload.products) {
        if (prod?.name && prod?.price !== undefined) {
          await this.upsertProduct(prod, actorEmail);
          imported.products += 1;
        }
      }
    }
    if (Array.isArray(payload.blogs)) {
      for (const blog of payload.blogs) {
        if (blog?.title && blog?.content) {
          await this.upsertBlog(blog);
          imported.blogs += 1;
        }
      }
    }
    if (Array.isArray(payload.orders)) {
      for (const ord of payload.orders) {
        if (ord?.orderNumber && ord?.shippingAddress) {
          if (isMongoConnected()) {
            const exists = await OrderModel.findOne({ orderNumber: ord.orderNumber }).lean();
            if (!exists) {
              await OrderModel.create(ord);
              imported.orders += 1;
            }
          } else if (!memory.orders.some((o) => o.orderNumber === ord.orderNumber)) {
            memory.orders.push(ord);
            imported.orders += 1;
          }
        }
      }
    }
    await this.logActivity({
      actorEmail,
      actorRole: 'Admin',
      action: 'IMPORT_DATA',
      entity: 'System',
      details: `Imported ${JSON.stringify(imported)}`,
    });
    return imported;
  },
};
