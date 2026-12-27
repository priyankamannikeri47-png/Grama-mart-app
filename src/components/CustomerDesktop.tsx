import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Search,
  Store,
  ShoppingCart,
  Package,
  Heart,
  MapPin,
  Star,
  MessageSquare,
  User,
  ArrowLeft,
  LogOut,
  Plus,
  Minus,
  Trash2,
  Check,
  Tag,
  CreditCard,
  Menu,
  X,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';
import {
  CATEGORY_IMAGES,
  categoryStripItems,
  defaultLocation,
  calculateDistanceKm,
  type Offer,
} from '../data/catalog';
import {
  ORDER_STATUS_STEPS,
  type DbAddress,
  type DbCartItem,
  type DbOffer,
  type DbOrder,
  type DbProduct,
  type DbReview,
  type DbShop,
  type DbShopMessage,
  type DbUserProfile,
  type DbWishlistItem,
  type PaymentMethod,
} from '../types/marketplace';
import {
  addCustomerAddress,
  deleteCustomerAddress,
  getCategoryFallbackImage,
  placeCustomerOrderAtomic,
  sendShopMessage,
  setCartItemQty,
  submitProductReview,
  toggleWishlistItem,
  updateUserProfile,
} from '../lib/marketplaceService';
import { formatFriendlyAuthOrDbError } from '../lib/firebase';
import { GroceryImage } from './GroceryImage';
import { NearbyShopsGoogleMap } from './ShopLocationMap';

type CustomerTab =
  | 'overview'
  | 'browse'
  | 'shops'
  | 'cart'
  | 'orders'
  | 'wishlist'
  | 'addresses'
  | 'reviews'
  | 'messages'
  | 'profile';

interface CustomerDesktopProps {
  profile: DbUserProfile;
  shops: DbShop[];
  products: DbProduct[];
  offers: DbOffer[];
  bundledOffers: Offer[];
  orders: DbOrder[];
  addresses: DbAddress[];
  wishlist: DbWishlistItem[];
  cart: DbCartItem[];
  reviews: DbReview[];
  messages: DbShopMessage[];
  customerLat: number;
  customerLng: number;
  onProfileUpdated: (next: DbUserProfile) => void;
  onBackToStorefront: () => void;
  onSignOut: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

const NAV_ITEMS: { id: CustomerTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'browse', label: 'Browse & Search', icon: Search },
  { id: 'shops', label: 'Nearby Shops', icon: Store },
  { id: 'cart', label: 'Cart & Checkout', icon: ShoppingCart },
  { id: 'orders', label: 'My Orders', icon: Package },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'profile', label: 'Profile', icon: User },
];

