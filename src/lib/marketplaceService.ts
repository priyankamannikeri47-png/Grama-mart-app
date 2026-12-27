import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CATEGORY_IMAGES,
  defaultLocation,
} from '../data/catalog';
import type {
  UserRole,
  OrderStatus,
  PaymentMethod,
  DbUserProfile,
  DbAddress,
  DbWishlistItem,
  DbCartItem,
  DbShop,
  DbProduct,
  DbOffer,
  DbOrder,
  DbReview,
  DbShopMessage,
  OrderLineItem,
} from '../types/marketplace';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'apoorvapatil334@gmail.com';

export function makeSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${randomPart}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getCategoryFallbackImage(category: string): string {
  const map: Record<string, string> = {
    Vegetables: CATEGORY_IMAGES.vegetables,
    Fruits: CATEGORY_IMAGES.fruits,
    'Dairy & Bread': CATEGORY_IMAGES.dairy,
    'Atta & Rice': CATEGORY_IMAGES.grains,
    'Rice & Grains': CATEGORY_IMAGES.grains,
    'Dals & Pulses': CATEGORY_IMAGES.grains,
    Snacks: CATEGORY_IMAGES.snacks,
    Beverages: CATEGORY_IMAGES.snacks,
    Household: CATEGORY_IMAGES.household,
    'Personal Care': CATEGORY_IMAGES.household,
  };
  return map[category] || CATEGORY_IMAGES.vegetables;
}

export function getSectionForCategory(category: string): string {
  const map: Record<string, string> = {
    Vegetables: 'Fruits & Vegetables',
    Fruits: 'Fruits & Vegetables',
    'Dairy & Bread': 'Dairy, Bread & Eggs',
    'Atta & Rice': 'Atta, Rice & Dal',
    'Rice & Grains': 'Atta, Rice & Dal',
    'Dals & Pulses': 'Atta, Rice & Dal',
    Snacks: 'Snacks & Munchies',
    Beverages: 'Snacks & Munchies',
    Household: 'Household & Personal Care',
    'Personal Care': 'Household & Personal Care',
  };
  return map[category] || 'Fruits & Vegetables';
}

// =========================================================================
// USERS & PROFILES
// =========================================================================
export async function fetchUserProfile(uid: string): Promise<DbUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as DbUserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(input: {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  address?: string;
  role: UserRole;
  shopId?: string;
}): Promise<DbUserProfile> {
  const path = `users/${input.uid}`;
  const isBootstrappedAdmin = input.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
  const resolvedRole: UserRole =
    input.role === 'admin' && !isBootstrappedAdmin ? 'customer' : input.role;

  const payload: Record<string, unknown> = {
    uid: input.uid,
    email: clampStr(input.email, 160),
    name: clampStr(input.name, 100) || 'Grama Mart User',
    phone: clampStr(input.phone, 24),
    address: clampStr(input.address, 300),
    role: resolvedRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.shopId) {
    payload.shopId = clampStr(input.shopId, 128);
  }

  try {
    await setDoc(doc(db, 'users', input.uid), payload);
    return {
      uid: input.uid,
      email: payload.email as string,
      name: payload.name as string,
      phone: payload.phone as string,
      address: payload.address as string,
      role: resolvedRole,
      shopId: input.shopId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { name?: string; phone?: string; address?: string; shopId?: string }
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, 100);
  if (updates.phone !== undefined) payload.phone = clampStr(updates.phone, 24);
  if (updates.address !== undefined) payload.address = clampStr(updates.address, 300);
  if (updates.shopId !== undefined) payload.shopId = clampStr(updates.shopId, 128);

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeAllUsersForAdmin(
  onData: (users: DbUserProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), limit(100));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as DbUserProfile)),
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

