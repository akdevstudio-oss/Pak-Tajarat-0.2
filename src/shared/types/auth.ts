export type UserRole = 'Customer' | 'Staff' | 'Admin' | 'Super Admin';

export interface Address {
  id: string;
  title: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  province: string;
  zipCode?: string;
  isDefault?: boolean;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  permissions?: string[];
  phone?: string;
  addresses?: Address[];
  wishlist?: string[];
  isActive?: boolean;
  createdAt?: string;
}