export function CustomerDesktop({
  profile,
  shops,
  products,
  offers,
  bundledOffers,
  orders,
  addresses,
  wishlist,
  cart,
  reviews,
  messages,
  customerLat,
  customerLng,
  onProfileUpdated,
  onBackToStorefront,
  onSignOut,
  onShowToast,
}: CustomerDesktopProps) {
  const [tab, setTab] = useState<CustomerTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Browse filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedShopId, setSelectedShopId] = useState('All');

  // Checkout state
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountPct: number; minOrder: number } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Add address form
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    houseNo: '',
    locality: '',
    city: defaultLocation.city,
    pinCode: defaultLocation.pinCode,
    instructions: '',
  });
  const [savingAddr, setSavingAddr] = useState(false);

  // Contact shopkeeper modal/drawer state
  const [contactShop, setContactShop] = useState<DbShop | null>(null);
  const [inquiryText, setInquiryText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // Review form state
  const [reviewProdId, setReviewProdId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: profile.name,
    phone: profile.phone || '',
    address: profile.address || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const shopsWithDistance = useMemo(() => {
    return shops
      .map((s) => ({
        ...s,
        distanceKm: calculateDistanceKm(customerLat, customerLng, s.lat, s.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [shops, customerLat, customerLng]);

  const activeOffers = useMemo(() => {
    const live = offers
      .filter((o) => o.active)
      .map((o) => ({
        id: o.id,
        code: o.code.toUpperCase(),
        title: o.title,
        desc: o.desc || `${o.discountPct}% off at ${o.shopName}`,
        discountPct: o.discountPct,
        minOrder: o.minOrder,
        shopName: o.shopName,
      }));
    const fallbacks = bundledOffers.map((o) => ({
      id: `std-${o.id}`,
      code: o.code.toUpperCase(),
      title: o.title,
      desc: o.desc,
      discountPct: o.discountPct,
      minOrder: o.minOrder,
      shopName: o.shop,
    }));
    const seen = new Set<string>();
    return [...live, ...fallbacks].filter((o) => {
      if (seen.has(o.code)) return false;
      seen.add(o.code);
      return true;
    });
  }, [offers, bundledOffers]);

  const wishlistIds = useMemo(() => new Set(wishlist.map((w) => w.productId)), [wishlist]);

  const cartQtyMap = useMemo(() => {
    const m = new Map<string, number>();
    cart.forEach((c) => m.set(c.productId, c.qty));
    return m;
  }, [cart]);

  const cartCount = useMemo(() => cart.reduce((s, c) => s + c.qty, 0), [cart]);

  const cartDetailed = useMemo(() => {
    return cart
      .map((c) => {
        const prod = products.find((p) => p.id === c.productId);
        return prod ? { ...prod, qty: c.qty } : null;
      })
      .filter((x): x is DbProduct & { qty: number } => Boolean(x));
  }, [cart, products]);

  const cartSubtotal = useMemo(
    () => cartDetailed.reduce((sum, i) => sum + i.price * i.qty, 0),
    [cartDetailed]
  );
  const couponDiscount = useMemo(() => {
    if (!appliedCoupon || cartSubtotal < appliedCoupon.minOrder) return 0;
    return Math.min(Math.round((cartSubtotal * appliedCoupon.discountPct) / 100), 150);
  }, [appliedCoupon, cartSubtotal]);
  const deliveryFee = cartSubtotal === 0 || cartSubtotal >= 199 ? 0 : 19;
  const handlingFee = cartSubtotal === 0 ? 0 : 4;
  const grandTotal = Math.max(0, cartSubtotal - couponDiscount + deliveryFee + handlingFee);

  // Group cart items by shop for clean atomic checkout (each shop receives its own isolated order!)
  const cartShopGroups = useMemo(() => {
    const map = new Map<string, (DbProduct & { qty: number })[]>();
    cartDetailed.forEach((item) => {
      const list = map.get(item.shopId) || [];
      list.push(item);
      map.set(item.shopId, list);
    });
    return Array.from(map.entries()).map(([shopId, items]) => ({
      shopId,
      shop: shopsWithDistance.find((s) => s.id === shopId) || null,
      items,
      subtotal: items.reduce((s, i) => s + i.price * i.qty, 0),
    }));
  }, [cartDetailed, shopsWithDistance]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedShopId !== 'All' && p.shopId !== selectedShopId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shopName.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory, selectedShopId]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Rejected'),
    [orders]
  );

  const handleUpdateCart = async (product: DbProduct, nextQty: number) => {
    if (nextQty > product.stockQty) {
      onShowToast(`Only ${product.stockQty} left in stock for ${product.name}.`);
      return;
    }
    try {
      await setCartItemQty(profile.uid, product.id, nextQty);
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    }
  };

  const handleToggleWishlist = async (product: DbProduct) => {
    const saved = wishlistIds.has(product.id);
    try {
      await toggleWishlistItem(
        profile.uid,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          mrp: product.mrp,
          unit: product.unit,
          image: product.image,
          shopId: product.shopId,
          shopName: product.shopName,
        },
        saved
      );
      onShowToast(saved ? 'Removed from wishlist.' : 'Saved to wishlist.');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    }
  };

  const handleApplyCoupon = (codeRaw: string) => {
    const code = codeRaw.trim().toUpperCase();
    const found = activeOffers.find((o) => o.code === code);
    if (!found) {
      onShowToast('Coupon code not found.');
      return;
    }
    if (cartSubtotal < found.minOrder) {
      onShowToast(`Add ₹${found.minOrder - cartSubtotal} more to use ${found.code}.`);
      return;
    }
    setAppliedCoupon({ code: found.code, discountPct: found.discountPct, minOrder: found.minOrder });
    setCouponInput(found.code);
    onShowToast(`Coupon ${found.code} applied!`);
  };

  const handlePlaceOrders = async () => {
    if (cartShopGroups.length === 0) return;
    const pickedAddr =
      addresses.find((a) => a.id === selectedAddressId) || addresses[0];
    const deliveryAddress = pickedAddr
      ? `${pickedAddr.houseNo}, ${pickedAddr.locality}, ${pickedAddr.city} - ${pickedAddr.pinCode}`
      : profile.address?.trim() || `${defaultLocation.locality}, ${defaultLocation.city} - ${defaultLocation.pinCode}`;

    setPlacingOrder(true);
    try {
      let placedCount = 0;
      for (let i = 0; i < cartShopGroups.length; i++) {
        const grp = cartShopGroups[i];
        if (!grp.shop) continue;
        const shareDiscount = i === 0 ? couponDiscount : 0;
        const shareDelivery = i === 0 ? deliveryFee : 0;
        const shareHandling = i === 0 ? handlingFee : 0;
        const grpTotal = Math.max(0, grp.subtotal - shareDiscount + shareDelivery + shareHandling);

        await placeCustomerOrderAtomic({
          customerId: profile.uid,
          customerName: profile.name,
          customerPhone: profile.phone,
          deliveryAddress,
          shop: grp.shop,
          items: grp.items.map((item) => ({
            productId: item.id,
            name: item.name,
            price: item.price,
            qty: item.qty,
            unit: item.unit,
            image: item.image,
          })),
          productDocs: grp.items,
          subtotal: grp.subtotal,
          couponCode: i === 0 ? appliedCoupon?.code : undefined,
          couponDiscount: shareDiscount,
          deliveryFee: shareDelivery,
          handlingFee: shareHandling,
          total: grpTotal,
          paymentMethod,
          distanceKm: grp.shop.distanceKm,
        });
        placedCount++;
      }
      setAppliedCoupon(null);
      setCouponInput('');
      setTab('orders');
      onShowToast(
        placedCount > 1
          ? `${placedCount} store orders placed! Tracking live.`
          : 'Order placed! Shopkeeper notified in real time.'
      );
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrForm.houseNo.trim() || !addrForm.locality.trim() || !addrForm.pinCode.trim()) {
      onShowToast('Please fill house number, locality, and PIN code.');
      return;
    }
    setSavingAddr(true);
    try {
      const id = await addCustomerAddress(profile.uid, {
        label: addrForm.label.trim() || 'Home',
        houseNo: addrForm.houseNo.trim(),
        locality: addrForm.locality.trim(),
        city: addrForm.city.trim() || defaultLocation.city,
        district: defaultLocation.district,
        state: defaultLocation.state,
        pinCode: addrForm.pinCode.trim(),
        instructions: addrForm.instructions.trim(),
      });
      setSelectedAddressId(id);
      setAddrForm({
        label: 'Home',
        houseNo: '',
        locality: '',
        city: defaultLocation.city,
        pinCode: defaultLocation.pinCode,
        instructions: '',
      });
      onShowToast('Delivery address saved.');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSavingAddr(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactShop || !inquiryText.trim()) return;
    setSendingMsg(true);
    try {
      await sendShopMessage({
        customerId: profile.uid,
        customerName: profile.name,
        customerPhone: profile.phone,
        shop: contactShop,
        message: inquiryText.trim(),
      });
      setInquiryText('');
      setContactShop(null);
      setTab('messages');
      onShowToast(`Message sent to ${contactShop.name}.`);
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === reviewProdId) || products[0];
    if (!prod || !reviewComment.trim()) {
      onShowToast('Please select a product and write a short review.');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitProductReview({
        productId: prod.id,
        productName: prod.name,
        shopId: prod.shopId,
        shopOwnerId: prod.ownerId,
        customerId: profile.uid,
        customerName: profile.name,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewComment('');
      onShowToast('Thank you! Your review has been published.');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileForm.name.trim().length < 2) {
      onShowToast('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfile(profile.uid, {
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        address: profileForm.address.trim(),
      });
      onProfileUpdated({
        ...profile,
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        address: profileForm.address.trim(),
      });
      onShowToast('Profile updated.');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#E5E7EB]">
        <div className="text-[20px] font-extrabold tracking-tight" style={{ fontFamily: "'Poppins', sans-serif" }}>
          <span className="text-[#1F1F1F]">grama</span>
          <span className="text-[#0C831F]">mart</span>
        </div>
        <p className="text-[11px] font-semibold text-[#F97316] uppercase tracking-wider mt-0.5">
          Customer Desktop
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const badge =
            item.id === 'cart' && cartCount > 0
              ? cartCount
              : item.id === 'orders' && activeOrders.length > 0
              ? activeOrders.length
              : item.id === 'wishlist' && wishlist.length > 0
              ? wishlist.length
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-colors ${
                active
                  ? 'bg-[#0C831F] text-white'
                  : 'text-[#374151] hover:bg-[#E8F5E9] hover:text-[#0C831F]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {badge > 0 && (
                <span className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  active ? 'bg-white/25 text-white' : 'bg-[#F97316] text-white'
                }`}>
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E5E7EB] space-y-1.5">
        <button
          type="button"
          onClick={onBackToStorefront}
          className="w-full h-9 px-3 rounded-lg border border-[#D1D5DB] text-[12.5px] font-semibold text-[#1F1F1F] hover:bg-[#F3F4F6] inline-flex items-center justify-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Storefront
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full h-9 px-3 rounded-lg text-[12.5px] font-semibold text-[#6B7280] hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7F4] text-[#1F1F1F] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#E5E7EB] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/40 flex" onClick={() => setMobileMenuOpen(false)}>
          <div className="w-64 bg-white h-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-[#E5E7EB] h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-[#F3F4F6]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[17px] font-bold text-[#1F1F1F] truncate">
                {NAV_ITEMS.find((n) => n.id === tab)?.label}
              </h1>
              <p className="text-[11.5px] text-[#666666] truncate">
                Welcome, {profile.name} · {shops.length} live local stores
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('cart')}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#0C831F] hover:bg-[#096818] text-white text-[12.5px] font-bold transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="tabular-nums">{cartCount}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="bg-[#0C831F] text-white rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-[20px] sm:text-[22px] font-bold">Fresh groceries, synced live from your local stores</h2>
                  <p className="text-[13px] text-white/85 mt-1">
                    Browse real-time stock, apply offers, track every order status step, and chat directly with shopkeepers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('browse')}
                  className="h-10 px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-[13px] font-bold shrink-0"
                >
                  Shop Live Catalog
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  { label: 'Active Orders', value: activeOrders.length, sub: `${orders.length} total orders`, target: 'orders' as CustomerTab },
                  { label: 'Wishlist Items', value: wishlist.length, sub: 'Saved favorites', target: 'wishlist' as CustomerTab },
                  { label: 'Saved Addresses', value: addresses.length, sub: 'Quick checkout', target: 'addresses' as CustomerTab },
                  { label: 'Available Offers', value: activeOffers.length, sub: 'Ready to apply', target: 'cart' as CustomerTab },
                ].map((stat) => (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => setTab(stat.target)}
                    className="text-left bg-white border border-[#E5E7EB] hover:border-[#0C831F] rounded-xl p-4 transition-colors"
                  >
                    <p className="text-[12px] font-medium text-[#666666]">{stat.label}</p>
                    <p className="text-[24px] font-bold text-[#1F1F1F] mt-1 tabular-nums">{stat.value}</p>
                    <p className="text-[11px] font-semibold text-[#0C831F] mt-1">{stat.sub} →</p>
                  </button>
                ))}
              </div>

              {/* Active Orders Preview */}
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[15px] font-bold text-[#1F1F1F]">Recent Orders</h3>
                  <button type="button" onClick={() => setTab('orders')} className="text-[12px] font-bold text-[#0C831F]">
                    View all →
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="text-[13px] text-[#666666] py-6 text-center">
                    You have not placed any orders yet. Start browsing fresh products from nearby shops!
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {orders.slice(0, 4).map((ord) => (
                      <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                        <div>
                          <p className="font-bold text-[#1F1F1F]">{ord.id} · {ord.shopName}</p>
                          <p className="text-[12px] text-[#666666] truncate max-w-md">{ord.itemsSummary}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold tabular-nums">₹{ord.total}</span>
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            ord.status === 'Delivered'
                              ? 'bg-[#E8F5E9] text-[#0C831F]'
                              : ord.status === 'Rejected'
                              ? 'bg-red-50 text-red-600'
                              : 'bg-orange-50 text-[#EA580C]'
                          }`}>
                            {ord.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Active Offers */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {activeOffers.slice(0, 3).map((o) => (
                  <div key={o.id} className="bg-white border border-[#E5E7EB] rounded-xl p-4 space-y-2">
                    <span className="inline-flex items-center gap-1 bg-[#E8F5E9] text-[#0C831F] text-[10.5px] font-bold px-2 py-0.5 rounded">
                      <Tag className="w-3 h-3" /> {o.code}
                    </span>
                    <p className="text-[13.5px] font-bold text-[#1F1F1F]">{o.title}</p>
                    <p className="text-[12px] text-[#666666]">{o.desc}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponInput(o.code);
                        setTab('cart');
                      }}
                      className="text-[12px] font-bold text-[#F97316] hover:underline"
                    >
                      Use in Cart →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BROWSE & SEARCH */}
          {tab === 'browse' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px] flex items-center bg-[#F5F7F5] border border-[#E5E7EB] rounded-xl h-10 px-3">
                  <Search className="w-4 h-4 text-[#666666] mr-2 shrink-0" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search live store products..."
                    className="w-full bg-transparent outline-none text-[13px]"
                  />
                </div>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[#E5E7EB] bg-white text-[12.5px] font-semibold"
                >
                  <option value="All">All Categories</option>
                  {categoryStripItems.filter((c) => c.id !== 'All').map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                  <option value="Rice & Grains">Rice &amp; Grains</option>
                  <option value="Dals & Pulses">Dals &amp; Pulses</option>
                </select>
                <select
                  value={selectedShopId}
                  onChange={(e) => setSelectedShopId(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[#E5E7EB] bg-white text-[12.5px] font-semibold"
                >
                  <option value="All">All Nearby Shops</option>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center space-y-2">
                  <Package className="w-8 h-8 text-[#9CA3AF] mx-auto" />
                  <p className="text-[15px] font-bold text-[#1F1F1F]">No live products found</p>
                  <p className="text-[13px] text-[#666666]">
                    {products.length === 0
                      ? 'Once a shopkeeper registers and adds products in their Shopkeeper Desktop, they appear here immediately in real time.'
                      : 'Try clearing your search or category filter.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredProducts.map((p) => {
                    const qty = cartQtyMap.get(p.id) || 0;
                    const wished = wishlistIds.has(p.id);
                    const inStock = p.stock && p.stockQty > 0;
                    return (
                      <div key={p.id} className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col">
                        <div className="h-40 bg-[#F7F9F7] relative">
                          <GroceryImage
                            src={p.image || getCategoryFallbackImage(p.category)}
                            fallbackSrc={getCategoryFallbackImage(p.category)}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleToggleWishlist(p)}
                            aria-label={wished ? `Remove ${p.name} from wishlist` : `Add ${p.name} to wishlist`}
                            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white shadow flex items-center justify-center"
                          >
                            <Heart className={`w-4 h-4 ${wished ? 'fill-[#F97316] text-[#F97316]' : 'text-[#666666]'}`} />
                          </button>
                          <span className={`absolute bottom-2 left-2 text-[10.5px] font-bold px-2 py-0.5 rounded ${
                            inStock ? 'bg-[#E8F5E9] text-[#0C831F]' : 'bg-red-50 text-red-600'
                          }`}>
                            {inStock ? `${p.stockQty} in stock` : 'Out of stock'}
                          </span>
                        </div>

                        <div className="p-3.5 flex flex-col flex-1">
                          <p className="text-[11px] font-semibold text-[#0C831F] truncate">{p.shopName}</p>
                          <h3 className="text-[14px] font-bold text-[#1F1F1F] line-clamp-1 mt-0.5">{p.name}</h3>
                          <p className="text-[11.5px] text-[#666666]">{p.unit} · {p.category}</p>

                          <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[15px] font-bold text-[#1F1F1F] tabular-nums">₹{p.price}</span>
                              {p.mrp > p.price && (
                                <span className="text-[11.5px] text-[#9CA3AF] line-through ml-1.5 tabular-nums">₹{p.mrp}</span>
                              )}
                            </div>

                            {qty === 0 ? (
                              <button
                                type="button"
                                disabled={!inStock}
                                onClick={() => handleUpdateCart(p, 1)}
                                className="h-8 px-3 rounded-lg bg-[#0C831F] hover:bg-[#096818] disabled:bg-gray-200 disabled:text-gray-500 text-white text-[12px] font-bold"
                              >
                                Add
                              </button>
                            ) : (
                              <div className="h-8 rounded-lg bg-[#0C831F] text-white flex items-center">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCart(p, qty - 1)}
                                  className="w-7 h-full flex items-center justify-center hover:bg-[#096818] rounded-l-lg"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-[12px] font-bold w-6 text-center tabular-nums">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCart(p, qty + 1)}
                                  className="w-7 h-full flex items-center justify-center hover:bg-[#096818] rounded-r-lg"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* NEARBY SHOPS + GOOGLE MAPS */}
          {tab === 'shops' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#1F1F1F]">Nearby Stores on Google Maps</h2>
                    <p className="text-[12px] text-[#666666]">Orange pin = your area · Green pin = open store · Grey pin = closed</p>
                  </div>
                </div>
                <NearbyShopsGoogleMap
                  shops={shopsWithDistance}
                  customerLat={customerLat}
                  customerLng={customerLng}
                  onSelectShop={(shop) => {
                    setSelectedShopId(shop.id);
                    setTab('browse');
                  }}
                  heightClass="h-[340px]"
                />
              </div>

              {shopsWithDistance.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-[13px] text-[#666666]">
                  No registered grocery stores yet. Shopkeepers can register from the Sign-In portal.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shopsWithDistance.map((s) => (
                    <div key={s.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex gap-4">
                      <GroceryImage
                        src={s.image || CATEGORY_IMAGES.grains}
                        fallbackSrc={CATEGORY_IMAGES.grains}
                        alt={s.name}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-[#F3F4F6]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[14.5px] font-bold text-[#1F1F1F] truncate">{s.name}</h3>
                          <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            s.isOpen ? 'bg-[#E8F5E9] text-[#0C831F]' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {s.isOpen ? 'Open' : 'Closed'}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#666666] mt-0.5 truncate">{s.address}</p>
                        <p className="text-[11.5px] text-[#555555] mt-1 flex items-center gap-2">
                          <span className="tabular-nums font-semibold text-[#0C831F]">{s.distanceKm} km away</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {s.hours || '7 AM – 10 PM'}</span>
                        </p>
                        <div className="flex flex-wrap gap-2 mt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedShopId(s.id);
                              setTab('browse');
                            }}
                            className="h-8 px-3 rounded-lg bg-[#0C831F] text-white text-[12px] font-bold"
                          >
                            View Products
                          </button>
                          <button
                            type="button"
                            onClick={() => setContactShop(s)}
                            className="h-8 px-3 rounded-lg border border-[#F97316] text-[#F97316] hover:bg-orange-50 text-[12px] font-bold inline-flex items-center gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> Contact Shop
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* CART & CHECKOUT */}
          {tab === 'cart' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
              <div className="lg:col-span-2 space-y-4">
                {cartDetailed.length === 0 ? (
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center space-y-3">
                    <ShoppingCart className="w-8 h-8 text-[#9CA3AF] mx-auto" />
                    <p className="text-[15px] font-bold text-[#1F1F1F]">Your synced cart is empty</p>
                    <button
                      type="button"
                      onClick={() => setTab('browse')}
                      className="h-10 px-5 rounded-xl bg-[#0C831F] text-white text-[13px] font-bold"
                    >
                      Browse Products
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="bg-white border border-[#E5E7EB] rounded-2xl divide-y divide-[#F1F5F9]">
                      {cartDetailed.map((item) => (
                        <div key={item.id} className="p-4 flex items-center gap-3">
                          <GroceryImage
                            src={item.image || getCategoryFallbackImage(item.category)}
                            fallbackSrc={getCategoryFallbackImage(item.category)}
                            alt={item.name}
                            className="w-16 h-16 rounded-xl object-cover bg-[#F3F4F6] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-[13.5px] font-bold text-[#1F1F1F] truncate">{item.name}</p>
                            <p className="text-[11.5px] text-[#666666]">{item.unit} · {item.shopName}</p>
                            <p className="text-[13px] font-bold text-[#0C831F] mt-0.5 tabular-nums">₹{item.price * item.qty}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="h-8 rounded-lg bg-[#0C831F] text-white flex items-center">
                              <button
                                type="button"
                                onClick={() => handleUpdateCart(item, item.qty - 1)}
                                className="w-7 h-full flex items-center justify-center rounded-l-lg hover:bg-[#096818]"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-[12px] font-bold tabular-nums">{item.qty}</span>
                              <button
                                type="button"
                                onClick={() => handleUpdateCart(item, item.qty + 1)}
                                className="w-7 h-full flex items-center justify-center rounded-r-lg hover:bg-[#096818]"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleUpdateCart(item, 0)}
                              aria-label={`Remove ${item.name}`}
                              className="p-1.5 text-[#888888] hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[14px] font-bold text-[#1F1F1F]">Select Delivery Address</h3>
                        <button type="button" onClick={() => setTab('addresses')} className="text-[12px] font-bold text-[#0C831F]">
                          + Manage Addresses
                        </button>
                      </div>
                      {addresses.length === 0 ? (
                        <p className="text-[12.5px] text-[#666666]">
                          Using profile address: <span className="font-semibold text-[#1F1F1F]">{profile.address || `${defaultLocation.locality}, ${defaultLocation.city} - ${defaultLocation.pinCode}`}</span>
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {addresses.map((a) => {
                            const selected = (selectedAddressId || addresses[0].id) === a.id;
                            return (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => setSelectedAddressId(a.id)}
                                className={`text-left p-3 rounded-xl border ${
                                  selected ? 'border-[#0C831F] bg-[#E8F5E9]/60' : 'border-[#E5E7EB]'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[12.5px] font-bold">{a.label}</span>
                                  {selected && <Check className="w-4 h-4 text-[#0C831F]" />}
                                </div>
                                <p className="text-[11.5px] text-[#666666] mt-0.5">{a.houseNo}, {a.locality}, {a.city} - {a.pinCode}</p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-4">
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-[13.5px] font-bold text-[#1F1F1F]">Apply Coupon</h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Enter coupon code"
                      className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-[#D1D5DB] text-[12.5px] uppercase outline-none focus:border-[#0C831F]"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon(couponInput)}
                      className="h-9 px-3.5 rounded-lg bg-[#0C831F] text-white text-[12px] font-bold"
                    >
                      Apply
                    </button>
                  </div>
                  {appliedCoupon && (
                    <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#0C831F]">
                      <span>{appliedCoupon.code} applied (-₹{couponDiscount})</span>
                      <button type="button" onClick={() => setAppliedCoupon(null)} className="text-red-600">Remove</button>
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5 text-[13px]">
                  <h3 className="text-[14px] font-bold text-[#1F1F1F]">Order Summary</h3>
                  <div className="flex justify-between text-[#555555]">
                    <span>Items total</span>
                    <span className="tabular-nums">₹{cartSubtotal}</span>
                  </div>
                  <div className="flex justify-between text-[#555555]">
                    <span>Delivery fee</span>
                    <span className={deliveryFee === 0 ? 'text-[#0C831F] font-semibold' : 'tabular-nums'}>
                      {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#555555]">
                    <span>Handling fee</span>
                    <span className="tabular-nums">₹{handlingFee}</span>
                  </div>
                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-[#0C831F] font-semibold">
                      <span>Coupon discount</span>
                      <span className="tabular-nums">-₹{couponDiscount}</span>
                    </div>
                  )}
                  <div className="pt-2.5 border-t border-[#E5E7EB] flex justify-between text-[15px] font-bold">
                    <span>Total Payable</span>
                    <span className="tabular-nums">₹{grandTotal}</span>
                  </div>

                  <div className="pt-2">
                    <p className="text-[12px] font-semibold text-[#555555] mb-2 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-[#0C831F]" /> Payment Method
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(['Cash on Delivery', 'UPI', 'Card', 'Online Payment'] as PaymentMethod[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`py-2 px-2 rounded-lg border text-[11.5px] font-semibold transition-colors ${
                            paymentMethod === m
                              ? 'border-[#0C831F] bg-[#E8F5E9] text-[#0C831F]'
                              : 'border-[#E5E7EB] text-[#555555]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={cartShopGroups.length === 0 || placingOrder}
                    onClick={handlePlaceOrders}
                    className="w-full h-11 mt-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {placingOrder && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{placingOrder ? 'Placing Order...' : `Place Order (₹${grandTotal})`}</span>
                  </button>
                  {cartShopGroups.length > 1 && (
                    <p className="text-[11px] text-[#666666] text-center">
                      Items from {cartShopGroups.length} shops will create separate live orders for each store.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MY ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center space-y-2">
                  <Package className="w-8 h-8 text-[#9CA3AF] mx-auto" />
                  <p className="text-[15px] font-bold">No orders yet</p>
                  <p className="text-[13px] text-[#666666]">Orders placed from live stores appear here with real-time status updates.</p>
                </div>
              ) : (
                orders.map((ord) => {
                  const stepIdx = ORDER_STATUS_STEPS.indexOf(ord.status);
                  const rejected = ord.status === 'Rejected';
                  return (
                    <div key={ord.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[14.5px] font-bold text-[#1F1F1F]">{ord.id}</span>
                            <span className="text-[11.5px] text-[#666666]">{ord.dateLabel || ''}</span>
                          </div>
                          <p className="text-[12.5px] font-semibold text-[#0C831F] mt-0.5">{ord.shopName}</p>
                        </div>
                        <div className="text-right">
                          <span className={`inline-flex items-center gap-1 text-[11.5px] font-bold px-2.5 py-0.5 rounded-full ${
                            rejected
                              ? 'bg-red-50 text-red-600'
                              : ord.status === 'Delivered'
                              ? 'bg-[#E8F5E9] text-[#0C831F]'
                              : 'bg-orange-50 text-[#EA580C]'
                          }`}>
                            {rejected ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            {ord.status}
                          </span>
                          <p className="text-[15px] font-bold text-[#1F1F1F] mt-1 tabular-nums">₹{ord.total}</p>
                        </div>
                      </div>

                      <p className="text-[13px] text-[#333333]">{ord.itemsSummary}</p>
                      <p className="text-[12px] text-[#666666]">
                        {ord.paymentMethod} ({ord.paymentStatus}) · Deliver to: {ord.deliveryAddress}
                      </p>

                      {rejected ? (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12.5px]">
                          Order rejected by shopkeeper{ord.rejectionReason ? `: ${ord.rejectionReason}` : '.'}
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                          {ORDER_STATUS_STEPS.map((st, idx) => {
                            const done = stepIdx >= idx;
                            return (
                              <div key={st} className="text-center">
                                <div className={`h-2 rounded-full mb-1.5 ${done ? 'bg-[#0C831F]' : 'bg-[#E5E7EB]'}`} />
                                <p className={`text-[10.5px] leading-tight ${done ? 'font-bold text-[#0C831F]' : 'text-[#9CA3AF]'}`}>
                                  {st}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* WISHLIST */}
          {tab === 'wishlist' && (
            <div>
              {wishlist.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center text-[13.5px] text-[#666666]">
                  No wishlist items yet. Tap the heart icon on any product in Browse &amp; Search.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {wishlist.map((w) => {
                    const liveProd = products.find((p) => p.id === w.productId);
                    return (
                      <div key={w.productId} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex gap-3 items-center">
                        <GroceryImage
                          src={liveProd?.image || w.image || CATEGORY_IMAGES.vegetables}
                          fallbackSrc={CATEGORY_IMAGES.vegetables}
                          alt={w.name}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#F3F4F6]"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-[13.5px] font-bold text-[#1F1F1F] truncate">{liveProd?.name || w.name}</p>
                          <p className="text-[11.5px] text-[#666666] truncate">{liveProd?.shopName || w.shopName || 'Local Store'}</p>
                          <p className="text-[13.5px] font-bold text-[#0C831F] mt-0.5 tabular-nums">₹{liveProd?.price ?? w.price}</p>
                          <div className="flex gap-2 mt-2">
                            {liveProd && (
                              <button
                                type="button"
                                onClick={() => {
                                  handleUpdateCart(liveProd, (cartQtyMap.get(liveProd.id) || 0) + 1);
                                  onShowToast(`Added ${liveProd.name} to cart.`);
                                }}
                                className="h-7 px-2.5 rounded-lg bg-[#0C831F] text-white text-[11px] font-bold"
                              >
                                Move to Cart
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                toggleWishlistItem(profile.uid, { productId: w.productId, name: w.name, price: w.price, mrp: w.mrp }, true)
                              }
                              className="h-7 px-2 rounded-lg border border-[#E5E7EB] text-[11px] font-semibold text-[#666666] hover:text-red-600"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ADDRESSES */}
          {tab === 'addresses' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <form onSubmit={handleSaveAddress} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3.5">
                <h2 className="text-[15px] font-bold text-[#1F1F1F]">Add Delivery Address</h2>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    placeholder="Label (Home / Work)"
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="text"
                    required
                    value={addrForm.pinCode}
                    onChange={(e) => setAddrForm({ ...addrForm, pinCode: e.target.value })}
                    placeholder="PIN Code"
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={addrForm.houseNo}
                  onChange={(e) => setAddrForm({ ...addrForm, houseNo: e.target.value })}
                  placeholder="House / Flat / Building No."
                  className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={addrForm.locality}
                    onChange={(e) => setAddrForm({ ...addrForm, locality: e.target.value })}
                    placeholder="Area / Locality"
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="text"
                    required
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    placeholder="City"
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <input
                  type="text"
                  value={addrForm.instructions}
                  onChange={(e) => setAddrForm({ ...addrForm, instructions: e.target.value })}
                  placeholder="Delivery landmark / instructions (optional)"
                  className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                />
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="w-full h-10 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold"
                >
                  {savingAddr ? 'Saving...' : 'Save Address'}
                </button>
              </form>

              <div className="space-y-3">
                {addresses.length === 0 ? (
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-[13px] text-[#666666]">
                    No saved delivery addresses yet.
                  </div>
                ) : (
                  addresses.map((a) => (
                    <div key={a.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block text-[11px] font-bold bg-[#E8F5E9] text-[#0C831F] px-2 py-0.5 rounded">
                          {a.label}
                        </span>
                        <p className="text-[13.5px] font-semibold text-[#1F1F1F] mt-1.5">{a.houseNo}, {a.locality}</p>
                        <p className="text-[12px] text-[#666666]">{a.city} - {a.pinCode}</p>
                        {a.instructions && <p className="text-[11.5px] text-[#888888] mt-1">{a.instructions}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCustomerAddress(profile.uid, a.id)}
                        aria-label={`Delete ${a.label}`}
                        className="p-1.5 text-[#888888] hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {tab === 'reviews' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <form onSubmit={handleSubmitReview} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3.5">
                <h2 className="text-[15px] font-bold text-[#1F1F1F]">Submit Product Rating &amp; Review</h2>
                {products.length === 0 ? (
                  <p className="text-[12.5px] text-[#666666]">Reviews unlock once products are listed by local stores.</p>
                ) : (
                  <>
                    <select
                      value={reviewProdId || products[0].id}
                      onChange={(e) => setReviewProdId(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — {p.shopName}</option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="p-1"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star className={`w-6 h-6 ${star <= reviewRating ? 'fill-[#F97316] text-[#F97316]' : 'text-[#D1D5DB]'}`} />
                        </button>
                      ))}
                      <span className="text-[12.5px] font-semibold text-[#555555] ml-2">{reviewRating}/5</span>
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share freshness, packaging, or delivery experience..."
                      className="w-full p-3 rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="w-full h-10 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold"
                    >
                      {submittingReview ? 'Submitting...' : 'Submit Review'}
                    </button>
                  </>
                )}
              </form>

              <div className="space-y-3">
                <h2 className="text-[15px] font-bold text-[#1F1F1F]">Community Reviews ({reviews.length})</h2>
                {reviews.length === 0 ? (
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-[13px] text-[#666666]">
                    No reviews yet. Be the first to review a local product!
                  </div>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13.5px] font-bold text-[#1F1F1F]">{r.productName || 'Product'}</p>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold bg-[#E8F5E9] text-[#0C831F] px-2 py-0.5 rounded">
                          <Star className="w-3 h-3 fill-[#0C831F]" /> {r.rating}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#444444]">{r.comment}</p>
                      <p className="text-[11px] text-[#888888]">By {r.customerName}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* MESSAGES */}
          {tab === 'messages' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-bold text-[#1F1F1F]">Shopkeeper Conversations</h2>
                {shops.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setContactShop(shops[0])}
                    className="h-9 px-3.5 rounded-lg bg-[#0C831F] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> New Message
                  </button>
                )}
              </div>
              {messages.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-[13px] text-[#666666]">
                  No inquiries sent yet. Open Nearby Shops to message any store directly.
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((m) => (
                    <div key={m.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[13.5px] font-bold text-[#1F1F1F]">{m.shopName}</span>
                        <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                          m.status === 'Replied' ? 'bg-[#E8F5E9] text-[#0C831F]' : 'bg-orange-50 text-[#EA580C]'
                        }`}>
                          {m.status}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#333333] bg-[#F8FAFC] p-3 rounded-xl">{m.message}</p>
                      {m.reply && (
                        <div className="bg-[#E8F5E9]/70 border border-[#C8E6C9] p-3 rounded-xl">
                          <p className="text-[11px] font-bold text-[#0C831F] mb-0.5">Shop Reply</p>
                          <p className="text-[13px] text-[#1F1F1F]">{m.reply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROFILE */}
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 max-w-xl space-y-4">
              <h2 className="text-[16px] font-bold text-[#1F1F1F]">Customer Profile</h2>
              <div>
                <label className="block text-[12px] font-semibold text-[#555555] mb-1">Email</label>
                <input type="email" value={profile.email} disabled className="w-full h-10 px-3 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] text-[13px] text-[#666666]" />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#555555] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#555555] mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#555555] mb-1">Default Delivery Address</label>
                <textarea
                  rows={2}
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  className="w-full p-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 px-5 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Contact Shopkeeper Modal */}
      {contactShop && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setContactShop(null)}
        >
          <form
            onSubmit={handleSendMessage}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#1F1F1F]">Contact Shopkeeper</h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setContactShop(null)}
                className="p-1 text-[#666666]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <select
              value={contactShop.id}
              onChange={(e) => {
                const found = shops.find((s) => s.id === e.target.value);
                if (found) setContactShop(found);
              }}
              className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
            >
              {shops.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.area})</option>
              ))}
            </select>
            <textarea
              rows={4}
              required
              value={inquiryText}
              onChange={(e) => setInquiryText(e.target.value)}
              placeholder="Ask about item availability, bulk order, or delivery timing..."
              className="w-full p-3 rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
            />
            <button
              type="submit"
              disabled={sendingMsg}
              className="w-full h-10 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              {sendingMsg ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
