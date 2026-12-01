export interface ProductVariant {
  id: string;
  name: string;
  size?: string;
  color?: string;
  weight?: string;
  sku?: string;
  price?: number;
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  barcode?: string;
  shortDescription?: string;
  description: string;
  price: number; // in PKR
  originalPrice?: number;
  costPrice?: number; // admin-only
  image: string;
  images: string[];
  category: string;
  subcategory?: string;
  brand?: string;
  rating: number;
  reviewsCount: number;
  salesCount?: number;
  stock: number;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  variants?: ProductVariant[];
  weight?: string;
  specifications: Record<string, string>;
  tags?: string[];
  isFeatured?: boolean;
  isTrending?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  isFlashSale?: boolean;
  isTodayDeal?: boolean;
  isSpecialOffer?: boolean;
  status?: 'active' | 'draft' | 'scheduled';
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
}

export interface Review {
  id: string;
  productId: string;
  userName: string;
  userEmail?: string;
  rating: number;
  comment: string;
  isApproved?: boolean;
  date: string;
}

export interface SubcategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  order?: number;
  isVisible?: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  imageUrl?: string;
  bannerUrl?: string;
  subcategories?: SubcategoryItem[];
  productCount?: number;
  order?: number;
  isVisible?: boolean;
  seoTitle?: string;
  seoDescription?: string;
}

export interface BrandItem {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  description?: string;
  isActive?: boolean;
}

export const CATEGORIES = [
  'Electronics',
  "Women's Fashion",
  "Men's Fashion",
  'Mobile Accessories',
  'Home & Kitchen',
  'Beauty & Cosmetics',
  'Shoes',
  'Jewellery',
  'Kids & Toys',
  'Health & Personal Care',
];