// =========================================================================
// ADDRESSES, WISHLIST & CART (Customer Private Subcollections)
// =========================================================================
export function subscribeAddresses(
  uid: string,
  onData: (items: DbAddress[]) => void
): Unsubscribe {
  const path = `users/${uid}/addresses`;
  return onSnapshot(
    query(collection(db, 'users', uid, 'addresses'), limit(20)),
    (snap) =>
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DbAddress, 'id'>) }))),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function addCustomerAddress(
  uid: string,
  input: Omit<DbAddress, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeSafeId('addr');
  const path = `users/${uid}/addresses/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'addresses', id), {
      ownerId: uid,
      label: clampStr(input.label, 40) || 'Home',
      houseNo: clampStr(input.houseNo, 120),
      locality: clampStr(input.locality, 120),
      city: clampStr(input.city, 80) || defaultLocation.city,
      district: clampStr(input.district, 80) || defaultLocation.district,
      state: clampStr(input.state, 80) || defaultLocation.state,
      pinCode: clampStr(input.pinCode, 12),
      instructions: clampStr(input.instructions, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomerAddress(uid: string, addressId: string): Promise<void> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeWishlist(
  uid: string,
  onData: (items: DbWishlistItem[]) => void
): Unsubscribe {
  const path = `users/${uid}/wishlist`;
  return onSnapshot(
    query(collection(db, 'users', uid, 'wishlist'), limit(60)),
    (snap) => onData(snap.docs.map((d) => d.data() as DbWishlistItem)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function toggleWishlistItem(
  uid: string,
  item: {
    productId: string;
    name: string;
    price: number;
    mrp: number;
    unit?: string;
    image?: string;
    shopId?: string;
    shopName?: string;
  },
  isCurrentlySaved: boolean
): Promise<void> {
  const safeProdId = item.productId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `users/${uid}/wishlist/${safeProdId}`;
  try {
    if (isCurrentlySaved) {
      await deleteDoc(doc(db, 'users', uid, 'wishlist', safeProdId));
    } else {
      await setDoc(doc(db, 'users', uid, 'wishlist', safeProdId), {
        ownerId: uid,
        productId: safeProdId,
        name: clampStr(item.name, 140),
        price: clampNum(item.price, 0, 100000),
        mrp: clampNum(item.mrp, 0, 100000),
        unit: clampStr(item.unit, 40),
        image: clampStr(item.image, 500),
        shopId: clampStr(item.shopId, 128),
        shopName: clampStr(item.shopName, 120),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isCurrentlySaved ? OperationType.DELETE : OperationType.CREATE, path);
  }
}

export function subscribeCart(
  uid: string,
  onData: (items: DbCartItem[]) => void
): Unsubscribe {
  const path = `users/${uid}/cart`;
  return onSnapshot(
    query(collection(db, 'users', uid, 'cart'), limit(50)),
    (snap) => onData(snap.docs.map((d) => d.data() as DbCartItem)),
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function setCartItemQty(uid: string, productId: string, qty: number): Promise<void> {
  const safeProdId = productId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `users/${uid}/cart/${safeProdId}`;
  try {
    if (qty <= 0) {
      await deleteDoc(doc(db, 'users', uid, 'cart', safeProdId));
    } else {
      const ref = doc(db, 'users', uid, 'cart', safeProdId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          qty: clampNum(Math.round(qty), 1, 99),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          productId: safeProdId,
          qty: clampNum(Math.round(qty), 1, 99),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// SHOPS (Public catalog + Shopkeeper ownership)
// =========================================================================
export function subscribeShops(onData: (shops: DbShop[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'shops'), limit(50)),
    (snap) => onData(snap.docs.map((d) => d.data() as DbShop)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'shops')
  );
}

export async function createOrUpdateShop(
  ownerId: string,
  input: {
    id?: string;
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
    image?: string;
    isOpen: boolean;
  }
): Promise<string> {
  const shopId = input.id || makeSafeId('shop');
  const path = `shops/${shopId}`;
  try {
    if (input.id) {
      await updateDoc(doc(db, 'shops', shopId), {
        name: clampStr(input.name, 120),
        ownerName: clampStr(input.ownerName, 100),
        phone: clampStr(input.phone, 24),
        area: clampStr(input.area, 100),
        address: clampStr(input.address, 260),
        city: clampStr(input.city, 80),
        district: clampStr(input.district, 80) || defaultLocation.district,
        state: clampStr(input.state, 80) || defaultLocation.state,
        pinCode: clampStr(input.pinCode, 12) || defaultLocation.pinCode,
        lat: clampNum(input.lat, -90, 90),
        lng: clampNum(input.lng, -180, 180),
        maxDeliveryRadiusKm: clampNum(input.maxDeliveryRadiusKm ?? 8, 1, 100),
        deliveryTime: clampStr(input.deliveryTime, 40) || '10–15 mins',
        hours: clampStr(input.hours, 60) || '7:00 AM – 10:00 PM',
        image: clampStr(input.image, 500) || CATEGORY_IMAGES.grains,
        isOpen: Boolean(input.isOpen),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'shops', shopId), {
        id: shopId,
        ownerId,
        name: clampStr(input.name, 120),
        ownerName: clampStr(input.ownerName, 100),
        phone: clampStr(input.phone, 24),
        area: clampStr(input.area, 100),
        address: clampStr(input.address, 260),
        city: clampStr(input.city, 80),
        district: clampStr(input.district, 80) || defaultLocation.district,
        state: clampStr(input.state, 80) || defaultLocation.state,
        pinCode: clampStr(input.pinCode, 12) || defaultLocation.pinCode,
        lat: clampNum(input.lat, -90, 90),
        lng: clampNum(input.lng, -180, 180),
        maxDeliveryRadiusKm: clampNum(input.maxDeliveryRadiusKm ?? 8, 1, 100),
        deliveryTime: clampStr(input.deliveryTime, 40) || '10–15 mins',
        hours: clampStr(input.hours, 60) || '7:00 AM – 10:00 PM',
        rating: 4.7,
        image: clampStr(input.image, 500) || CATEGORY_IMAGES.grains,
        isOpen: Boolean(input.isOpen),
        status: 'Approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return shopId;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleShopOpenStatus(shopId: string, nextOpen: boolean): Promise<void> {
  const path = `shops/${shopId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId), {
      isOpen: nextOpen,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminToggleShopApproval(
  shopId: string,
  nextStatus: 'Approved' | 'Pending'
): Promise<void> {
  const path = `shops/${shopId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// PRODUCTS (Real-time shared catalog)
// =========================================================================
export function subscribeProducts(onData: (products: DbProduct[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'products'), limit(150)),
    (snap) => onData(snap.docs.map((d) => d.data() as DbProduct)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'products')
  );
}

export async function createProduct(
  ownerId: string,
  shop: DbShop,
  input: {
    name: string;
    brand?: string;
    category: string;
    price: number;
    mrp: number;
    unit: string;
    stockQty: number;
    image?: string;
    description?: string;
  }
): Promise<string> {
  const productId = makeSafeId('prod');
  const path = `products/${productId}`;
  const price = clampNum(input.price, 1, 100000);
  const mrp = clampNum(Math.max(input.mrp || Math.round(price * 1.15), price), price, 100000);
  const stockQty = Math.round(clampNum(input.stockQty, 0, 100000));
  const image =
    input.image && isValidImageUrl(input.image)
      ? clampStr(input.image, 500)
      : getCategoryFallbackImage(input.category);

  try {
    await setDoc(doc(db, 'products', productId), {
      id: productId,
      shopId: shop.id,
      ownerId,
      shopName: clampStr(shop.name, 120),
      name: clampStr(input.name, 140),
      brand: clampStr(input.brand, 80) || 'Local Fresh',
      category: clampStr(input.category, 60),
      section: getSectionForCategory(input.category),
      price,
      mrp,
      unit: clampStr(input.unit, 40) || '1 kg',
      stockQty,
      stock: stockQty > 0,
      deliveryMins: 10,
      soldCount: 0,
      rating: 4.6,
      image,
      description: clampStr(input.description, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  productId: string,
  updates: {
    name?: string;
    brand?: string;
    category?: string;
    price?: number;
    mrp?: number;
    unit?: string;
    stockQty?: number;
    stock?: boolean;
    image?: string;
    description?: string;
  },
  existing?: DbProduct
): Promise<void> {
  const path = `products/${productId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, 140);
  if (updates.brand !== undefined) payload.brand = clampStr(updates.brand, 80);
  if (updates.category !== undefined) {
    payload.category = clampStr(updates.category, 60);
    payload.section = getSectionForCategory(updates.category);
  }
  const nextPrice = updates.price !== undefined ? clampNum(updates.price, 1, 100000) : existing?.price;
  if (updates.price !== undefined && nextPrice !== undefined) payload.price = nextPrice;
  if (updates.mrp !== undefined) {
    payload.mrp = clampNum(Math.max(updates.mrp, nextPrice ?? updates.mrp), 1, 100000);
  } else if (existing && nextPrice !== undefined && nextPrice > existing.mrp) {
    payload.mrp = nextPrice;
  }
  if (updates.unit !== undefined) payload.unit = clampStr(updates.unit, 40);
  if (updates.stockQty !== undefined) {
    const qty = Math.round(clampNum(updates.stockQty, 0, 100000));
    payload.stockQty = qty;
    payload.stock = updates.stock !== undefined ? updates.stock : qty > 0;
  } else if (updates.stock !== undefined) {
    payload.stock = updates.stock;
  }
  if (updates.image !== undefined && isValidImageUrl(updates.image)) {
    payload.image = clampStr(updates.image, 500);
  }
  if (updates.description !== undefined) payload.description = clampStr(updates.description, 500);

  try {
    await updateDoc(doc(db, 'products', productId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// OFFERS / COUPONS
// =========================================================================
export function subscribeOffers(onData: (offers: DbOffer[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'offers'), limit(50)),
    (snap) => onData(snap.docs.map((d) => d.data() as DbOffer)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'offers')
  );
}

export async function createOffer(
  ownerId: string,
  shop: DbShop,
  input: {
    code: string;
    title: string;
    desc?: string;
    category?: string;
    discountPct: number;
    minOrder: number;
    validTill: string;
  }
): Promise<string> {
  const offerId = makeSafeId('offer');
  const path = `offers/${offerId}`;
  try {
    await setDoc(doc(db, 'offers', offerId), {
      id: offerId,
      shopId: shop.id,
      ownerId,
      shopName: clampStr(shop.name, 120),
      code: clampStr(input.code, 24).toUpperCase(),
      title: clampStr(input.title, 100),
      desc: clampStr(input.desc, 240),
      category: clampStr(input.category, 60) || 'All Categories',
      discountPct: clampNum(Math.round(input.discountPct), 1, 90),
      minOrder: clampNum(Math.round(input.minOrder), 0, 100000),
      validTill: clampStr(input.validTill, 20),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return offerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleOfferActive(offerId: string, nextActive: boolean): Promise<void> {
  const path = `offers/${offerId}`;
  try {
    await updateDoc(doc(db, 'offers', offerId), {
      active: nextActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOffer(offerId: string): Promise<void> {
  const path = `offers/${offerId}`;
  try {
    await deleteDoc(doc(db, 'offers', offerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// ORDERS (Strict real-time sync Customer <-> Shopkeeper <-> Admin)
// =========================================================================
export function subscribeCustomerOrders(
  customerId: string,
  onData: (orders: DbOrder[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), where('customerId', '==', customerId), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as DbOrder);
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
  );
}

export function subscribeShopkeeperOrders(
  shopOwnerId: string,
  onData: (orders: DbOrder[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), where('shopOwnerId', '==', shopOwnerId), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as DbOrder);
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
  );
}

export function subscribeAllOrdersForAdmin(
  onData: (orders: DbOrder[]) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'orders'), limit(150)),
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as DbOrder);
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'orders')
  );
}

export async function placeCustomerOrderAtomic(input: {
  customerId: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress: string;
  shop: DbShop;
  items: OrderLineItem[];
  productDocs: DbProduct[];
  subtotal: number;
  couponCode?: string;
  couponDiscount: number;
  deliveryFee: number;
  handlingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  distanceKm?: number;
}): Promise<string> {
  const orderId = makeSafeId('GM');
  const path = `orders/${orderId}`;
  const batch = writeBatch(db);

  const itemsSummary = input.items
    .map((i) => `${i.name} (${i.qty})`)
    .join(', ')
    .slice(0, 500);
  const itemCount = input.items.reduce((sum, i) => sum + i.qty, 0);
  const dateLabel = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const orderPayload: Record<string, unknown> = {
    id: orderId,
    customerId: input.customerId,
    customerName: clampStr(input.customerName, 100) || 'Customer',
    customerPhone: clampStr(input.customerPhone, 24),
    deliveryAddress: clampStr(input.deliveryAddress, 320),
    shopId: input.shop.id,
    shopOwnerId: input.shop.ownerId,
    shopName: clampStr(input.shop.name, 120),
    items: input.items.slice(0, 50),
    itemsSummary,
    itemCount: clampNum(itemCount, 1, 500),
    subtotal: clampNum(input.subtotal, 0, 500000),
    couponDiscount: clampNum(input.couponDiscount, 0, 100000),
    deliveryFee: clampNum(input.deliveryFee, 0, 5000),
    handlingFee: clampNum(input.handlingFee, 0, 1000),
    total: clampNum(input.total, 0, 500000),
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentMethod === 'Cash on Delivery' ? 'Pending' : 'Paid',
    status: 'Pending',
    distanceKm: clampNum(input.distanceKm ?? 0.5, 0, 500),
    dateLabel,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.couponCode) {
    orderPayload.couponCode = clampStr(input.couponCode, 24);
  }

  batch.set(doc(db, 'orders', orderId), orderPayload);

  // Atomically decrement stockQty for real Firestore products
  for (const line of input.items) {
    const prod = input.productDocs.find((p) => p.id === line.productId);
    if (!prod) continue;
    const nextQty = Math.max(0, prod.stockQty - line.qty);
    batch.update(doc(db, 'products', prod.id), {
      stockQty: nextQty,
      stock: nextQty > 0,
      soldCount: (prod.soldCount ?? 0) + line.qty,
      updatedAt: serverTimestamp(),
    });
  }

  // Clear customer's synced cart items in the same batch
  try {
    const cartSnap = await getDocs(query(collection(db, 'users', input.customerId, 'cart'), limit(50)));
    cartSnap.forEach((cd) => {
      batch.delete(cd.ref);
    });
    await batch.commit();
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  rejectionReason?: string
): Promise<void> {
  const path = `orders/${orderId}`;
  const payload: Record<string, unknown> = {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  };
  if (nextStatus === 'Rejected' && rejectionReason) {
    payload.rejectionReason = clampStr(rejectionReason, 200);
  }
  if (nextStatus === 'Delivered') {
    payload.paymentStatus = 'Paid';
  }
  try {
    await updateDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// REVIEWS & RATINGS
// =========================================================================
export function subscribeReviews(onData: (reviews: DbReview[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'reviews'), limit(100)),
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as DbReview);
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'reviews')
  );
}

export async function submitProductReview(input: {
  productId: string;
  productName: string;
  shopId: string;
  shopOwnerId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
}): Promise<string> {
  const id = makeSafeId('rev');
  const path = `reviews/${id}`;
  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      productId: clampStr(input.productId, 128),
      productName: clampStr(input.productName, 140),
      shopId: clampStr(input.shopId, 128),
      shopOwnerId: clampStr(input.shopOwnerId, 128),
      customerId: input.customerId,
      customerName: clampStr(input.customerName, 100) || 'Customer',
      rating: clampNum(Math.round(input.rating), 1, 5),
      comment: clampStr(input.comment, 500),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =========================================================================
// CUSTOMER <-> SHOPKEEPER CONTACT MESSAGES
// =========================================================================
export function subscribeCustomerMessages(
  customerId: string,
  onData: (msgs: DbShopMessage[]) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'messages'), where('customerId', '==', customerId), limit(50)),
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as DbShopMessage);
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'messages')
  );
}

export function subscribeShopkeeperMessages(
  shopOwnerId: string,
  onData: (msgs: DbShopMessage[]) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'messages'), where('shopOwnerId', '==', shopOwnerId), limit(50)),
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as DbShopMessage);
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(rows);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'messages')
  );
}

export async function sendShopMessage(input: {
  customerId: string;
  customerName: string;
  customerPhone?: string;
  shop: DbShop;
  message: string;
}): Promise<string> {
  const id = makeSafeId('msg');
  const path = `messages/${id}`;
  try {
    await setDoc(doc(db, 'messages', id), {
      id,
      customerId: input.customerId,
      customerName: clampStr(input.customerName, 100) || 'Customer',
      customerPhone: clampStr(input.customerPhone, 24),
      shopId: input.shop.id,
      shopOwnerId: input.shop.ownerId,
      shopName: clampStr(input.shop.name, 120),
      message: clampStr(input.message, 500),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replyToShopMessage(messageId: string, reply: string): Promise<void> {
  const path = `messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'messages', messageId), {
      reply: clampStr(reply, 500),
      status: 'Replied',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// ONE-TIME GUARDED STARTER SEED (Explicit user action only; <= 8 docs)
// =========================================================================
export async function seedStarterProductsForShop(ownerId: string, shop: DbShop): Promise<number> {
  const samples = [
    { name: 'Farm Fresh Tomato', brand: 'Gokak Harvest', category: 'Vegetables', price: 32, mrp: 40, unit: '1 kg', stockQty: 45 },
    { name: 'Sona Masoori Rice', brand: 'Grama Fresh', category: 'Rice & Grains', price: 290, mrp: 340, unit: '5 kg', stockQty: 28 },
    { name: 'Amul Taaza Toned Milk', brand: 'Amul', category: 'Dairy & Bread', price: 28, mrp: 30, unit: '500 ml', stockQty: 60 },
    { name: 'Toor Dal Unpolished', brand: 'Organic Valley', category: 'Dals & Pulses', price: 148, mrp: 175, unit: '1 kg', stockQty: 30 },
    { name: 'Fresh Red Onion', brand: 'Gokak Mandi', category: 'Vegetables', price: 36, mrp: 45, unit: '1 kg', stockQty: 50 },
    { name: 'Fresh Alphonso Mango', brand: 'Ratnagiri', category: 'Fruits', price: 185, mrp: 220, unit: '6 pcs', stockQty: 18 },
  ];

  const batch = writeBatch(db);
  for (const s of samples) {
    const id = makeSafeId('prod');
    batch.set(doc(db, 'products', id), {
      id,
      shopId: shop.id,
      ownerId,
      shopName: clampStr(shop.name, 120),
      name: s.name,
      brand: s.brand,
      category: s.category,
      section: getSectionForCategory(s.category),
      price: s.price,
      mrp: s.mrp,
      unit: s.unit,
      stockQty: s.stockQty,
      stock: true,
      deliveryMins: 10,
      soldCount: 0,
      rating: 4.7,
      image: getCategoryFallbackImage(s.category),
      description: `Fresh ${s.name} sourced directly from ${shop.name}.`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    return samples.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}
