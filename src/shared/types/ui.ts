export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  read: boolean;
  date: string;
}

export type ActiveView =
  | 'home'
  | 'products'
  | 'product-details'
  | 'cart'
  | 'checkout'
  | 'track-order'
  | 'contact'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'refund'
  | 'faq'
  | 'auth'
  | 'profile'
  | 'admin-dashboard'
  | 'admin-login'
  | 'dev-login'
  | 'dev-dashboard'
  | 'blog'
  | 'blog-details'
  | 'not-found'
  | 'error';

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  category: string;
  author: string;
  date: string;
  readTime: string;
  tags: string[];
  metaTitle?: string;
  metaDescription?: string;
  isPublished: boolean;
}
