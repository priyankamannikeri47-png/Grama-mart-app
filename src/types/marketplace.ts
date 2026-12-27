import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'customer' | 'shopkeeper' | 'admin';

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Packed'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Rejected';

export type PaymentMethod = 'Cash on Delivery' | 'UPI' | 'Card' | 'Online Payment';

export interface DbUserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: UserRole;
  shopId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DbAddress {
  id: string;
  ownerId: string;
  label: string;
  houseNo: string;
  locality: string;
  city: string;
  district?: string;
  state?: string;
  pinCode: string;
  instructions?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DbWishlistItem {
  ownerId: string;
  productId: string;
  name: string;
  price: number;
  mrp: number;
  unit?: string;
  image?: string;
  shopId?: string;
  shopName?: string;
  createdAt?: Timestamp;
}

export interface DbCartItem {
  ownerId: string;
  productId: string;
  qty: number;
  updatedAt?: Timestamp;
}

export interface DbShop {
  id: string;
  ownerId: string;
  name: string;
  ownerName: string;
  phone?: string;
  area: string;
  address: string;
  city: string;
  district?: string;
  state?: string;
  pinCode?: string;
  lat: number;
  lng: number;
  maxDeliveryRadiusKm?: number;
  deliveryTime?: string;
  hours?: string;
  rating?: number;
  image?: string;
  isOpen: boolean;
  status: 'Approved' | 'Pending';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DbProduct {
  id: string;
  shopId: string;
  ownerId: string;
  shopName: string;
  name: string;
  brand?: string;
  category: string;
  section?: string;
  price: number;
  mrp: number;
  unit: string;
  stockQty: number;
  stock: boolean;
  deliveryMins?: number;
  soldCount?: number;
  rating?: number;
  image?: string;
  description?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DbOffer {
  id: string;
  shopId: string;
  ownerId: string;
  shopName: string;
  code: string;
  title: string;
  desc?: string;
  category?: string;
  discountPct: number;
  minOrder: number;
  validTill: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  unit: string;
  image?: string;
}

export interface DbOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress: string;
  shopId: string;
  shopOwnerId: string;
  shopName: string;
  items: OrderLineItem[];
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  couponCode?: string;
  couponDiscount: number;
  deliveryFee: number;
  handlingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'Pending' | 'Paid';
  status: OrderStatus;
  rejectionReason?: string;
  distanceKm?: number;
  dateLabel?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DbReview {
  id: string;
  productId: string;
  productName?: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt?: Timestamp;
}

export interface DbShopMessage {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  shopId: string;
  shopOwnerId: string;
  shopName: string;
  message: string;
  reply?: string;
  status: 'Open' | 'Replied';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  'Pending',
  'Accepted',
  'Packed',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
];
