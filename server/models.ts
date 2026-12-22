import mongoose, { Schema } from 'mongoose';

const AddressSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: 'Home' },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    addressLine: { type: String, required: true },
    city: { type: String, required: true },
    province: { type: String, default: 'Punjab' },
    zipCode: { type: String, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: false }
);

const UserSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: '' },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['Customer', 'Staff', 'Admin', 'Super Admin'],
      default: 'Customer',
      index: true,
    },
    permissions: { type: [String], default: [] },
    addresses: { type: [AddressSchema], default: [] },
    wishlist: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const SubcategorySchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    slug: { type: String, required: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    order: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true },
  },
  { _id: false }
);

const CategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String, default: '' },
    icon: { type: String, default: 'Package' },
    imageUrl: { type: String, default: '' },
    bannerUrl: { type: String, default: '' },
    subcategories: { type: [SubcategorySchema], default: [] },
    order: { type: Number, default: 0, index: true },
    isVisible: { type: Boolean, default: true },
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
  },
  { timestamps: true }
);

const BrandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    logoUrl: { type: String, default: '' },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ProductVariantSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    size: { type: String, default: '' },
    color: { type: String, default: '' },
    weight: { type: String, default: '' },
    sku: { type: String, default: '' },
    price: { type: Number },
    stock: { type: Number, default: 0 },
  },
  { _id: false }
);

const ProductSchema = new Schema(
  {
    legacyId: { type: String, index: true },
    name: { type: String, required: true, trim: true, index: 'text' },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    sku: { type: String, required: true, trim: true, index: true },
    barcode: { type: String, default: '' },
    shortDescription: { type: String, default: '' },
    description: { type: String, required: true },
    image: { type: String, required: true },
    images: { type: [String], default: [] },
    category: { type: String, required: true, index: true },
    subcategory: { type: String, default: '', index: true },
    brand: { type: String, default: 'Pak-Tajarat', index: true },
    price: { type: Number, required: true, min: 0, index: true },
    originalPrice: { type: Number, min: 0 },
    costPrice: { type: Number, min: 0, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    stockStatus: {
      type: String,
      enum: ['in_stock', 'low_stock', 'out_of_stock'],
      default: 'in_stock',
    },
    variants: { type: [ProductVariantSchema], default: [] },
    weight: { type: String, default: '' },
    specifications: { type: Schema.Types.Mixed, default: {} },
    tags: { type: [String], default: [] },
    seoTitle: { type: String, default: '' },
    seoDescription: { type: String, default: '' },
    seoKeywords: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false, index: true },
    isTrending: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false, index: true },
    isFlashSale: { type: Boolean, default: false },
    isTodayDeal: { type: Boolean, default: false, index: true },
    isSpecialOffer: { type: Boolean, default: false, index: true },
    status: { type: String, enum: ['active', 'draft', 'scheduled'], default: 'active', index: true },
    rating: { type: Number, default: 4.8 },
    reviewsCount: { type: Number, default: 0 },
    salesCount: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

const OrderItemSnapshotSchema = new Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    slug: { type: String, default: '' },
    sku: { type: String, default: '' },
    image: { type: String, default: '' },
    category: { type: String, default: '' },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    variantId: { type: String, default: '' },
    variantLabel: { type: String, default: '' },
  },
  { _id: false }
);

const OrderStatusHistorySchema = new Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    updatedBy: { type: String, default: 'System' },
    timestamp: { type: String, required: true },
  },
  { _id: false }
);

const OrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, index: true },
    userId: { type: String, default: 'guest', index: true },
    customerEmail: { type: String, default: '' },
    items: { type: [OrderItemSnapshotSchema], required: true },
    subtotal: { type: Number, required: true },
    shipping: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    total: { type: Number, required: true },
    status: {
      type: String,
      enum: [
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
      ],
      default: 'Pending',
      index: true,
    },
    paymentMethod: { type: String, default: 'Cash on Delivery' },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed', 'Refunded'],
      default: 'Pending',
    },
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      email: { type: String, default: '' },
      city: { type: String, required: true },
      province: { type: String, required: true },
      addressLine: { type: String, required: true },
      zipCode: { type: String, default: '' },
    },
    orderNotes: { type: String, default: '' },
    trackingNumber: { type: String, default: '' },
    courierName: { type: String, default: 'TCS / Leopards Express' },
    adminNotes: { type: String, default: '' },
    statusHistory: { type: [OrderStatusHistorySchema], default: [] },
    date: { type: String, required: true },
  },
  { timestamps: true }
);

const CartSchema = new Schema(
  {
    sessionKey: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    items: { type: [Schema.Types.Mixed], default: [] },
    couponCode: { type: String, default: '' },
  },
  { timestamps: true }
);

const ReviewSchema = new Schema(
  {
    productId: { type: String, required: true, index: true },
    userId: { type: String, default: '' },
    userName: { type: String, required: true },
    userEmail: { type: String, default: '' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
    isApproved: { type: Boolean, default: true },
    date: { type: String, required: true },
  },
  { timestamps: true }
);

const CouponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minSpend: { type: Number, default: 0 },
    maxDiscount: { type: Number, default: 0 },
    expiryDate: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    usageCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const InventoryLogSchema = new Schema(
  {
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    sku: { type: String, default: '' },
    change: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, required: true },
    actorEmail: { type: String, default: 'system' },
  },
  { timestamps: true }
);

const BannerSchema = new Schema(
  {
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    description: { type: String, default: '' },
    badge: { type: String, default: '' },
    image: { type: String, default: '' },
    mobileImage: { type: String, default: '' },
    ctaText: { type: String, default: 'Shop Now' },
    ctaLink: { type: String, default: '/products' },
    secondaryCtaText: { type: String, default: '' },
    secondaryCtaLink: { type: String, default: '' },
    gradient: { type: String, default: 'from-[#0A174E] to-[#0E5A5A]' },
    placement: { type: String, enum: ['hero', 'promo'], default: 'hero' },
    order: { type: Number, default: 0 },
    isEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const HomepageSectionSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    isVisible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    limit: { type: Number, default: 8 },
  },
  { timestamps: true }
);

const SiteSettingsSchema = new Schema(
  {
    key: { type: String, default: 'global', unique: true },
    storeName: { type: String, default: 'Pak-Tajarat' },
    tagline: { type: String, default: 'Everything You Need, All in One Place.' },
    logoType: { type: String, enum: ['vector', 'image'], default: 'image' },
    logoImageUrl: { type: String, default: '/assets/aistudio/PakTijarat_Marketplace_Logo_348fa531.png' },
    faviconUrl: { type: String, default: '/favicon.ico' },
    contactPhone: { type: String, default: '+92 3274267371' },
    whatsappNumber: { type: String, default: '923274267371' },
    contactEmail: { type: String, default: 'paktijaratgate@gmail.com' },
    address: { type: String, default: 'Blue Area, Sector F-6, Islamabad, Pakistan' },
    currency: { type: String, default: 'PKR' },
    shippingFee: { type: Number, default: 199 },
    freeShippingThreshold: { type: Number, default: 2999 },
    codEnabled: { type: Boolean, default: true },
    announcementEnabled: { type: Boolean, default: false },
    announcementText: { type: String, default: 'Free nationwide shipping on orders above Rs. 2,999' },
    heroBadgeText: { type: String, default: 'Cash on delivery · 7-day returns · No minimum order' },
    heroHeadline: { type: String, default: 'Everything You Need, All in One Place.' },
    heroSubheadline: {
      type: String,
      default: 'Quality electronics, embroidered fashion, kitchenware, and daily essentials — direct from Pak-Tajarat with nationwide Cash on Delivery.',
    },
    heroTrendingTags: {
      type: [String],
      default: ['Smartwatches', 'Lawn Suits', 'Wireless Earbuds', 'Dinnerware'],
    },
    seoTitle: { type: String, default: 'Pak-Tajarat | Everything You Need, All in One Place.' },
    seoDescription: {
      type: String,
      default: 'Shop electronics, fashion, home & kitchen, beauty, and lifestyle essentials at Pak-Tajarat with nationwide Cash on Delivery.',
    },
    seoKeywords: {
      type: String,
      default: 'Pak-Tajarat, online shopping Pakistan, Cash on Delivery, Pakistani e-commerce',
    },
    footerAbout: {
      type: String,
      default: "Pakistan's trusted online store for quality electronics, fashion, kitchenware, and everyday essentials with nationwide Cash on Delivery and 7-day easy returns.",
    },
  },
  { timestamps: true }
);

const StaticPageSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    metaTitle: { type: String, default: '' },
    metaDescription: { type: String, default: '' },
  },
  { timestamps: true }
);

const ActivityLogSchema = new Schema(
  {
    actorId: { type: String, default: 'system' },
    actorEmail: { type: String, default: 'system' },
    actorRole: { type: String, default: 'Admin' },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String, default: '' },
    details: { type: String, default: '' },
  },
  { timestamps: true }
);

const MediaAssetSchema = new Schema(
  {
    name: { type: String, required: true },
    key: { type: String, required: true },
    url: { type: String, required: true },
    size: { type: Number, default: 0 },
    mimeType: { type: String, default: 'image/webp' },
    folder: { type: String, default: 'general' },
    altText: { type: String, default: '' },
  },
  { timestamps: true }
);

const NewsletterSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  },
  { timestamps: true }
);

const BlogSchema = new Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    excerpt: { type: String, default: '' },
    content: { type: String, required: true },
    coverImage: { type: String, default: '' },
    category: { type: String, default: 'Shopping Guides' },
    author: { type: String, default: 'Pak-Tajarat Editorial' },
    date: { type: String, required: true },
    readTime: { type: String, default: '4 min read' },
    tags: { type: [String], default: [] },
    metaTitle: { type: String, default: '' },
    metaDescription: { type: String, default: '' },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const SecurityEventSchema = new Schema(
  {
    ip: { type: String, default: 'unknown', index: true },
    type: { type: String, required: true, index: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'low', index: true },
    path: { type: String, default: '' },
    method: { type: String, default: 'GET' },
    userAgent: { type: String, default: '' },
    country: { type: String, default: 'Unknown' },
    city: { type: String, default: '' },
    actorEmail: { type: String, default: '' },
    details: { type: String, default: '' },
    resolved: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

const BlockedIpSchema = new Schema(
  {
    ip: { type: String, required: true, unique: true, index: true },
    reason: { type: String, default: 'Suspicious activity detected' },
    blockedBy: { type: String, default: 'developer' },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const TrafficLogSchema = new Schema(
  {
    ip: { type: String, default: 'unknown' },
    path: { type: String, required: true, index: true },
    method: { type: String, default: 'GET' },
    referrer: { type: String, default: '' },
    source: { type: String, default: 'Direct', index: true },
    country: { type: String, default: 'Unknown', index: true },
    city: { type: String, default: '' },
    device: { type: String, default: 'Desktop' },
    browser: { type: String, default: 'Other' },
    statusCode: { type: Number, default: 200 },
    responseMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const DevConfigSchema = new Schema(
  {
    key: { type: String, default: 'developer', unique: true },
    email: { type: String, default: '' },
    passwordHash: { type: String, default: '' },
    panelManaged: { type: Boolean, default: false },
    setupCompletedAt: { type: Date, default: null },
    maintenanceMode: { type: Boolean, default: false },
    registrationLocked: { type: Boolean, default: false },
    strictRateLimit: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ErrorLogSchema = new Schema(
  {
    source: { type: String, enum: ['frontend', 'backend', 'api'], default: 'frontend', index: true },
    severity: { type: String, enum: ['warning', 'error', 'critical'], default: 'error', index: true },
    message: { type: String, required: true },
    stack: { type: String, default: '' },
    route: { type: String, default: '' },
    component: { type: String, default: '' },
    statusCode: { type: Number, default: 0 },
    method: { type: String, default: '' },
    ip: { type: String, default: 'unknown' },
    userAgent: { type: String, default: '' },
    occurrences: { type: Number, default: 1 },
    lastSeenAt: { type: Date, default: Date.now },
    resolved: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

const GuardianProjectSchema = new Schema(
  {
    projectId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: ['ecommerce', 'school', 'business', 'saas', 'custom'], default: 'ecommerce' },
    domain: { type: String, default: '' },
    mode: { type: String, enum: ['monitor', 'safe_auto', 'approval'], default: 'approval' },
    model: { type: String, enum: ['gemini-helium', 'gemini-3.5-flash-lite'], default: 'gemini-helium' },
    killSwitch: { type: Boolean, default: false },
    samplingRate: { type: Number, default: 0.25 },
    perfBudgetMs: { type: Number, default: 500 },
    githubRepo: { type: String, default: '' },
    vercelProjectId: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const GuardianRepairSchema = new Schema(
  {
    repairId: { type: String, required: true, unique: true, index: true },
    projectId: { type: String, default: 'pak-tajarat-main', index: true },
    errorId: { type: String, default: '', index: true },
    title: { type: String, required: true },
    mode: { type: String, enum: ['monitor', 'safe_auto', 'approval'], default: 'approval' },
    riskLevel: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    requiresApproval: { type: Boolean, default: true },
    status: { type: String, default: 'queued', index: true },
    rootCause: { type: String, default: '' },
    diagnosis: { type: String, default: '' },
    repairStrategy: { type: String, default: '' },
    targetFiles: { type: [String], default: [] },
    diffPreview: { type: String, default: '' },
    testResults: { type: Schema.Types.Mixed, default: [] },
    confidence: { type: Number, default: 0 },
    githubBranch: { type: String, default: '' },
    githubPrUrl: { type: String, default: '' },
    deploymentUrl: { type: String, default: '' },
    rollbackFromId: { type: String, default: '' },
    auditTrail: { type: [Schema.Types.Mixed], default: [] },
    estimatedTokens: { type: Number, default: 0 },
    errorMessage: { type: String, default: '' },
  },
  { timestamps: true }
);

const GuardianPerfSchema = new Schema(
  {
    projectId: { type: String, default: 'pak-tajarat-main', index: true },
    route: { type: String, default: '/' },
    lcp: { type: Number, default: 0 },
    inp: { type: Number, default: 0 },
    cls: { type: Number, default: 0 },
    ttfb: { type: Number, default: 0 },
    apiLatencyMs: { type: Number, default: 0 },
    memoryMb: { type: Number, default: 0 },
    overheadMs: { type: Number, default: 0 },
    device: { type: String, default: 'Desktop' },
  },
  { timestamps: true }
);

const GuardianNotificationSchema = new Schema(
  {
    projectId: { type: String, default: 'pak-tajarat-main', index: true },
    type: { type: String, required: true },
    severity: { type: String, enum: ['info', 'warning', 'error', 'critical'], default: 'info', index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    actionTab: { type: String, default: 'guardian-overview' },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

const GuardianAuditSchema = new Schema(
  {
    projectId: { type: String, default: 'pak-tajarat-main', index: true },
    actor: { type: String, default: 'ak-ai-guardian' },
    action: { type: String, required: true },
    entityType: { type: String, default: 'system' },
    entityId: { type: String, default: '' },
    details: { type: String, default: '' },
  },
  { timestamps: true }
);

const GuardianUsageSchema = new Schema(
  {
    projectId: { type: String, default: 'pak-tajarat-main', index: true },
    model: { type: String, default: 'gemini-helium' },
    promptChars: { type: Number, default: 0 },
    outputChars: { type: Number, default: 0 },
    estimatedTokens: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },
    status: { type: String, default: 'ok' },
    errorCode: { type: String, default: '' },
  },
  { timestamps: true }
);

export const UserModel: mongoose.Model<any> = mongoose.models.User || mongoose.model('User', UserSchema);
export const CategoryModel: mongoose.Model<any> = mongoose.models.Category || mongoose.model('Category', CategorySchema);
export const BrandModel: mongoose.Model<any> = mongoose.models.Brand || mongoose.model('Brand', BrandSchema);
export const ProductModel: mongoose.Model<any> = mongoose.models.Product || mongoose.model('Product', ProductSchema);
export const OrderModel: mongoose.Model<any> = mongoose.models.Order || mongoose.model('Order', OrderSchema);
export const CartModel: mongoose.Model<any> = mongoose.models.Cart || mongoose.model('Cart', CartSchema);
export const ReviewModel: mongoose.Model<any> = mongoose.models.Review || mongoose.model('Review', ReviewSchema);
export const CouponModel: mongoose.Model<any> = mongoose.models.Coupon || mongoose.model('Coupon', CouponSchema);
export const InventoryLogModel: mongoose.Model<any> = mongoose.models.InventoryLog || mongoose.model('InventoryLog', InventoryLogSchema);
export const BannerModel: mongoose.Model<any> = mongoose.models.Banner || mongoose.model('Banner', BannerSchema);
export const HomepageSectionModel: mongoose.Model<any> = mongoose.models.HomepageSection || mongoose.model('HomepageSection', HomepageSectionSchema);
export const SiteSettingsModel: mongoose.Model<any> = mongoose.models.SiteSettings || mongoose.model('SiteSettings', SiteSettingsSchema);
export const StaticPageModel: mongoose.Model<any> = mongoose.models.StaticPage || mongoose.model('StaticPage', StaticPageSchema);
export const ActivityLogModel: mongoose.Model<any> = mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema);
export const MediaAssetModel: mongoose.Model<any> = mongoose.models.MediaAsset || mongoose.model('MediaAsset', MediaAssetSchema);
export const NewsletterModel: mongoose.Model<any> = mongoose.models.Newsletter || mongoose.model('Newsletter', NewsletterSchema);
export const BlogModel: mongoose.Model<any> = mongoose.models.Blog || mongoose.model('Blog', BlogSchema);
export const SecurityEventModel: mongoose.Model<any> = mongoose.models.SecurityEvent || mongoose.model('SecurityEvent', SecurityEventSchema);
export const BlockedIpModel: mongoose.Model<any> = mongoose.models.BlockedIp || mongoose.model('BlockedIp', BlockedIpSchema);
export const TrafficLogModel: mongoose.Model<any> = mongoose.models.TrafficLog || mongoose.model('TrafficLog', TrafficLogSchema);
export const DevConfigModel: mongoose.Model<any> = mongoose.models.DevConfig || mongoose.model('DevConfig', DevConfigSchema);
export const ErrorLogModel: mongoose.Model<any> = mongoose.models.ErrorLog || mongoose.model('ErrorLog', ErrorLogSchema);
export const GuardianProjectModel: mongoose.Model<any> = mongoose.models.GuardianProject || mongoose.model('GuardianProject', GuardianProjectSchema);
export const GuardianRepairModel: mongoose.Model<any> = mongoose.models.GuardianRepair || mongoose.model('GuardianRepair', GuardianRepairSchema);
export const GuardianPerfModel: mongoose.Model<any> = mongoose.models.GuardianPerf || mongoose.model('GuardianPerf', GuardianPerfSchema);
export const GuardianNotificationModel: mongoose.Model<any> = mongoose.models.GuardianNotification || mongoose.model('GuardianNotification', GuardianNotificationSchema);
export const GuardianAuditModel: mongoose.Model<any> = mongoose.models.GuardianAudit || mongoose.model('GuardianAudit', GuardianAuditSchema);
export const GuardianUsageModel: mongoose.Model<any> = mongoose.models.GuardianUsage || mongoose.model('GuardianUsage', GuardianUsageSchema);
