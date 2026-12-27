import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Tag,
  BarChart3,
  Star,
  MessageSquare,
  Store,
  ArrowLeft,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Menu,
  MapPin,
  Loader2,
  Sparkles,
  Power,
  Send,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { categoryStripItems, defaultLocation } from '../data/catalog';
import {
  type DbOffer,
  type DbOrder,
  type DbProduct,
  type DbReview,
  type DbShop,
  type DbShopMessage,
  type DbUserProfile,
  type OrderStatus,
} from '../types/marketplace';
import {
  createOffer,
  createOrUpdateShop,
  createProduct,
  deleteOffer,
  deleteProduct,
  getCategoryFallbackImage,
  replyToShopMessage,
  seedStarterProductsForShop,
  toggleOfferActive,
  toggleShopOpenStatus,
  updateOrderStatus,
  updateProduct,
  updateUserProfile,
} from '../lib/marketplaceService';
import { formatFriendlyAuthOrDbError } from '../lib/firebase';
import { GroceryImage } from './GroceryImage';
import { ShopLocationPicker } from './ShopLocationMap';

type ShopTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'offers'
  | 'sales'
  | 'reviews'
  | 'messages'
  | 'shop';

interface ShopkeeperDesktopProps {
  profile: DbUserProfile;
  shop: DbShop | null;
  products: DbProduct[];
  offers: DbOffer[];
  orders: DbOrder[];
  reviews: DbReview[];
  messages: DbShopMessage[];
  onProfileUpdated: (next: DbUserProfile) => void;
  onBackToStorefront: () => void;
  onSignOut: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

const SHOP_NAV: { id: ShopTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'offers', label: 'Offers & Discounts', icon: Tag },
  { id: 'sales', label: 'Sales Reports', icon: BarChart3 },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'messages', label: 'Customer Chat', icon: MessageSquare },
  { id: 'shop', label: 'Shop Profile & Map', icon: Store },
];

