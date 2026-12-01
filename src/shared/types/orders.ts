export const ORDER_STATUS_LIST = [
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

export type OrderStatus = (typeof ORDER_STATUS_LIST)[number];

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  slug?: string;
  sku?: string;
  image: string;
  category?: string;
  unitPrice: number;
  quantity: number;
  variantId?: string;
  variantLabel?: string;
}

export interface OrderStatusHistoryEntry {
  status: string;
  note?: string;
  updatedBy?: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail?: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  shipping: number;
  discount: number;
  couponCode?: string;
  total: number;
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  shippingAddress: {
    fullName: string;
    phone: string;
    email?: string;
    city: string;
    province: string;
    addressLine: string;
    zipCode?: string;
  };
  orderNotes?: string;
  trackingNumber?: string;
  courierName?: string;
  adminNotes?: string;
  statusHistory?: OrderStatusHistoryEntry[];
  date: string;
}
