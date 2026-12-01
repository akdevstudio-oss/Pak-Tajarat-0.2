export interface HeroBanner {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  image?: string;
  mobileImage?: string;
  ctaText?: string;
  ctaLink?: string;
  secondaryCtaText?: string;
  secondaryCtaLink?: string;
  gradient?: string;
  placement?: 'hero' | 'promo';
  order?: number;
  isEnabled?: boolean;
}

export interface HomepageSection {
  id?: string;
  key: string;
  title: string;
  subtitle?: string;
  isVisible: boolean;
  order: number;
  limit: number;
}

export interface SiteSettings {
  storeName: string;
  tagline: string;
  logoType: 'vector' | 'image';
  logoImageUrl?: string;
  faviconUrl?: string;
  contactPhone: string;
  whatsappNumber: string;
  contactEmail: string;
  address: string;
  currency: string;
  shippingFee: number;
  freeShippingThreshold: number;
  codEnabled: boolean;
  announcementEnabled: boolean;
  announcementText: string;
  heroBadgeText: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroTrendingTags: string[];
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  footerAbout: string;
}

export interface StaticPage {
  slug: string;
  title: string;
  content: string;
  metaTitle?: string;
  metaDescription?: string;
}

export interface MediaItem {
  id: string;
  name: string;
  key?: string;
  url: string;
  folder: string;
  size?: number;
  mimeType?: string;
  altText?: string;
  uploadedAt?: string;
}

export interface InventoryLog {
  id: string;
  productId: string;
  productName: string;
  sku?: string;
  change: number;
  previousStock: number;
  newStock: number;
  reason: string;
  actorEmail?: string;
  createdAt?: string;
}

export interface ActivityLog {
  id: string;
  actorId?: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: string;
  createdAt?: string;
}