export function ShopkeeperDesktop({
  profile,
  shop,
  products,
  offers,
  orders,
  reviews,
  messages,
  onProfileUpdated,
  onBackToStorefront,
  onSignOut,
  onShowToast,
}: ShopkeeperDesktopProps) {
  const [tab, setTab] = useState<ShopTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Products state
  const [prodSearch, setProdSearch] = useState('');
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    brand: 'Local Fresh',
    category: 'Vegetables',
    price: '',
    mrp: '',
    unit: '1 kg',
    stockQty: '25',
    image: '',
    description: '',
  });
  const [savingProd, setSavingProd] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Offers state
  const [offerForm, setOfferForm] = useState({
    code: '',
    title: '',
    desc: '',
    category: 'All Categories',
    discountPct: '10',
    minOrder: '199',
    validTill: '2026-12-31',
  });
  const [savingOffer, setSavingOffer] = useState(false);

  // Sales chart period
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  // Order rejection prompt
  const [rejectOrderId, setRejectOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Shop profile / setup form
  const [shopForm, setShopForm] = useState({
    name: shop?.name || '',
    ownerName: shop?.ownerName || profile.name,
    phone: shop?.phone || profile.phone || '',
    area: shop?.area || 'Tilakwadi',
    address: shop?.address || profile.address || '',
    city: shop?.city || defaultLocation.city,
    pinCode: shop?.pinCode || defaultLocation.pinCode,
    hours: shop?.hours || '7:00 AM – 10:00 PM',
    maxDeliveryRadiusKm: shop?.maxDeliveryRadiusKm ?? 8,
    lat: shop?.lat ?? defaultLocation.lat,
    lng: shop?.lng ?? defaultLocation.lng,
    isOpen: shop?.isOpen ?? true,
  });
  const [savingShop, setSavingShop] = useState(false);

  // Isolate strictly to this shopkeeper's data
  const myProducts = useMemo(
    () => products.filter((p) => p.ownerId === profile.uid),
    [products, profile.uid]
  );
  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return myProducts;
    return myProducts.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [myProducts, prodSearch]);

  const myOffers = useMemo(
    () => offers.filter((o) => o.ownerId === profile.uid),
    [offers, profile.uid]
  );
  const myReviews = useMemo(
    () => reviews.filter((r) => r.shopOwnerId === profile.uid),
    [reviews, profile.uid]
  );

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === 'Pending'),
    [orders]
  );
  const totalSales = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Rejected')
        .reduce((sum, o) => sum + o.total, 0),
    [orders]
  );
  const deliveredEarnings = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'Delivered')
        .reduce((sum, o) => sum + o.total, 0),
    [orders]
  );

  // Sales report series built from real Firestore orders
  const salesChartData = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'Rejected');
    if (reportPeriod === 'daily') {
      const buckets = new Map<string, { label: string; sales: number; orders: number }>();
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        buckets.set(key, { label: key, sales: 0, orders: 0 });
      }
      validOrders.forEach((o) => {
        const dt = o.createdAt?.toDate?.();
        const key = dt
          ? dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
          : o.dateLabel || '';
        const entry = buckets.get(key);
        if (entry) {
          entry.sales += o.total;
          entry.orders += 1;
        }
      });
      return Array.from(buckets.values());
    }
    if (reportPeriod === 'weekly') {
      const labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      const arr = labels.map((label) => ({ label, sales: 0, orders: 0 }));
      validOrders.forEach((o) => {
        const dt = o.createdAt?.toDate?.() || new Date();
        const diffDays = Math.floor((Date.now() - dt.getTime()) / 86_400_000);
        const idx = diffDays < 7 ? 3 : diffDays < 14 ? 2 : diffDays < 21 ? 1 : 0;
        arr[idx].sales += o.total;
        arr[idx].orders += 1;
      });
      return arr;
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const nowMonth = new Date().getMonth();
    const last6 = Array.from({ length: 6 }, (_, i) => {
      const mIdx = (nowMonth - 5 + i + 12) % 12;
      return { monthIdx: mIdx, label: months[mIdx], sales: 0, orders: 0 };
    });
    validOrders.forEach((o) => {
      const dt = o.createdAt?.toDate?.() || new Date();
      const bucket = last6.find((b) => b.monthIdx === dt.getMonth());
      if (bucket) {
        bucket.sales += o.total;
        bucket.orders += 1;
      }
    });
    return last6;
  }, [orders, reportPeriod]);

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (shopForm.name.trim().length < 2 || shopForm.address.trim().length < 5) {
      onShowToast('Please enter a valid shop name and full address.');
      return;
    }
    setSavingShop(true);
    try {
      const shopId = await createOrUpdateShop(profile.uid, {
        id: shop?.id,
        name: shopForm.name.trim(),
        ownerName: shopForm.ownerName.trim() || profile.name,
        phone: shopForm.phone.trim(),
        area: shopForm.area.trim() || 'Main Market',
        address: shopForm.address.trim(),
        city: shopForm.city.trim() || defaultLocation.city,
        district: defaultLocation.district,
        state: defaultLocation.state,
        pinCode: shopForm.pinCode.trim() || defaultLocation.pinCode,
        lat: shopForm.lat,
        lng: shopForm.lng,
        maxDeliveryRadiusKm: shopForm.maxDeliveryRadiusKm,
        hours: shopForm.hours.trim() || '7:00 AM – 10:00 PM',
        deliveryTime: shop?.deliveryTime || '10–15 mins',
        image: shop?.image,
        isOpen: shopForm.isOpen,
      });
      if (!profile.shopId) {
        await updateUserProfile(profile.uid, { shopId });
        onProfileUpdated({ ...profile, shopId });
      }
      onShowToast(shop ? 'Shop profile & map pin updated!' : 'Store created! You can now add products.');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSavingShop(false);
    }
  };

  const resetProdForm = () => {
    setEditingProdId(null);
    setProdForm({
      name: '',
      brand: 'Local Fresh',
      category: 'Vegetables',
      price: '',
      mrp: '',
      unit: '1 kg',
      stockQty: '25',
      image: '',
      description: '',
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop) return;
    if (!prodForm.name.trim() || !prodForm.price) {
      onShowToast('Product name and price are required.');
      return;
    }
    setSavingProd(true);
    try {
      if (editingProdId) {
        const existing = myProducts.find((p) => p.id === editingProdId);
        await updateProduct(
          editingProdId,
          {
            name: prodForm.name.trim(),
            brand: prodForm.brand.trim(),
            category: prodForm.category,
            price: Number(prodForm.price),
            mrp: Number(prodForm.mrp) || Number(prodForm.price),
            unit: prodForm.unit.trim(),
            stockQty: Number(prodForm.stockQty) || 0,
            image: prodForm.image.trim() || undefined,
            description: prodForm.description.trim(),
          },
          existing
        );
        onShowToast('Product updated live.');
      } else {
        await createProduct(profile.uid, shop, {
          name: prodForm.name.trim(),
          brand: prodForm.brand.trim(),
          category: prodForm.category,
          price: Number(prodForm.price),
          mrp: Number(prodForm.mrp) || Math.round(Number(prodForm.price) * 1.15),
          unit: prodForm.unit.trim() || '1 kg',
          stockQty: Number(prodForm.stockQty) || 25,
          image: prodForm.image.trim() || undefined,
          description: prodForm.description.trim(),
        });
        onShowToast('Product added and visible to customers in real time.');
      }
      resetProdForm();
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSavingProd(false);
    }
  };

  const handleSeedStarter = async () => {
    if (!shop || myProducts.length > 0) return;
    setSeeding(true);
    try {
      const count = await seedStarterProductsForShop(profile.uid, shop);
      onShowToast(`Added ${count} starter grocery products to your shop!`);
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !offerForm.code.trim() || !offerForm.title.trim()) {
      onShowToast('Please enter coupon code and offer title.');
      return;
    }
    setSavingOffer(true);
    try {
      await createOffer(profile.uid, shop, {
        code: offerForm.code.trim(),
        title: offerForm.title.trim(),
        desc: offerForm.desc.trim(),
        category: offerForm.category,
        discountPct: Number(offerForm.discountPct) || 10,
        minOrder: Number(offerForm.minOrder) || 199,
        validTill: offerForm.validTill,
      });
      setOfferForm({ code: '', title: '', desc: '', category: 'All Categories', discountPct: '10', minOrder: '199', validTill: '2026-12-31' });
      onShowToast('Discount offer published live!');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    } finally {
      setSavingOffer(false);
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus, reason?: string) => {
    try {
      await updateOrderStatus(orderId, nextStatus, reason);
      onShowToast(`Order ${orderId} marked as ${nextStatus}.`);
      setRejectOrderId(null);
      setRejectReason('');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    }
  };

  const handleReplySubmit = async (messageId: string) => {
    const reply = (replyDrafts[messageId] || '').trim();
    if (!reply) return;
    try {
      await replyToShopMessage(messageId, reply);
      setReplyDrafts((prev) => ({ ...prev, [messageId]: '' }));
      onShowToast('Reply sent to customer.');
    } catch (err) {
      onShowToast(formatFriendlyAuthOrDbError(err));
    }
  };

  // First-time onboarding if shopkeeper has no shop document yet
  if (!shop) {
    return (
      <div className="min-h-screen bg-[#F4F7F4] p-4 sm:p-8 flex items-center justify-center">
        <form onSubmit={handleSaveShop} className="bg-white border border-[#E5E7EB] rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-bold text-[#1F1F1F]">Set Up Your Grocery Store</h1>
              <p className="text-[13px] text-[#666666] mt-1">
                Pin your store on Google Maps and enter shop details to open your Shopkeeper Desktop.
              </p>
            </div>
            <button type="button" onClick={onSignOut} className="text-[12px] font-semibold text-[#666666] hover:text-red-600">
              Sign Out
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <input
              type="text"
              required
              value={shopForm.name}
              onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
              placeholder="Shop Name *"
              className="sm:col-span-2 h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
            />
            <input
              type="text"
              required
              value={shopForm.area}
              onChange={(e) => setShopForm({ ...shopForm, area: e.target.value })}
              placeholder="Area / Locality *"
              className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
            />
            <input
              type="text"
              required
              value={shopForm.city}
              onChange={(e) => setShopForm({ ...shopForm, city: e.target.value })}
              placeholder="City *"
              className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
            />
            <input
              type="text"
              required
              value={shopForm.address}
              onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
              placeholder="Full Shop Address *"
              className="sm:col-span-2 h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
            />
          </div>
          <div>
            <p className="text-[12px] font-semibold text-[#444444] mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#F97316]" /> Click or drag pin to locate your store
            </p>
            <ShopLocationPicker
              lat={shopForm.lat}
              lng={shopForm.lng}
              shopName={shopForm.name || 'Your Store'}
              onSelectLocation={(coords) => setShopForm((prev) => ({ ...prev, lat: coords.lat, lng: coords.lng }))}
              heightClass="h-[260px]"
            />
          </div>
          <button
            type="submit"
            disabled={savingShop}
            className="w-full h-11 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[14px] font-bold"
          >
            {savingShop ? 'Creating Store...' : 'Launch Shopkeeper Desktop'}
          </button>
        </form>
      </div>
    );
  }

  const renderSidebar = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#E5E7EB]">
        <div className="text-[20px] font-extrabold tracking-tight" style={{ fontFamily: "'Poppins', sans-serif" }}>
          <span className="text-[#1F1F1F]">grama</span>
          <span className="text-[#0C831F]">mart</span>
        </div>
        <p className="text-[11px] font-semibold text-[#F97316] uppercase tracking-wider mt-0.5 truncate">
          Shopkeeper · {shop.name}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {SHOP_NAV.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const badge =
            item.id === 'orders' && pendingOrders.length > 0
              ? pendingOrders.length
              : item.id === 'messages'
              ? messages.filter((m) => m.status === 'Open').length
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
          <ArrowLeft className="w-3.5 h-3.5" /> View Storefront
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
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#E5E7EB] sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/40 flex" onClick={() => setMobileMenuOpen(false)}>
          <div className="w-64 bg-white h-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {renderSidebar()}
          </div>
        </div>
      )}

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
                {SHOP_NAV.find((n) => n.id === tab)?.label}
              </h1>
              <p className="text-[11.5px] text-[#666666] truncate">{shop.name} · {shop.area}, {shop.city}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleShopOpenStatus(shop.id, !shop.isOpen)}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12px] font-bold shrink-0 transition-colors ${
              shop.isOpen
                ? 'bg-[#E8F5E9] text-[#0C831F] hover:bg-[#DCFCE7]'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{shop.isOpen ? 'Store Open' : 'Store Closed'}</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-5">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  { label: 'Total Products', value: myProducts.length, sub: `${myProducts.filter((p) => p.stock && p.stockQty > 0).length} in stock` },
                  { label: 'Total Orders', value: orders.length, sub: `${pendingOrders.length} pending action` },
                  { label: 'Total Sales', value: `₹${totalSales}`, sub: 'Excluding rejected' },
                  { label: 'Delivered Earnings', value: `₹${deliveredEarnings}`, sub: 'Completed orders' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
                    <p className="text-[12px] font-medium text-[#666666]">{stat.label}</p>
                    <p className="text-[24px] font-bold text-[#1F1F1F] mt-1 tabular-nums">{stat.value}</p>
                    <p className="text-[11px] font-semibold text-[#0C831F] mt-1">{stat.sub}</p>
                  </div>
                ))}
              </div>

              {myProducts.length === 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-[15px] font-bold text-[#1F1F1F] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#F97316]" /> Quick-start your catalog
                    </h2>
                    <p className="text-[12.5px] text-[#555555] mt-0.5">
                      Load 6 starter grocery products (tomato, rice, milk, dal, onion, mango) so customers can order immediately.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedStarter}
                    className="h-10 px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-[13px] font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    {seeding && <Loader2 className="w-4 h-4 animate-spin" />}
                    Load 6 Starter Products
                  </button>
                </div>
              )}

              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[15px] font-bold text-[#1F1F1F]">Incoming Orders</h2>
                  <button type="button" onClick={() => setTab('orders')} className="text-[12px] font-bold text-[#0C831F]">
                    Manage Orders →
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="text-[13px] text-[#666666] py-6 text-center">No customer orders received yet.</p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {orders.slice(0, 5).map((ord) => (
                      <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                        <div>
                          <p className="font-bold text-[#1F1F1F]">{ord.id} · {ord.customerName}</p>
                          <p className="text-[12px] text-[#666666] truncate max-w-md">{ord.itemsSummary}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold tabular-nums">₹{ord.total}</span>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8F5E9] text-[#0C831F]">
                            {ord.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS */}
          {tab === 'products' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveProduct} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-bold text-[#1F1F1F] flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-[#0C831F]" /> {editingProdId ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  {editingProdId && (
                    <button type="button" onClick={resetProdForm} className="text-[12px] font-semibold text-[#666666]">
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Product Name *"
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    className="lg:col-span-2 h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <select
                    value={prodForm.category}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  >
                    {categoryStripItems.filter((c) => c.id !== 'All').map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                    <option value="Rice & Grains">Rice &amp; Grains</option>
                    <option value="Dals & Pulses">Dals &amp; Pulses</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Unit (e.g. 1 kg)"
                    value={prodForm.unit}
                    onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Price ₹ *"
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="MRP ₹"
                    value={prodForm.mrp}
                    onChange={(e) => setProdForm({ ...prodForm, mrp: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Stock Qty"
                    value={prodForm.stockQty}
                    onChange={(e) => setProdForm({ ...prodForm, stockQty: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="url"
                    placeholder="Image URL (optional)"
                    value={prodForm.image}
                    onChange={(e) => setProdForm({ ...prodForm, image: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="text"
                    placeholder="Short description (optional)"
                    value={prodForm.description}
                    onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                    className="lg:col-span-3 h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <button
                    type="submit"
                    disabled={savingProd}
                    className="h-10 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold"
                  >
                    {savingProd ? 'Saving...' : editingProdId ? 'Update Product' : 'Add Product'}
                  </button>
                </div>
              </form>

              <div className="flex items-center justify-between gap-3">
                <input
                  type="search"
                  placeholder="Filter your products..."
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  className="max-w-xs w-full h-9 px-3 rounded-lg bg-white border border-[#D1D5DB] text-[12.5px]"
                />
                <span className="text-[12px] text-[#666666] font-semibold tabular-nums">{filteredProducts.length} items</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredProducts.map((p) => (
                  <div key={p.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-3.5 flex gap-3 items-start">
                    <GroceryImage
                      src={p.image || getCategoryFallbackImage(p.category)}
                      fallbackSrc={getCategoryFallbackImage(p.category)}
                      alt={p.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#F3F4F6]"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[13.5px] font-bold text-[#1F1F1F] truncate">{p.name}</h3>
                      <p className="text-[11.5px] text-[#666666]">{p.category} · {p.unit} · Qty {p.stockQty}</p>
                      <p className="text-[13.5px] font-bold text-[#0C831F] mt-0.5 tabular-nums">
                        ₹{p.price} <span className="text-[11px] font-normal text-[#9CA3AF] line-through">₹{p.mrp}</span>
                      </p>
                      <div className="flex items-center gap-1.5 mt-2">
                        <button
                          type="button"
                          onClick={() => updateProduct(p.id, { stock: !p.stock }, p)}
                          className={`text-[10.5px] font-bold px-2 py-1 rounded ${
                            p.stock && p.stockQty > 0 ? 'bg-[#E8F5E9] text-[#0C831F]' : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {p.stock && p.stockQty > 0 ? 'In Stock' : 'Out'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProdId(p.id);
                            setProdForm({
                              name: p.name,
                              brand: p.brand || 'Local Fresh',
                              category: p.category,
                              price: String(p.price),
                              mrp: String(p.mrp),
                              unit: p.unit,
                              stockQty: String(p.stockQty),
                              image: p.image || '',
                              description: p.description || '',
                            });
                          }}
                          className="p-1.5 text-[#555555] hover:text-[#0C831F]"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id).then(() => onShowToast('Product deleted.'))}
                          className="p-1.5 text-[#888888] hover:text-red-600 ml-auto"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-3.5">
              {orders.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center text-[13.5px] text-[#666666]">
                  No incoming orders yet for {shop.name}.
                </div>
              ) : (
                orders.map((ord) => {
                  const locked = ord.status === 'Delivered' || ord.status === 'Rejected';
                  return (
                    <div key={ord.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[14.5px] font-bold">{ord.id}</span>
                            <span className="text-[11.5px] text-[#666666]">{ord.dateLabel || ''}</span>
                          </div>
                          <p className="text-[12.5px] font-semibold text-[#1F1F1F] mt-1">
                            Customer: {ord.customerName} {ord.customerPhone ? `· ${ord.customerPhone}` : ''}
                          </p>
                          <p className="text-[12px] text-[#666666] flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-[#0C831F] shrink-0" /> {ord.deliveryAddress}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[17px] font-bold text-[#1F1F1F] tabular-nums">₹{ord.total}</p>
                          <p className="text-[11px] font-semibold text-[#666666]">{ord.paymentMethod} · {ord.paymentStatus}</p>
                        </div>
                      </div>

                      <p className="text-[13px] text-[#333333]">{ord.itemsSummary}</p>

                      {ord.status === 'Pending' ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleOrderStatusChange(ord.id, 'Accepted')}
                            className="h-9 px-4 rounded-lg bg-[#0C831F] hover:bg-[#096818] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5"
                          >
                            <Check className="w-4 h-4" /> Accept Order
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectOrderId(ord.id)}
                            className="h-9 px-4 rounded-lg border border-red-200 bg-red-50 text-red-600 text-[12.5px] font-bold inline-flex items-center gap-1.5"
                          >
                            <X className="w-4 h-4" /> Reject
                          </button>
                        </div>
                      ) : locked ? (
                        <span className={`inline-block text-[11.5px] font-bold px-3 py-1 rounded-full ${
                          ord.status === 'Delivered' ? 'bg-[#E8F5E9] text-[#0C831F]' : 'bg-red-50 text-red-600'
                        }`}>
                          {ord.status}{ord.rejectionReason ? ` — ${ord.rejectionReason}` : ''}
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <span className="text-[12px] font-semibold text-[#555555]">Update status:</span>
                          <select
                            value={ord.status}
                            onChange={(e) => handleOrderStatusChange(ord.id, e.target.value as OrderStatus)}
                            className="h-9 px-3 rounded-lg border border-[#D1D5DB] text-[12.5px] font-semibold"
                          >
                            <option value="Accepted">Accepted</option>
                            <option value="Packed">Packed</option>
                            <option value="Ready for Pickup">Ready for Pickup</option>
                            <option value="Out for Delivery">Out for Delivery</option>
                            <option value="Delivered">Delivered</option>
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* OFFERS */}
          {tab === 'offers' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <form onSubmit={handleCreateOffer} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-3.5">
                <h2 className="text-[15px] font-bold text-[#1F1F1F]">Create Discount Offer</h2>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Code (e.g. FRESH15)"
                    value={offerForm.code}
                    onChange={(e) => setOfferForm({ ...offerForm, code: e.target.value.toUpperCase() })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px] uppercase"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    max={90}
                    placeholder="Discount %"
                    value={offerForm.discountPct}
                    onChange={(e) => setOfferForm({ ...offerForm, discountPct: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Offer Title (e.g. 15% off fresh veggies)"
                  value={offerForm.title}
                  onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min={0}
                    placeholder="Min Order ₹"
                    value={offerForm.minOrder}
                    onChange={(e) => setOfferForm({ ...offerForm, minOrder: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                  <input
                    type="date"
                    value={offerForm.validTill}
                    onChange={(e) => setOfferForm({ ...offerForm, validTill: e.target.value })}
                    className="h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingOffer}
                  className="w-full h-10 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold"
                >
                  {savingOffer ? 'Publishing...' : 'Publish Offer'}
                </button>
              </form>

              <div className="space-y-3">
                {myOffers.length === 0 ? (
                  <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-[13px] text-[#666666]">
                    No store offers created yet.
                  </div>
                ) : (
                  myOffers.map((o) => (
                    <div key={o.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1 bg-[#E8F5E9] text-[#0C831F] text-[10.5px] font-bold px-2 py-0.5 rounded">
                          <Tag className="w-3 h-3" /> {o.code} · {o.discountPct}% OFF
                        </span>
                        <p className="text-[13.5px] font-bold text-[#1F1F1F] mt-1">{o.title}</p>
                        <p className="text-[11.5px] text-[#666666]">Min ₹{o.minOrder} · Valid till {o.validTill}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleOfferActive(o.id, !o.active)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                            o.active ? 'bg-[#E8F5E9] text-[#0C831F]' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {o.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteOffer(o.id)}
                          className="p-1.5 text-[#888888] hover:text-red-600"
                          aria-label={`Delete ${o.code}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* SALES REPORTS */}
          {tab === 'sales' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-bold text-[#1F1F1F]">Sales &amp; Order Trends</h2>
                <div className="inline-flex bg-white border border-[#E5E7EB] rounded-xl p-1">
                  {(['daily', 'weekly', 'monthly'] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setReportPeriod(period)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-bold capitalize transition-colors ${
                        reportPeriod === period ? 'bg-[#0C831F] text-white' : 'text-[#555555]'
                      }`}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
                  <h3 className="text-[14px] font-bold text-[#1F1F1F] mb-3">Revenue (₹)</h3>
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={salesChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="sales" stroke="#0C831F" fill="#E8F5E9" strokeWidth={2.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
                  <h3 className="text-[14px] font-bold text-[#1F1F1F] mb-3">Order Count</h3>
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={salesChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="orders" fill="#F97316" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {tab === 'reviews' && (
            <div className="space-y-3">
              {myReviews.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-[13px] text-[#666666]">
                  No customer reviews received yet.
                </div>
              ) : (
                myReviews.map((r) => (
                  <div key={r.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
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
          )}

          {/* MESSAGES */}
          {tab === 'messages' && (
            <div className="space-y-3.5">
              {messages.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-[13px] text-[#666666]">
                  No customer inquiries yet.
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[13.5px] font-bold text-[#1F1F1F]">
                        {m.customerName} {m.customerPhone ? `· ${m.customerPhone}` : ''}
                      </p>
                      <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                        m.status === 'Replied' ? 'bg-[#E8F5E9] text-[#0C831F]' : 'bg-orange-50 text-[#EA580C]'
                      }`}>
                        {m.status}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#333333] bg-[#F8FAFC] p-3 rounded-xl">{m.message}</p>
                    {m.reply ? (
                      <p className="text-[12.5px] text-[#0C831F] bg-[#E8F5E9]/70 p-3 rounded-xl">
                        <strong>Your reply:</strong> {m.reply}
                      </p>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyDrafts[m.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                          placeholder="Write a helpful reply..."
                          className="flex-1 h-9 px-3 rounded-lg border border-[#D1D5DB] text-[12.5px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplySubmit(m.id)}
                          className="h-9 px-3.5 rounded-lg bg-[#0C831F] text-white text-[12px] font-bold inline-flex items-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" /> Reply
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* SHOP PROFILE & GOOGLE MAPS PICKER */}
          {tab === 'shop' && (
            <form onSubmit={handleSaveShop} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="text-[16px] font-bold text-[#1F1F1F]">Shop Profile &amp; Google Maps Location</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-semibold text-[#555555] mb-1">Shop Name</label>
                  <input
                    type="text"
                    required
                    value={shopForm.name}
                    onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#555555] mb-1">Owner Name</label>
                  <input
                    type="text"
                    required
                    value={shopForm.ownerName}
                    onChange={(e) => setShopForm({ ...shopForm, ownerName: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#555555] mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={shopForm.phone}
                    onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#555555] mb-1">Opening Hours</label>
                  <input
                    type="text"
                    value={shopForm.hours}
                    onChange={(e) => setShopForm({ ...shopForm, hours: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#555555] mb-1">Area / Locality</label>
                  <input
                    type="text"
                    required
                    value={shopForm.area}
                    onChange={(e) => setShopForm({ ...shopForm, area: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#555555] mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={shopForm.city}
                    onChange={(e) => setShopForm({ ...shopForm, city: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-[#555555] mb-1">Full Address</label>
                  <input
                    type="text"
                    required
                    value={shopForm.address}
                    onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex justify-between text-[12.5px] font-semibold mb-1">
                    <span>Maximum Delivery Radius</span>
                    <span className="text-[#0C831F] tabular-nums">{shopForm.maxDeliveryRadiusKm} km</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    value={shopForm.maxDeliveryRadiusKm}
                    onChange={(e) => setShopForm({ ...shopForm, maxDeliveryRadiusKm: Number(e.target.value) })}
                    className="w-full accent-[#0C831F]"
                  />
                </div>
              </div>

              <div>
                <p className="text-[12px] font-semibold text-[#444444] mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#F97316]" /> Click or drag the Google Maps pin to set your exact shop location
                </p>
                <ShopLocationPicker
                  lat={shopForm.lat}
                  lng={shopForm.lng}
                  shopName={shopForm.name || 'Your Shop'}
                  onSelectLocation={(coords) => setShopForm((prev) => ({ ...prev, lat: coords.lat, lng: coords.lng }))}
                  heightClass="h-[320px]"
                />
                <p className="text-[11px] text-[#666666] mt-1 tabular-nums">
                  Pinned coordinates: {shopForm.lat.toFixed(5)}, {shopForm.lng.toFixed(5)}
                </p>
              </div>

              <button
                type="submit"
                disabled={savingShop}
                className="h-11 px-6 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13.5px] font-bold"
              >
                {savingShop ? 'Saving...' : 'Save Shop Profile & Location'}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Reject Order Modal */}
      {rejectOrderId && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setRejectOrderId(null)}>
          <div className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-[15.5px] font-bold text-[#1F1F1F]">Reject Order {rejectOrderId}</h3>
              <button type="button" aria-label="Close modal" onClick={() => setRejectOrderId(null)} className="p-1 text-[#666666]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason (e.g. item out of stock)"
              className="w-full h-10 px-3 rounded-lg border border-[#D1D5DB] text-[13px]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleOrderStatusChange(rejectOrderId, 'Rejected', rejectReason.trim() || 'Store unavailable')}
                className="flex-1 h-10 rounded-xl bg-red-600 text-white text-[13px] font-bold"
              >
                Confirm Reject
              </button>
              <button
                type="button"
                onClick={() => setRejectOrderId(null)}
                className="h-10 px-4 rounded-xl border border-[#D1D5DB] text-[13px] font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
