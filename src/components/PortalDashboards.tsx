import React, { useState } from 'react';
import {
  Store, Package, ShoppingBag, BarChart3, Plus, Trash2, Check, X,
  ArrowLeft, MapPin, ShieldCheck, Users, TrendingUp, Calendar,
} from 'lucide-react';
import { Product, Shop, OrderRecord, CATEGORY_IMAGES, categoryStripItems } from '../data/catalog';
import { FestivalCampaign } from '../data/festivalCalendar';
import { GroceryImage } from './GroceryImage';
import { AdminFestivalManager } from './AdminFestivalManager';

interface ShopkeeperDashboardProps {
  shops: Shop[];
  products: Product[];
  orders: OrderRecord[];
  onSwitchToCustomer: () => void;
  onAddProduct: (product: Product) => void;
  onToggleStock: (productId: number) => void;
  onUpdatePrice: (productId: number, newPrice: number) => void;
  onDeleteProduct: (productId: number) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderRecord['status']) => void;
  onUpdateShopRadius: (shopId: number, radius: number) => void;
  onShowToast: (msg: string) => void;
}

export function ShopkeeperDashboard({
  shops,
  products,
  orders,
  onSwitchToCustomer,
  onAddProduct,
  onToggleStock,
  onUpdatePrice,
  onDeleteProduct,
  onUpdateOrderStatus,
  onUpdateShopRadius,
  onShowToast,
}: ShopkeeperDashboardProps) {
  const [tab, setTab] = useState<'overview' | 'products' | 'orders' | 'shop'>('overview');
  const currentShop = shops[0];
  const shopProducts = products.filter((p) => p.shop === currentShop.name);
  const shopOrders = orders.filter((o) => o.shop === currentShop.name);

  const [newProd, setNewProd] = useState({
    name: '',
    brand: 'Local Fresh',
    category: 'Vegetables',
    price: '',
    mrp: '',
    unit: '1 kg',
    stockQty: '25',
  });

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProd.name.trim() || !newProd.price) {
      onShowToast('Please enter product name and price.');
      return;
    }
    const priceNum = Number(newProd.price);
    const mrpNum = Number(newProd.mrp) || Math.round(priceNum * 1.15);
    const sectionMap: Record<string, string> = {
      Vegetables: 'Fruits & Vegetables',
      Fruits: 'Fruits & Vegetables',
      'Dairy & Bread': 'Dairy, Bread & Eggs',
      'Atta & Rice': 'Atta, Rice & Dal',
      Snacks: 'Snacks & Munchies',
      Beverages: 'Snacks & Munchies',
      Household: 'Household & Personal Care',
      'Personal Care': 'Household & Personal Care',
    };
    const fallbackMap: Record<string, string> = {
      Vegetables: CATEGORY_IMAGES.vegetables,
      Fruits: CATEGORY_IMAGES.fruits,
      'Dairy & Bread': CATEGORY_IMAGES.dairy,
      'Atta & Rice': CATEGORY_IMAGES.grains,
      Snacks: CATEGORY_IMAGES.snacks,
      Beverages: CATEGORY_IMAGES.snacks,
      Household: CATEGORY_IMAGES.household,
      'Personal Care': CATEGORY_IMAGES.household,
    };
    const fb = fallbackMap[newProd.category] || CATEGORY_IMAGES.vegetables;

    onAddProduct({
      id: Date.now(),
      name: newProd.name.trim(),
      brand: newProd.brand.trim() || 'Gokak Fresh',
      category: newProd.category,
      section: sectionMap[newProd.category] || 'Fruits & Vegetables',
      price: priceNum,
      mrp: Math.max(mrpNum, priceNum),
      unit: newProd.unit.trim() || '1 unit',
      deliveryMins: 10,
      stockQty: Number(newProd.stockQty) || 20,
      stock: true,
      soldCount: 0,
      image: fb,
      fallbackImage: fb,
      shop: currentShop.name,
      rating: 4.6,
    });
    setNewProd({ name: '', brand: 'Local Fresh', category: 'Vegetables', price: '', mrp: '', unit: '1 kg', stockQty: '25' });
    onShowToast('New product added to your store.');
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1F1F1F]">
      {/* Sticky yellow header */}
      <header className="sticky top-0 z-40 bg-[#F8CB46] border-b border-[#E5B832] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="font-extrabold text-[19px] tracking-tight whitespace-nowrap" style={{ fontFamily: "'Poppins', sans-serif" }}>
            <span className="text-[#1F1F1F]">Grama</span>
            <span className="text-[#0C831F]">Mart</span>
          </div>
          <span className="hidden sm:inline text-[#1F1F1F]/60">|</span>
          <span className="hidden sm:inline text-[13px] font-semibold text-[#1F1F1F] truncate">
            Shopkeeper · {currentShop.name}
          </span>
        </div>

        <button
          type="button"
          onClick={onSwitchToCustomer}
          className="inline-flex items-center gap-1.5 bg-[#0C831F] hover:bg-[#096818] text-white text-[12.5px] font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Customer Store
        </button>
      </header>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5">
        {/* Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-5 border-b border-[#E5E5E5]">
          {[
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'products', label: `Products (${shopProducts.length})`, icon: Package },
            { id: 'orders', label: `Orders (${shopOrders.length})`, icon: ShoppingBag },
            { id: 'shop', label: 'Store Settings', icon: Store },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0C831F] text-white'
                    : 'bg-white text-[#1F1F1F] border border-[#E8E8E8] hover:bg-[#E8F5E9]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { label: 'Active Products', value: shopProducts.filter((p) => p.stock).length, sub: `${shopProducts.length} total listed` },
                { label: "Today's Orders", value: currentShop.todayOrders, sub: '10-15 min avg SLA' },
                { label: 'Monthly Revenue', value: currentShop.monthlyRevenue, sub: 'Gokak delivery zone' },
                { label: 'Delivery Radius', value: `${currentShop.maxDeliveryRadiusKm} km`, sub: currentShop.area },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-[#E8E8E8] rounded-xl p-4">
                  <p className="text-[12px] font-medium text-[#666666]">{stat.label}</p>
                  <p className="text-[22px] font-bold text-[#1F1F1F] mt-1 tabular-nums">{stat.value}</p>
                  <p className="text-[11px] text-[#0C831F] font-medium mt-1">{stat.sub}</p>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E8E8E8] rounded-xl p-5">
              <h2 className="text-[15px] font-bold text-[#1F1F1F] mb-3">Recent Orders</h2>
              <div className="divide-y divide-[#F0F0F0]">
                {shopOrders.slice(0, 5).map((ord) => (
                  <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                    <div>
                      <span className="font-bold text-[#1F1F1F]">{ord.id}</span>
                      <span className="text-[#666666] mx-2">·</span>
                      <span className="text-[#1F1F1F]">{ord.items}</span>
                      <p className="text-[11.5px] text-[#666666] mt-0.5">{ord.customer} · {ord.address}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-[#1F1F1F] tabular-nums">₹{ord.total}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E8F5E9] text-[#0C831F]">
                        {ord.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'products' && (
          <div className="space-y-5">
            <form onSubmit={handleCreateProduct} className="bg-white border border-[#E8E8E8] rounded-xl p-4 sm:p-5">
              <h2 className="text-[15px] font-bold text-[#1F1F1F] mb-3 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#0C831F]" /> Add New Product
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <input
                  type="text"
                  placeholder="Product name"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="lg:col-span-2 h-10 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[13px] outline-none focus:border-[#0C831F]"
                />
                <select
                  value={newProd.category}
                  onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                  className="h-10 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[13px] outline-none focus:border-[#0C831F]"
                >
                  {categoryStripItems.filter((c) => c.id !== 'All').map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Weight (e.g. 500 g)"
                  value={newProd.unit}
                  onChange={(e) => setNewProd({ ...newProd, unit: e.target.value })}
                  className="h-10 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[13px] outline-none focus:border-[#0C831F]"
                />
                <input
                  type="number"
                  placeholder="Price ₹"
                  value={newProd.price}
                  onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                  className="h-10 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[13px] outline-none focus:border-[#0C831F]"
                />
                <button
                  type="submit"
                  className="h-10 bg-[#0C831F] hover:bg-[#096818] text-white font-semibold text-[13px] rounded-lg transition-colors"
                >
                  Add Item
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {shopProducts.map((p) => (
                <div key={p.id} className="bg-white border border-[#E8E8E8] rounded-xl p-3 flex gap-3 items-start">
                  <GroceryImage
                    src={p.image}
                    fallbackSrc={p.fallbackImage}
                    alt={p.name}
                    className="w-16 h-16 rounded-lg object-cover bg-[#F7F7F7] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[13px] font-semibold text-[#1F1F1F] truncate">{p.name}</h3>
                    <p className="text-[11px] text-[#666666]">{p.category} · {p.unit}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[12px] font-semibold text-[#1F1F1F]">₹</span>
                      <input
                        type="number"
                        value={p.price}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (val > 0) onUpdatePrice(p.id, val);
                        }}
                        className="w-16 h-7 px-2 bg-[#F5F5F5] border border-[#E8E8E8] rounded text-[12px] font-semibold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => onToggleStock(p.id)}
                        className={`text-[10.5px] font-semibold px-2 py-1 rounded ${
                          p.stock
                            ? 'bg-[#E8F5E9] text-[#0C831F]'
                            : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {p.stock ? 'In Stock' : 'Out'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(p.id)}
                        aria-label={`Delete ${p.name}`}
                        className="ml-auto p-1 text-[#888888] hover:text-red-600"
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

        {tab === 'orders' && (
          <div className="space-y-3">
            {shopOrders.map((ord) => (
              <div key={ord.id} className="bg-white border border-[#E8E8E8] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-bold text-[#1F1F1F]">{ord.id}</span>
                    <span className="text-[11px] text-[#666666]">{ord.date}</span>
                  </div>
                  <p className="text-[13px] text-[#1F1F1F] mt-1">{ord.items}</p>
                  <p className="text-[11.5px] text-[#666666] mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#0C831F]" /> {ord.customer} · {ord.address}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[15px] font-bold text-[#1F1F1F] tabular-nums">₹{ord.total}</span>
                  <select
                    value={ord.status}
                    onChange={(e) => {
                      onUpdateOrderStatus(ord.id, e.target.value as OrderRecord['status']);
                      onShowToast(`Order ${ord.id} updated to ${e.target.value}.`);
                    }}
                    className="h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[12px] font-semibold text-[#1F1F1F] outline-none focus:border-[#0C831F]"
                  >
                    <option value="Placed">Placed</option>
                    <option value="Packed">Packed</option>
                    <option value="Out for Delivery">Out for Delivery</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'shop' && (
          <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 max-w-xl">
            <h2 className="text-[16px] font-bold text-[#1F1F1F] mb-4">Store Profile &amp; Delivery Zone</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-[#666666] mb-1">Store Name</label>
                <p className="text-[14px] font-semibold text-[#1F1F1F]">{currentShop.name}</p>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#666666] mb-1">Address</label>
                <p className="text-[13.5px] text-[#1F1F1F]">{currentShop.address}</p>
              </div>
              <div>
                <div className="flex justify-between text-[12.5px] font-semibold mb-1.5">
                  <span className="text-[#1F1F1F]">Maximum Delivery Radius</span>
                  <span className="text-[#0C831F] tabular-nums">{currentShop.maxDeliveryRadiusKm} km</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={currentShop.maxDeliveryRadiusKm}
                  onChange={(e) => onUpdateShopRadius(currentShop.id, Number(e.target.value))}
                  className="w-full accent-[#0C831F]"
                />
              </div>
              <button
                type="button"
                onClick={() => onShowToast('Store delivery settings saved.')}
                className="bg-[#0C831F] hover:bg-[#096818] text-white font-semibold text-[13px] px-4 py-2 rounded-lg"
              >
                Save Settings
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface AdminLiveShop {
  id: string;
  name: string;
  ownerName: string;
  area: string;
  city: string;
  status: 'Approved' | 'Pending';
  isOpen: boolean;
  image?: string;
}

interface AdminLiveUser {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
}

interface AdminLiveOrder {
  id: string;
  customerName: string;
  shopName: string;
  total: number;
  status: string;
  dateLabel?: string;
}

interface AdminDashboardProps {
  shops: Shop[];
  products: Product[];
  orders: OrderRecord[];
  liveShops?: AdminLiveShop[];
  liveUsers?: AdminLiveUser[];
  liveOrders?: AdminLiveOrder[];
  liveProductsCount?: number;
  festivalCampaigns: FestivalCampaign[];
  onSwitchToCustomer: () => void;
  onSignOut?: () => Promise<void>;
  onToggleShopStatus: (shopId: number) => void;
  onToggleLiveShopApproval?: (shopId: string, nextStatus: 'Approved' | 'Pending') => void;
  onSaveFestivalCampaign: (campaign: FestivalCampaign) => void;
  onToggleFestivalActive: (id: string) => void;
  onToggleFestivalOverride: (id: string) => void;
  onDeleteFestivalCampaign: (id: string) => void;
  onResetFestivalCalendar: () => void;
  onShowToast: (msg: string) => void;
}

export function AdminDashboard({
  shops,
  products,
  orders,
  liveShops = [],
  liveUsers = [],
  liveOrders = [],
  liveProductsCount = 0,
  festivalCampaigns,
  onSwitchToCustomer,
  onSignOut,
  onToggleShopStatus,
  onToggleLiveShopApproval,
  onSaveFestivalCampaign,
  onToggleFestivalActive,
  onToggleFestivalOverride,
  onDeleteFestivalCampaign,
  onResetFestivalCalendar,
  onShowToast,
}: AdminDashboardProps) {
  const [adminTab, setAdminTab] = useState<'overview' | 'users' | 'festivals'>('overview');
  const useLive = liveShops.length > 0 || liveOrders.length > 0 || liveUsers.length > 0;
  const totalRevenue = useLive
    ? liveOrders.reduce((sum, o) => sum + o.total, 0)
    : orders.reduce((sum, o) => sum + o.total, 0);

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1F1F1F]">
      <header className="sticky top-0 z-40 bg-[#F8CB46] border-b border-[#E5B832] px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="font-extrabold text-[19px] tracking-tight" style={{ fontFamily: "'Poppins', sans-serif" }}>
            <span className="text-[#1F1F1F]">Grama</span>
            <span className="text-[#0C831F]">Mart</span>
          </div>
          <span className="hidden sm:inline text-[#1F1F1F]/60">|</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1F1F1F]">
            <ShieldCheck className="w-4 h-4 text-[#0C831F]" /> Admin Panel
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="h-9 px-3 rounded-lg bg-white/80 hover:bg-white text-[#1F1F1F] text-[12px] font-semibold whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToCustomer}
            className="inline-flex items-center gap-1.5 bg-[#0C831F] hover:bg-[#096818] text-white text-[12.5px] font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Customer Store
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Admin Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 border-b border-[#E5E5E5]">
          <button
            type="button"
            onClick={() => setAdminTab('overview')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              adminTab === 'overview'
                ? 'bg-[#0C831F] text-white'
                : 'bg-white text-[#1F1F1F] border border-[#E8E8E8] hover:bg-[#E8F5E9]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Platform Overview
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('users')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              adminTab === 'users'
                ? 'bg-[#0C831F] text-white'
                : 'bg-white text-[#1F1F1F] border border-[#E8E8E8] hover:bg-[#E8F5E9]'
            }`}
          >
            <Users className="w-4 h-4" />
            Registered Users ({liveUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('festivals')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              adminTab === 'festivals'
                ? 'bg-[#0C831F] text-white'
                : 'bg-white text-[#1F1F1F] border border-[#E8E8E8] hover:bg-[#E8F5E9]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Festival Banners ({festivalCampaigns.length})
          </button>
        </div>

        {adminTab === 'festivals' ? (
          <AdminFestivalManager
            campaigns={festivalCampaigns}
            onSaveCampaign={onSaveFestivalCampaign}
            onToggleActive={onToggleFestivalActive}
            onToggleOverride={onToggleFestivalOverride}
            onDeleteCampaign={onDeleteFestivalCampaign}
            onResetDefaults={onResetFestivalCalendar}
            onShowToast={onShowToast}
          />
        ) : adminTab === 'users' ? (
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5">
            <h2 className="text-[16px] font-bold text-[#1F1F1F] mb-3">Registered Accounts</h2>
            {liveUsers.length === 0 ? (
              <p className="text-[13px] text-[#666666] py-6 text-center">No registered user records loaded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#E8E8E8] text-[#666666] text-[12px]">
                      <th className="py-2 pr-4 font-semibold">Name</th>
                      <th className="py-2 pr-4 font-semibold">Email</th>
                      <th className="py-2 pr-4 font-semibold">Phone</th>
                      <th className="py-2 font-semibold">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F2F2]">
                    {liveUsers.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-2.5 pr-4 font-semibold text-[#1F1F1F]">{u.name}</td>
                        <td className="py-2.5 pr-4 text-[#555555]">{u.email}</td>
                        <td className="py-2.5 pr-4 text-[#666666]">{u.phone || '—'}</td>
                        <td className="py-2.5">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#E8F5E9] text-[#0C831F] capitalize">
                            {u.role}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : (
        <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { label: 'Registered Shops', value: useLive ? liveShops.length : shops.length, icon: Store },
            { label: 'Total Products', value: useLive ? liveProductsCount : products.length, icon: Package },
            { label: 'Platform Orders', value: useLive ? liveOrders.length : orders.length, icon: ShoppingBag },
            { label: 'Order Volume', value: `₹${totalRevenue}`, icon: TrendingUp },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="bg-white border border-[#E8E8E8] rounded-xl p-4">
                <div className="flex items-center justify-between text-[#666666] text-[12px] font-medium">
                  <span>{stat.label}</span>
                  <Icon className="w-4 h-4 text-[#0C831F]" />
                </div>
                <p className="text-[24px] font-bold text-[#1F1F1F] mt-1.5 tabular-nums">{stat.value}</p>
              </div>
            );
          })}
        </div>

        <section className="bg-white border border-[#E8E8E8] rounded-xl p-5">
          <h2 className="text-[16px] font-bold text-[#1F1F1F] mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0C831F]" /> Shop Registrations &amp; Approvals
          </h2>
          {liveShops.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {liveShops.map((shop) => (
                <div key={shop.id} className="border border-[#E8E8E8] rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <GroceryImage
                      src={shop.image || CATEGORY_IMAGES.grains}
                      fallbackSrc={CATEGORY_IMAGES.vegetables}
                      alt={shop.name}
                      className="w-12 h-12 rounded-lg object-cover bg-[#F7F7F7] shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="text-[13.5px] font-bold text-[#1F1F1F] truncate">{shop.name}</h3>
                      <p className="text-[11.5px] text-[#666666] truncate">{shop.ownerName} · {shop.area}, {shop.city}</p>
                      <p className="text-[11px] font-semibold mt-0.5 text-[#0C831F]">
                        {shop.status} · {shop.isOpen ? 'Open' : 'Closed'}
                      </p>
                    </div>
                  </div>
                  {onToggleLiveShopApproval && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = shop.status === 'Approved' ? 'Pending' : 'Approved';
                        onToggleLiveShopApproval(shop.id, next);
                        onShowToast(`${shop.name} marked ${next}.`);
                      }}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11.5px] font-semibold shrink-0 transition-colors ${
                        shop.status === 'Approved'
                          ? 'bg-red-50 text-red-600 hover:bg-red-100'
                          : 'bg-[#0C831F] text-white hover:bg-[#096818]'
                      }`}
                    >
                      {shop.status === 'Approved' ? (
                        <>
                          <X className="w-3.5 h-3.5" /> Pause
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" /> Approve
                        </>
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {shops.map((shop) => (
                <div key={shop.id} className="border border-[#E8E8E8] rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <GroceryImage
                      src={shop.image}
                      fallbackSrc={CATEGORY_IMAGES.vegetables}
                      alt={shop.name}
                      className="w-12 h-12 rounded-lg object-cover bg-[#F7F7F7] shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="text-[13.5px] font-bold text-[#1F1F1F] truncate">{shop.name}</h3>
                      <p className="text-[11.5px] text-[#666666] truncate">{shop.owner} · {shop.area}</p>
                      <p className="text-[11px] font-semibold mt-0.5 text-[#0C831F]">
                        {shop.status} · ★{shop.rating} · {shop.monthlyRevenue}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleShopStatus(shop.id);
                      onShowToast(`${shop.name} status updated.`);
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11.5px] font-semibold shrink-0 transition-colors ${
                      shop.status === 'Approved'
                        ? 'bg-red-50 text-red-600 hover:bg-red-100'
                        : 'bg-[#0C831F] text-white hover:bg-[#096818]'
                    }`}
                  >
                    {shop.status === 'Approved' ? (
                      <>
                        <X className="w-3.5 h-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" /> Approve
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E8E8E8] rounded-xl p-5">
          <h2 className="text-[16px] font-bold text-[#1F1F1F] mb-3">Recent Platform Orders</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E8E8E8] text-[#666666] text-[12px]">
                  <th className="py-2 pr-4 font-semibold">Order ID</th>
                  <th className="py-2 pr-4 font-semibold">Customer</th>
                  <th className="py-2 pr-4 font-semibold">Shop</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F2F2]">
                {useLive
                  ? liveOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-2.5 pr-4 font-bold text-[#1F1F1F]">{ord.id}</td>
                        <td className="py-2.5 pr-4 text-[#1F1F1F]">{ord.customerName}</td>
                        <td className="py-2.5 pr-4 text-[#666666]">{ord.shopName}</td>
                        <td className="py-2.5 pr-4 font-bold tabular-nums">₹{ord.total}</td>
                        <td className="py-2.5">
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E8F5E9] text-[#0C831F]">
                            {ord.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  : orders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-2.5 pr-4 font-bold text-[#1F1F1F]">{ord.id}</td>
                        <td className="py-2.5 pr-4 text-[#1F1F1F]">{ord.customer}</td>
                        <td className="py-2.5 pr-4 text-[#666666]">{ord.shop}</td>
                        <td className="py-2.5 pr-4 font-bold tabular-nums">₹{ord.total}</td>
                        <td className="py-2.5">
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E8F5E9] text-[#0C831F]">
                            {ord.status}
                          </span>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </section>
        </>
        )}
      </main>
    </div>
  );
}
