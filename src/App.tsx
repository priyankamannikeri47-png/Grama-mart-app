import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, Mic, MicOff, ShoppingCart, ChevronDown, ChevronRight,
  MapPin, LocateFixed, Star, Clock, Home, LayoutGrid, Store,
  Percent, Package, Map as MapIcon, X, Plus, Minus, Trash2,
  Check, Tag, User, ShieldCheck, ArrowLeft, CreditCard, Truck,
} from 'lucide-react';
import {
  LocationInfo, Shop, Product, Offer, OrderRecord, SavedAddress, UserProfile,
  defaultLocation, popularLocations, calculateDistanceKm,
  categoryStripItems, initialShops, generateInitialProducts,
  initialOffers, initialOrders, initialAddresses, CATEGORY_IMAGES,
} from './data/catalog';
import { ProductCard } from './components/ProductCard';
import { GroceryImage } from './components/GroceryImage';
import { InteractiveGroceryMap } from './components/InteractiveGroceryMap';
import { FloatingAssistant } from './components/FloatingAssistant';
import { ShopkeeperDashboard, AdminDashboard } from './components/PortalDashboards';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  FestivalCampaign,
  getCurrentISTDate,
  mergeCampaignsWithDefaults,
  resolveActiveCampaigns,
  buildDefaultFestivalCampaigns,
} from './data/festivalCalendar';
import { FestivalBannerCarousel } from './components/FestivalBannerCarousel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthPortalPage } from './components/AuthPortalPage';
import { CustomerDesktop } from './components/CustomerDesktop';
import { ShopkeeperDesktop } from './components/ShopkeeperDesktop';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  adminToggleShopApproval,
  fetchUserProfile,
  subscribeAddresses,
  subscribeAllOrdersForAdmin,
  subscribeAllUsersForAdmin,
  subscribeCart,
  subscribeCustomerMessages,
  subscribeCustomerOrders,
  subscribeOffers,
  subscribeProducts,
  subscribeReviews,
  subscribeShopkeeperMessages,
  subscribeShopkeeperOrders,
  subscribeShops,
  subscribeWishlist,
} from './lib/marketplaceService';
import type {
  DbAddress,
  DbCartItem,
  DbOffer,
  DbOrder,
  DbProduct,
  DbReview,
  DbShop,
  DbShopMessage,
  DbUserProfile,
  DbWishlistItem,
  UserRole,
} from './types/marketplace';

type ViewName = 'home' | 'products' | 'categories' | 'shops' | 'map' | 'offers' | 'orders' | 'cart';
type PortalMode = 'storefront' | 'auth' | 'customer-desktop' | 'shopkeeper-desktop' | 'admin-desktop';

const PRODUCT_SECTIONS = [
  { title: 'Dairy, Bread & Eggs', category: 'Dairy & Bread' },
  { title: 'Fruits & Vegetables', category: 'Vegetables' },
  { title: 'Atta, Rice & Dal', category: 'Atta & Rice' },
  { title: 'Snacks & Munchies', category: 'Snacks' },
  { title: 'Household & Personal Care', category: 'Household' },
];

function GramaMartApp() {
  // Navigation & Role
  const [view, setView] = useState<ViewName>('home');
  const [role, setRole] = useState<'customer' | 'shopkeeper' | 'admin'>('customer');
  const [portalMode, setPortalMode] = useState<PortalMode>('storefront');

  // Google Maps Case A Demo Key quota warning banner state
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Firebase Auth & Real-time Firestore state
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dbProfile, setDbProfile] = useState<DbUserProfile | null>(null);
  const [dbShops, setDbShops] = useState<DbShop[]>([]);
  const [dbProducts, setDbProducts] = useState<DbProduct[]>([]);
  const [dbOffers, setDbOffers] = useState<DbOffer[]>([]);
  const [dbReviews, setDbReviews] = useState<DbReview[]>([]);
  const [dbAddresses, setDbAddresses] = useState<DbAddress[]>([]);
  const [dbWishlist, setDbWishlist] = useState<DbWishlistItem[]>([]);
  const [dbCart, setDbCart] = useState<DbCartItem[]>([]);
  const [dbOrders, setDbOrders] = useState<DbOrder[]>([]);
  const [dbMessages, setDbMessages] = useState<DbShopMessage[]>([]);
  const [dbAllUsers, setDbAllUsers] = useState<DbUserProfile[]>([]);

  // Location
  const [location, setLocation] = useState<LocationInfo>(() => {
    try {
      const saved = localStorage.getItem('gm_location_v2');
      return saved ? JSON.parse(saved) : defaultLocation;
    } catch {
      return defaultLocation;
    }
  });
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const [manualLocation, setManualLocation] = useState({
    locality: defaultLocation.locality,
    city: defaultLocation.city,
    pinCode: defaultLocation.pinCode,
  });

  // Auth / Account modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('gm_user_v2');
      return saved
        ? JSON.parse(saved)
        : { name: 'Apoorva Patil', email: 'apoorva@gramamart.com', mobile: '+91 98765 43210', role: 'customer' };
    } catch {
      return { name: 'Apoorva Patil', email: 'apoorva@gramamart.com', mobile: '+91 98765 43210', role: 'customer' };
    }
  });

  // Persisted App Data
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem('gm_products_v2');
      return saved ? JSON.parse(saved) : generateInitialProducts();
    } catch {
      return generateInitialProducts();
    }
  });
  const [shops, setShops] = useState<Shop[]>(() => {
    try {
      const saved = localStorage.getItem('gm_shops_v2');
      return saved ? JSON.parse(saved) : initialShops;
    } catch {
      return initialShops;
    }
  });
  const [cart, setCart] = useState<{ id: number; qty: number }[]>(() => {
    try {
      const saved = localStorage.getItem('gm_cart_v2');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    try {
      const saved = localStorage.getItem('gm_orders_v2');
      return saved ? JSON.parse(saved) : initialOrders;
    } catch {
      return initialOrders;
    }
  });
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => {
    try {
      const saved = localStorage.getItem('gm_addresses_v2');
      return saved ? JSON.parse(saved) : initialAddresses;
    } catch {
      return initialAddresses;
    }
  });
  const [selectedAddressId, setSelectedAddressId] = useState<number>(1);
  const [offers] = useState<Offer[]>(initialOffers);

  // Automatic date-based Indian Festival Calendar (Asia/Kolkata IST)
  const [todayIST, setTodayIST] = useState<string>(() => getCurrentISTDate().dateStr);
  const [festivalCampaigns, setFestivalCampaigns] = useState<FestivalCampaign[]>(() => {
    const refDate = getCurrentISTDate().dateStr;
    try {
      const saved = localStorage.getItem('gm_festivals_v1');
      return mergeCampaignsWithDefaults(saved ? JSON.parse(saved) : null, refDate);
    } catch {
      return buildDefaultFestivalCampaigns(refDate);
    }
  });

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedShopFilter, setSelectedShopFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'popular' | 'price-low' | 'price-high' | 'discount' | 'distance'>('popular');
  const [isSearchListening, setIsSearchListening] = useState(false);

  // Cart promo / payment
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Offer | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Cash on Delivery' | 'Card'>('UPI');

  // Product detail modal
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  // Add address inline form
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({ label: 'Home', houseNo: '', locality: 'Tilakwadi', pinCode: '591307', instructions: '' });

  // Toast
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => {
    setToast(msg);
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Persistence
  useEffect(() => { localStorage.setItem('gm_location_v2', JSON.stringify(location)); }, [location]);
  useEffect(() => { localStorage.setItem('gm_user_v2', JSON.stringify(currentUser)); }, [currentUser]);
  useEffect(() => { localStorage.setItem('gm_products_v2', JSON.stringify(products)); }, [products]);
  useEffect(() => { localStorage.setItem('gm_shops_v2', JSON.stringify(shops)); }, [shops]);
  useEffect(() => { localStorage.setItem('gm_cart_v2', JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem('gm_orders_v2', JSON.stringify(orders)); }, [orders]);
  useEffect(() => { localStorage.setItem('gm_addresses_v2', JSON.stringify(savedAddresses)); }, [savedAddresses]);
  useEffect(() => { localStorage.setItem('gm_festivals_v1', JSON.stringify(festivalCampaigns)); }, [festivalCampaigns]);

  // Re-check current date in Asia/Kolkata every minute to catch midnight festival transitions
  useEffect(() => {
    const interval = setInterval(() => {
      const latest = getCurrentISTDate().dateStr;
      setTodayIST((prev) => (prev === latest ? prev : latest));
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Listen for Google Maps quota-exceeded event dispatched by src/main.tsx (Case A Demo Key)
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Verify Firestore connectivity once on startup
  useEffect(() => {
    testConnection();
  }, []);

  // Public real-time Firestore catalog subscriptions
  useEffect(() => {
    const unsubs = [
      subscribeShops(setDbShops),
      subscribeProducts(setDbProducts),
      subscribeOffers(setDbOffers),
      subscribeReviews(setDbReviews),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setDbProfile(null);
        setDbAddresses([]);
        setDbWishlist([]);
        setDbCart([]);
        setDbOrders([]);
        setDbMessages([]);
        setDbAllUsers([]);
        setAuthLoading(false);
        return;
      }
      try {
        const prof = await fetchUserProfile(user.uid);
        setDbProfile(prof);
      } catch {
        setDbProfile(null);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // Private role-scoped Firestore subscriptions for authenticated users
  useEffect(() => {
    if (!firebaseUser || !dbProfile) return;
    const unsubs: Array<() => void> = [];
    if (dbProfile.role === 'customer') {
      unsubs.push(
        subscribeAddresses(firebaseUser.uid, setDbAddresses),
        subscribeWishlist(firebaseUser.uid, setDbWishlist),
        subscribeCart(firebaseUser.uid, setDbCart),
        subscribeCustomerOrders(firebaseUser.uid, setDbOrders),
        subscribeCustomerMessages(firebaseUser.uid, setDbMessages)
      );
    } else if (dbProfile.role === 'shopkeeper') {
      unsubs.push(
        subscribeShopkeeperOrders(firebaseUser.uid, setDbOrders),
        subscribeShopkeeperMessages(firebaseUser.uid, setDbMessages)
      );
    } else if (dbProfile.role === 'admin') {
      unsubs.push(
        subscribeAllOrdersForAdmin(setDbOrders),
        subscribeAllUsersForAdmin(setDbAllUsers, () => setDbAllUsers([]))
      );
    }
    return () => unsubs.forEach((u) => u());
  }, [firebaseUser, dbProfile]);

  const activeFestivalData = useMemo(
    () => resolveActiveCampaigns(festivalCampaigns, todayIST),
    [festivalCampaigns, todayIST]
  );

  // Scroll to top when view changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [view]);

  // Cart helpers
  const getItemQty = (productId: number) => cart.find((c) => c.id === productId)?.qty ?? 0;

  const handleAddToCart = (productId: number) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === productId);
      if (existing) {
        return prev.map((item) => (item.id === productId ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...prev, { id: productId, qty: 1 }];
    });
    const prod = products.find((p) => p.id === productId);
    if (prod) showToast(`Added ${prod.name} to cart`);
  };

  const handleDecrementCart = (productId: number) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === productId);
      if (!existing) return prev;
      if (existing.qty <= 1) return prev.filter((item) => item.id !== productId);
      return prev.map((item) => (item.id === productId ? { ...item, qty: item.qty - 1 } : item));
    });
  };

  const handleRemoveFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  };

  const cartItemsDetailed = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.id);
        return product ? { ...product, qty: item.qty } : null;
      })
      .filter((x): x is Product & { qty: number } => Boolean(x));
  }, [cart, products]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cartItemsDetailed.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cartItemsDetailed]
  );
  const cartMrpTotal = useMemo(
    () => cartItemsDetailed.reduce((sum, item) => sum + item.mrp * item.qty, 0),
    [cartItemsDetailed]
  );
  const productSavings = Math.max(0, cartMrpTotal - cartSubtotal);
  const couponDiscount = useMemo(() => {
    if (!appliedCoupon || cartSubtotal < appliedCoupon.minOrder) return 0;
    return Math.min(Math.round((cartSubtotal * appliedCoupon.discountPct) / 100), 120);
  }, [appliedCoupon, cartSubtotal]);
  const deliveryFee = cartSubtotal === 0 || cartSubtotal >= 199 ? 0 : 19;
  const handlingFee = cartSubtotal === 0 ? 0 : 4;
  const grandTotal = Math.max(0, cartSubtotal - couponDiscount + deliveryFee + handlingFee);

  // Shops with live distance
  const shopsWithDistance = useMemo(() => {
    return shops
      .map((s) => {
        const distanceKm = calculateDistanceKm(location.lat, location.lng, s.lat, s.lng);
        const isDeliverable = distanceKm <= (s.maxDeliveryRadiusKm || 10);
        return { ...s, distanceKm, isDeliverable };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [shops, location]);

  // Products with distance
  const productsWithMeta = useMemo(() => {
    return products.map((p) => {
      const shop = shopsWithDistance.find((s) => s.name === p.shop);
      return {
        ...p,
        distanceKm: shop?.distanceKm ?? 0.5,
        isDeliverable: shop?.isDeliverable ?? true,
      };
    });
  }, [products, shopsWithDistance]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    let list = [...productsWithMeta];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.shop.toLowerCase().includes(q)
      );
    }
    if (selectedCategory !== 'All') {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (selectedShopFilter !== 'All') {
      list = list.filter((p) => p.shop === selectedShopFilter);
    }
    if (sortBy === 'price-low') list.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-high') list.sort((a, b) => b.price - a.price);
    else if (sortBy === 'discount') {
      list.sort((a, b) => (b.mrp - b.price) / b.mrp - (a.mrp - a.price) / a.mrp);
    } else if (sortBy === 'distance') list.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
    else list.sort((a, b) => b.soldCount - a.soldCount);
    return list;
  }, [productsWithMeta, searchQuery, selectedCategory, selectedShopFilter, sortBy]);

  // Voice search in header
  const handleHeaderVoiceSearch = () => {
    const SpeechRec = (window as unknown as Record<string, new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    }>).SpeechRecognition ||
      (window as unknown as Record<string, new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      }>).webkitSpeechRecognition;

    if (!SpeechRec) {
      showToast('Voice search is not supported in this browser.');
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setIsSearchListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setIsSearchListening(false);
      setSearchQuery(transcript);
      setSelectedCategory('All');
      setView('products');
      showToast(`Searching for "${transcript}"`);
    };
    recognition.onerror = () => setIsSearchListening(false);
    recognition.onend = () => setIsSearchListening(false);
    recognition.start();
  };

  // Detect GPS location
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported on this device.');
      return;
    }
    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsDetectingGps(false);
        setLocation({
          ...defaultLocation,
          locality: 'Current Location',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocationModalOpen(false);
        showToast('Delivery location updated via GPS.');
      },
      () => {
        setIsDetectingGps(false);
        showToast('Location access denied. Using Gokak, Karnataka.');
      },
      { timeout: 8000 }
    );
  };

  const findCouponOffer = (codeRaw: string): Offer | null => {
    const code = codeRaw.trim().toUpperCase();
    const standard = offers.find((o) => o.code.toUpperCase() === code);
    if (standard) return standard;

    const fest = activeFestivalData.campaigns.find(
      (c) => c.active && c.promoCode && c.promoCode.toUpperCase() === code
    );
    if (fest) {
      const pctMatch = fest.discountLabel?.match(/(\d+)\s*%/);
      const parsedPct = pctMatch ? Math.min(30, Math.max(5, Number(pctMatch[1]))) : 15;
      return {
        id: 9000 + Math.abs(fest.promoCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)),
        code: fest.promoCode.toUpperCase(),
        title: fest.name,
        category: fest.targetCategory,
        desc: `${fest.discountLabel} festive savings on ${fest.targetCategory}`,
        discountPct: parsedPct,
        minOrder: 199,
        validTill: fest.endDate,
        shop: 'All Grama Mart Stores',
        image: fest.image,
      };
    }
    return null;
  };

  const handleApplyCoupon = (codeRaw: string) => {
    const found = findCouponOffer(codeRaw);
    if (!found) {
      showToast('Invalid coupon code.');
      return;
    }
    if (cartSubtotal < found.minOrder) {
      showToast(`Minimum order ₹${found.minOrder} required for ${found.code}.`);
      return;
    }
    setAppliedCoupon(found);
    setCouponInput(found.code);
    showToast(`Coupon ${found.code} applied!`);
  };

  const handleBannerApplyPromo = (codeRaw: string) => {
    const code = codeRaw.trim().toUpperCase();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCouponInput(code);
    const found = findCouponOffer(code);
    if (found && cartSubtotal >= found.minOrder) {
      setAppliedCoupon(found);
      showToast(`Promo ${code} applied to your cart!`);
    } else if (found) {
      showToast(`Code ${code} copied! Add ₹${found.minOrder - cartSubtotal} more to apply.`);
    } else {
      showToast(`Promo code ${code} copied!`);
    }
  };

  // Admin Festival Calendar handlers
  const handleSaveFestivalCampaign = (campaign: FestivalCampaign) => {
    setFestivalCampaigns((prev) => {
      const exists = prev.some((c) => c.id === campaign.id);
      if (exists) {
        return prev.map((c) => (c.id === campaign.id ? campaign : c));
      }
      return [campaign, ...prev];
    });
  };

  const handleToggleFestivalActive = (id: string) => {
    setFestivalCampaigns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c))
    );
  };

  const handleToggleFestivalOverride = (id: string) => {
    setFestivalCampaigns((prev) => {
      const target = prev.find((c) => c.id === id);
      const nextOverride = target ? !target.manualOverride : false;
      return prev.map((c) =>
        c.id === id
          ? { ...c, manualOverride: nextOverride, active: nextOverride ? true : c.active }
          : nextOverride
          ? { ...c, manualOverride: false }
          : c
      );
    });
  };

  const handleDeleteFestivalCampaign = (id: string) => {
    setFestivalCampaigns((prev) => prev.filter((c) => c.id !== id));
  };

  const handleResetFestivalCalendar = () => {
    const refDate = getCurrentISTDate().dateStr;
    setTodayIST(refDate);
    setFestivalCampaigns(buildDefaultFestivalCampaigns(refDate));
  };

  const handlePlaceOrder = () => {
    if (cartItemsDetailed.length === 0) return;
    const addr = savedAddresses.find((a) => a.id === selectedAddressId) || savedAddresses[0];
    const primaryShop = cartItemsDetailed[0].shop;
    const newOrder: OrderRecord = {
      id: `GM-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      total: grandTotal,
      status: 'Placed',
      items: cartItemsDetailed.map((i) => `${i.name} (${i.qty})`).join(', '),
      itemCount: cartCount,
      shop: primaryShop,
      customer: currentUser.name,
      address: addr ? `${addr.houseNo}, ${addr.locality}, ${addr.city} - ${addr.pinCode}` : `${location.locality}, ${location.city}`,
      distanceKm: cartItemsDetailed[0].distanceKm ?? 0.5,
      paymentMethod,
    };
    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    setAppliedCoupon(null);
    setCouponInput('');
    setView('orders');
    showToast(`Order ${newOrder.id} placed! Arriving in 10–15 mins.`);
  };

  const switchRole = (nextRole: 'customer' | 'shopkeeper' | 'admin') => {
    setRole(nextRole);
    setCurrentUser((prev) => ({ ...prev, role: nextRole }));
    setAuthModalOpen(false);
    showToast(`Switched to ${nextRole} view.`);
  };

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setDbProfile(null);
    setPortalMode('storefront');
    setRole('customer');
    showToast('Signed out.');
  };

  const openRoleDesktop = (targetRole: UserRole) => {
    if (targetRole === 'shopkeeper') setPortalMode('shopkeeper-desktop');
    else if (targetRole === 'admin') setPortalMode('admin-desktop');
    else setPortalMode('customer-desktop');
  };

  const mapsQuotaBanner = mapsQuotaExceeded ? (
    <div className="sticky top-0 z-[1200] bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2 text-[12.5px] font-medium flex flex-wrap items-center justify-center gap-2 text-center">
      <span>Google Maps has reached its free daily quota limit for this preview key.</span>
      <a
        href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
        target="_blank"
        rel="noopener noreferrer"
        className="underline font-bold text-amber-900 hover:text-black"
      >
        Learn how to resolve quota errors
      </a>
    </div>
  ) : null;

  // Unified Role-Based Auth Portal (Customer / Shopkeeper / Admin)
  if (portalMode === 'auth') {
    return (
      <>
        {mapsQuotaBanner}
        <AuthPortalPage
          firebaseUser={firebaseUser}
          profile={dbProfile}
          authLoading={authLoading}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onProfileReady={(prof) => {
            setDbProfile(prof);
            openRoleDesktop(prof.role);
          }}
          onBackToStore={() => setPortalMode('storefront')}
          onGoToDashboard={(targetRole) => openRoleDesktop(targetRole)}
          onShowToast={showToast}
        />
        <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
      </>
    );
  }

  // Strictly role-gated Customer Desktop
  if (portalMode === 'customer-desktop') {
    if (!firebaseUser || !dbProfile || dbProfile.role !== 'customer') {
      return (
        <>
          {mapsQuotaBanner}
          <AuthPortalPage
            firebaseUser={firebaseUser}
            profile={dbProfile}
            authLoading={authLoading}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onProfileReady={(prof) => {
              setDbProfile(prof);
              openRoleDesktop(prof.role);
            }}
            onBackToStore={() => setPortalMode('storefront')}
            onGoToDashboard={(targetRole) => openRoleDesktop(targetRole)}
            onShowToast={showToast}
          />
          <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
        </>
      );
    }
    return (
      <>
        {mapsQuotaBanner}
        <CustomerDesktop
          profile={dbProfile}
          shops={dbShops}
          products={dbProducts}
          offers={dbOffers}
          bundledOffers={offers}
          orders={dbOrders}
          addresses={dbAddresses}
          wishlist={dbWishlist}
          cart={dbCart}
          reviews={dbReviews}
          messages={dbMessages}
          customerLat={location.lat}
          customerLng={location.lng}
          onProfileUpdated={(next) => setDbProfile(next)}
          onBackToStorefront={() => setPortalMode('storefront')}
          onSignOut={handleSignOut}
          onShowToast={showToast}
        />
        <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
      </>
    );
  }

  // Strictly role-gated Shopkeeper Desktop
  if (portalMode === 'shopkeeper-desktop') {
    if (!firebaseUser || !dbProfile || dbProfile.role !== 'shopkeeper') {
      return (
        <>
          {mapsQuotaBanner}
          <AuthPortalPage
            firebaseUser={firebaseUser}
            profile={dbProfile}
            authLoading={authLoading}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onProfileReady={(prof) => {
              setDbProfile(prof);
              openRoleDesktop(prof.role);
            }}
            onBackToStore={() => setPortalMode('storefront')}
            onGoToDashboard={(targetRole) => openRoleDesktop(targetRole)}
            onShowToast={showToast}
          />
          <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
        </>
      );
    }
    const myShop = dbShops.find((s) => s.ownerId === firebaseUser.uid) || null;
    return (
      <>
        {mapsQuotaBanner}
        <ShopkeeperDesktop
          profile={dbProfile}
          shop={myShop}
          products={dbProducts}
          offers={dbOffers}
          orders={dbOrders}
          reviews={dbReviews}
          messages={dbMessages}
          onProfileUpdated={(next) => setDbProfile(next)}
          onBackToStorefront={() => setPortalMode('storefront')}
          onSignOut={handleSignOut}
          onShowToast={showToast}
        />
        <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
      </>
    );
  }

  // Strictly role-gated live Admin Desktop
  if (portalMode === 'admin-desktop') {
    if (!firebaseUser || !dbProfile || dbProfile.role !== 'admin') {
      return (
        <>
          {mapsQuotaBanner}
          <AuthPortalPage
            firebaseUser={firebaseUser}
            profile={dbProfile}
            authLoading={authLoading}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onProfileReady={(prof) => {
              setDbProfile(prof);
              openRoleDesktop(prof.role);
            }}
            onBackToStore={() => setPortalMode('storefront')}
            onGoToDashboard={(targetRole) => openRoleDesktop(targetRole)}
            onShowToast={showToast}
          />
          <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
        </>
      );
    }
    return (
      <>
        {mapsQuotaBanner}
        <AdminDashboard
          shops={shops}
          products={products}
          orders={orders}
          liveShops={dbShops}
          liveUsers={dbAllUsers}
          liveOrders={dbOrders}
          liveProductsCount={dbProducts.length}
          festivalCampaigns={festivalCampaigns}
          onSwitchToCustomer={() => setPortalMode('storefront')}
          onSignOut={handleSignOut}
          onToggleShopStatus={(id) =>
            setShops((prev) =>
              prev.map((s) =>
                s.id === id ? { ...s, status: s.status === 'Approved' ? 'Pending' : 'Approved' } : s
              )
            )
          }
          onToggleLiveShopApproval={(shopId, nextStatus) => {
            adminToggleShopApproval(shopId, nextStatus).catch(() =>
              showToast('Could not update shop approval status.')
            );
          }}
          onSaveFestivalCampaign={handleSaveFestivalCampaign}
          onToggleFestivalActive={handleToggleFestivalActive}
          onToggleFestivalOverride={handleToggleFestivalOverride}
          onDeleteFestivalCampaign={handleDeleteFestivalCampaign}
          onResetFestivalCalendar={handleResetFestivalCalendar}
          onShowToast={showToast}
        />
        <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
      </>
    );
  }

  // Shopkeeper / Admin portal rendering
  if (role === 'shopkeeper') {
    return (
      <>
        <ShopkeeperDashboard
          shops={shops}
          products={products}
          orders={orders}
          onSwitchToCustomer={() => setRole('customer')}
          onAddProduct={(p) => setProducts((prev) => [p, ...prev])}
          onToggleStock={(id) =>
            setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: !p.stock } : p)))
          }
          onUpdatePrice={(id, price) =>
            setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, price } : p)))
          }
          onDeleteProduct={(id) => {
            setProducts((prev) => prev.filter((p) => p.id !== id));
            showToast('Product removed.');
          }}
          onUpdateOrderStatus={(id, status) =>
            setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)))
          }
          onUpdateShopRadius={(id, maxDeliveryRadiusKm) =>
            setShops((prev) => prev.map((s) => (s.id === id ? { ...s, maxDeliveryRadiusKm } : s)))
          }
          onShowToast={showToast}
        />
        <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
      </>
    );
  }

  if (role === 'admin') {
    return (
      <>
        <AdminDashboard
          shops={shops}
          products={products}
          orders={orders}
          festivalCampaigns={festivalCampaigns}
          onSwitchToCustomer={() => setRole('customer')}
          onToggleShopStatus={(id) =>
            setShops((prev) =>
              prev.map((s) =>
                s.id === id ? { ...s, status: s.status === 'Approved' ? 'Pending' : 'Approved' } : s
              )
            )
          }
          onSaveFestivalCampaign={handleSaveFestivalCampaign}
          onToggleFestivalActive={handleToggleFestivalActive}
          onToggleFestivalOverride={handleToggleFestivalOverride}
          onDeleteFestivalCampaign={handleDeleteFestivalCampaign}
          onResetFestivalCalendar={handleResetFestivalCalendar}
          onShowToast={showToast}
        />
        <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
      </>
    );
  }

  const handleCategoryPick = (catId: string) => {
    setSelectedCategory(catId);
    setSelectedShopFilter('All');
    if (catId === 'All') {
      setView('home');
    } else {
      setView('products');
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#1F1F1F] flex flex-col pb-[68px] md:pb-0">
      {mapsQuotaBanner}
      {/* ========================================================= */}
      {/* 1. STICKY TOP HEADER — BLINKIT YELLOW (#F8CB46)           */}
      {/* ========================================================= */}
      <header className="sticky top-0 z-50 bg-[#F8CB46] border-b border-[#E5B832]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 flex flex-wrap md:flex-nowrap items-center gap-2.5 md:gap-5">
          {/* Left: Logo + Delivery Location */}
          <div className="flex items-center gap-3 md:gap-5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => {
                setView('home');
                setSelectedCategory('All');
                setSelectedShopFilter('All');
                setSearchQuery('');
              }}
              className="text-[20px] sm:text-[23px] font-extrabold tracking-tight leading-none whitespace-nowrap shrink-0"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              <span className="text-[#1F1F1F]">grama</span>
              <span className="text-[#0C831F]">mart</span>
            </button>

            <div className="hidden sm:block h-7 w-px bg-[#1F1F1F]/15 shrink-0" />

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="text-left min-w-0 max-w-[175px] sm:max-w-[205px] hover:opacity-80 transition-opacity"
            >
              <p className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#1F1F1F] leading-tight whitespace-nowrap">
                Delivery in 10 minutes
              </p>
              <p className="text-[11px] sm:text-[11.5px] text-[#333333] leading-tight flex items-center gap-0.5 truncate mt-0.5">
                <span className="truncate">
                  {location.city}, {location.state}
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#1F1F1F]" />
              </p>
            </button>
          </div>

          {/* Right controls on mobile sit next to logo; on desktop sit after search */}
          <div className="flex items-center gap-2.5 ml-auto md:order-3 shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="text-[13.5px] font-semibold text-[#1F1F1F] hover:text-[#0C831F] px-2 py-1.5 whitespace-nowrap transition-colors"
            >
              {dbProfile ? dbProfile.name.split(' ')[0] : 'Login'}
            </button>
            {dbProfile && (
              <button
                type="button"
                onClick={() => openRoleDesktop(dbProfile.role)}
                className="hidden sm:inline-flex items-center h-9 px-3 rounded-lg bg-white/90 hover:bg-white text-[#0C831F] border border-[#0C831F]/25 text-[12px] font-bold whitespace-nowrap transition-colors"
              >
                {dbProfile.role === 'shopkeeper'
                  ? 'Shop Desktop'
                  : dbProfile.role === 'admin'
                  ? 'Admin Panel'
                  : 'My Desktop'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setView('cart')}
              className="inline-flex items-center gap-2 bg-[#0C831F] hover:bg-[#096818] text-white px-3 sm:px-4 h-10 sm:h-11 rounded-lg font-bold text-[13px] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-4 h-4 shrink-0" />
              {cartCount === 0 ? (
                <span>My Cart</span>
              ) : (
                <span className="flex flex-col items-start leading-none text-left">
                  <span className="text-[10.5px] font-semibold tabular-nums">{cartCount} item{cartCount > 1 ? 's' : ''}</span>
                  <span className="text-[12px] font-bold tabular-nums mt-0.5">₹{cartSubtotal}</span>
                </span>
              )}
            </button>
          </div>

          {/* Center: Big white rounded search bar with Search + Mic */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setView('products');
            }}
            className="w-full md:flex-1 md:order-2 flex items-center bg-white rounded-xl h-10 sm:h-11 px-3 border border-[#E5E5E5] focus-within:border-[#0C831F] transition-colors"
          >
            <Search className="w-4 h-4 text-[#666666] shrink-0 mr-2.5" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim() && view !== 'products') {
                  setView('products');
                }
              }}
              placeholder='Search "milk", "rice", "atta", "vegetables"'
              className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-[#1F1F1F] placeholder:text-[#777777]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="p-1 text-[#666666] hover:text-[#1F1F1F]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleHeaderVoiceSearch}
              aria-label="Voice search"
              title="Search by voice"
              className={`ml-1 p-1.5 rounded-full transition-colors shrink-0 ${
                isSearchListening
                  ? 'bg-red-600 text-white gm-mic-listening'
                  : 'text-[#0C831F] hover:bg-[#E8F5E9]'
              }`}
            >
              {isSearchListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </form>
        </div>

        {/* Slim secondary quick links bar on desktop */}
        <div className="hidden md:block bg-white border-b border-[#EFEFEF]">
          <div className="max-w-[1440px] mx-auto px-6 h-9 flex items-center justify-between text-[12px]">
            <nav className="flex items-center gap-5">
              {[
                { id: 'home', label: 'Home' },
                { id: 'categories', label: 'Categories' },
                { id: 'shops', label: 'Nearby Shops' },
                { id: 'map', label: 'Live Map' },
                { id: 'offers', label: 'Offers' },
                { id: 'orders', label: 'My Orders' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => setView(link.id as ViewName)}
                  className={`font-semibold transition-colors whitespace-nowrap py-1 border-b-2 ${
                    view === link.id
                      ? 'text-[#0C831F] border-[#0C831F]'
                      : 'text-[#555555] border-transparent hover:text-[#0C831F]'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </nav>
            <div className="flex items-center gap-1.5 text-[#666666]">
              <MapPin className="w-3.5 h-3.5 text-[#0C831F]" />
              <span>
                {shopsWithDistance.filter((s) => s.isDeliverable).length} shops delivering to {location.locality || location.city}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ========================================================= */}
      {/* 2. CATEGORY STRIP (White background, horizontal scroll)   */}
      {/* ========================================================= */}
      {(view === 'home' || view === 'products') && (
        <section className="bg-white border-b border-[#EFEFEF]">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 flex items-stretch gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
            {categoryStripItems.map((cat) => {
              const isSelected = selectedCategory === cat.id && (cat.id === 'All' ? view === 'home' || view === 'products' : view === 'products');
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryPick(cat.id)}
                  className={`flex flex-col items-center shrink-0 min-w-[70px] sm:min-w-[82px] px-2 pt-1.5 pb-1.5 rounded-t-lg border-b-2 transition-colors ${
                    isSelected
                      ? 'bg-[#E8F5E9] border-[#0C831F] text-[#0C831F]'
                      : 'bg-white border-transparent text-[#333333] hover:bg-[#F7F7F7]'
                  }`}
                >
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-[#F5F5F5] overflow-hidden mb-1 flex items-center justify-center">
                    <img
                      src={cat.image}
                      alt={cat.label}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className={`text-[10.5px] sm:text-[11px] leading-tight text-center whitespace-nowrap ${isSelected ? 'font-bold' : 'font-medium'}`}>
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ========================================================= */}
      {/* MAIN CONTENT AREA                                         */}
      {/* ========================================================= */}
      <main className="flex-1 bg-white">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-5">

          {/* ===================== HOME VIEW ===================== */}
          {view === 'home' && (
            <div className="space-y-6 sm:space-y-7">
              {/* Automatic Date-Based Indian Festival Banner Carousel */}
              <FestivalBannerCarousel
                campaigns={activeFestivalData.campaigns}
                isFallback={activeFestivalData.isFallback}
                products={productsWithMeta}
                getItemQty={getItemQty}
                onAddToCart={handleAddToCart}
                onDecrementCart={handleDecrementCart}
                onSelectProduct={setActiveProduct}
                onShopCategory={(cat) => {
                  setSelectedCategory(cat);
                  setSelectedShopFilter('All');
                  setView('products');
                }}
                onApplyPromo={handleBannerApplyPromo}
              />

              {/* 3. THREE SMALL COLORFUL OFFER BANNERS IN A ROW */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                {/* Banner 1: Green */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('Vegetables');
                    setView('products');
                  }}
                  className="text-left rounded-2xl p-4 sm:p-5 bg-[#0C831F] text-white flex items-center justify-between gap-3 overflow-hidden hover:opacity-95 transition-opacity min-h-[112px]"
                >
                  <div className="min-w-0">
                    <p className="text-[16px] sm:text-[17px] font-bold leading-snug" style={{ fontFamily: "'Poppins', sans-serif" }}>
                      Fresh Vegetables
                    </p>
                    <p className="text-[12.5px] text-white/90 font-medium mt-0.5">
                      Up to 40% OFF · Farm direct
                    </p>
                    <span className="inline-block mt-2.5 bg-white text-[#0C831F] text-[11px] font-bold px-2.5 py-1 rounded-md">
                      Shop Now
                    </span>
                  </div>
                  <img
                    src={CATEGORY_IMAGES.vegetables}
                    alt="Fresh vegetables"
                    className="w-20 h-20 sm:w-22 sm:h-22 rounded-xl object-cover shrink-0 bg-white/10"
                  />
                </button>

                {/* Banner 2: Blue */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('Dairy & Bread');
                    setView('products');
                  }}
                  className="text-left rounded-2xl p-4 sm:p-5 bg-[#1976D2] text-white flex items-center justify-between gap-3 overflow-hidden hover:opacity-95 transition-opacity min-h-[112px]"
                >
                  <div className="min-w-0">
                    <p className="text-[16px] sm:text-[17px] font-bold leading-snug" style={{ fontFamily: "'Poppins', sans-serif" }}>
                      Daily Dairy Essentials
                    </p>
                    <p className="text-[12.5px] text-white/90 font-medium mt-0.5">
                      Milk, bread, curd &amp; eggs in 10 mins
                    </p>
                    <span className="inline-block mt-2.5 bg-white text-[#1976D2] text-[11px] font-bold px-2.5 py-1 rounded-md">
                      Order Fresh
                    </span>
                  </div>
                  <img
                    src={CATEGORY_IMAGES.dairy}
                    alt="Daily dairy essentials"
                    className="w-20 h-20 sm:w-22 sm:h-22 rounded-xl object-cover shrink-0 bg-white/10"
                  />
                </button>

                {/* Banner 3: Orange */}
                <button
                  type="button"
                  onClick={() => setView('shops')}
                  className="text-left rounded-2xl p-4 sm:p-5 bg-[#F26B1D] text-white flex items-center justify-between gap-3 overflow-hidden hover:opacity-95 transition-opacity min-h-[112px]"
                >
                  <div className="min-w-0">
                    <p className="text-[16px] sm:text-[17px] font-bold leading-snug" style={{ fontFamily: "'Poppins', sans-serif" }}>
                      Nearby Shops in {location.city}
                    </p>
                    <p className="text-[12.5px] text-white/90 font-medium mt-0.5">
                      {shopsWithDistance.length} trusted local stores near you
                    </p>
                    <span className="inline-block mt-2.5 bg-white text-[#F26B1D] text-[11px] font-bold px-2.5 py-1 rounded-md">
                      Explore Shops
                    </span>
                  </div>
                  <img
                    src={CATEGORY_IMAGES.grains}
                    alt="Nearby shops in Gokak"
                    className="w-20 h-20 sm:w-22 sm:h-22 rounded-xl object-cover shrink-0 bg-white/10"
                  />
                </button>
              </section>

              {/* 4. PRODUCT SECTIONS (Exact Blinkit grid: 3 mobile, 4 sm, 5 md, 6 lg, 7 xl) */}
              {PRODUCT_SECTIONS.map((sec) => {
                const sectionProducts = productsWithMeta.filter((p) => p.section === sec.title);
                if (sectionProducts.length === 0) return null;
                return (
                  <section key={sec.title}>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-[16px] sm:text-[18px] font-bold text-[#1F1F1F] tracking-tight">
                        {sec.title}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory(sec.category);
                          setSelectedShopFilter('All');
                          setView('products');
                        }}
                        className="text-[13px] font-semibold text-[#0C831F] hover:text-[#096818] inline-flex items-center gap-0.5 whitespace-nowrap"
                      >
                        see all
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3">
                      {sectionProducts.slice(0, 7).map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          qty={getItemQty(product.id)}
                          onAdd={handleAddToCart}
                          onDecrement={handleDecrementCart}
                          onSelect={setActiveProduct}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}

              {/* 5. NEARBY SHOPS SECTION (Blinkit-style white store cards) */}
              <section className="pt-2">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-[16px] sm:text-[18px] font-bold text-[#1F1F1F]">
                      Nearby Shops in {location.city}
                    </h2>
                    <p className="text-[12px] text-[#666666] mt-0.5">
                      Order directly from your trusted neighborhood stores
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setView('map')}
                      className="hidden sm:inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1F1F1F] hover:text-[#0C831F]"
                    >
                      <MapIcon className="w-3.5 h-3.5 text-[#0C831F]" />
                      Live Map
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('shops')}
                      className="text-[13px] font-semibold text-[#0C831F] hover:text-[#096818] inline-flex items-center gap-0.5 whitespace-nowrap"
                    >
                      see all
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  {shopsWithDistance.map((shop) => (
                    <button
                      key={shop.id}
                      type="button"
                      onClick={() => {
                        setSelectedShopFilter(shop.name);
                        setSelectedCategory('All');
                        setView('products');
                      }}
                      className="text-left bg-white border border-[#E8E8E8] rounded-xl overflow-hidden hover:shadow-[0_6px_18px_rgba(0,0,0,0.07)] transition-shadow flex flex-col"
                    >
                      <div className="h-32 w-full bg-[#F5F5F5] relative overflow-hidden">
                        <GroceryImage
                          src={shop.image}
                          fallbackSrc={CATEGORY_IMAGES.vegetables}
                          alt={shop.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-2 left-2 bg-white/95 text-[#1F1F1F] text-[10.5px] font-bold px-2 py-0.5 rounded shadow-sm flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#0C831F]" />
                          {shop.deliveryTime}
                        </span>
                      </div>
                      <div className="p-3 flex flex-col flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[14px] font-bold text-[#1F1F1F] leading-snug line-clamp-1">
                            {shop.name}
                          </h3>
                          <span className="inline-flex items-center gap-0.5 bg-[#0C831F] text-white text-[10.5px] font-bold px-1.5 py-0.5 rounded shrink-0 tabular-nums">
                            <Star className="w-2.5 h-2.5 fill-white" />
                            {shop.rating}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#666666] mt-1 truncate">{shop.area}</p>
                        <div className="mt-2 pt-2 border-t border-[#F0F0F0] flex items-center justify-between text-[11.5px]">
                          <span className="font-semibold text-[#1F1F1F] tabular-nums">
                            {shop.distanceKm} km away
                          </span>
                          <span className="font-bold text-[#0C831F]">View store →</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ===================== PRODUCTS VIEW ===================== */}
          {view === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
                <div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setView('home');
                        setSelectedCategory('All');
                        setSelectedShopFilter('All');
                        setSearchQuery('');
                      }}
                      className="p-1 rounded-md hover:bg-[#F5F5F5] text-[#1F1F1F]"
                      aria-label="Back to home"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <h1 className="text-[18px] sm:text-[20px] font-bold text-[#1F1F1F]">
                      {searchQuery.trim()
                        ? `Results for "${searchQuery}"`
                        : selectedShopFilter !== 'All'
                        ? selectedShopFilter
                        : selectedCategory !== 'All'
                        ? selectedCategory
                        : 'All Groceries'}
                    </h1>
                  </div>
                  <p className="text-[12px] text-[#666666] mt-0.5 pl-7 tabular-nums">
                    {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'} available near {location.city}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedShopFilter}
                    onChange={(e) => setSelectedShopFilter(e.target.value)}
                    aria-label="Filter by shop"
                    className="h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[12px] font-semibold text-[#1F1F1F] outline-none focus:border-[#0C831F]"
                  >
                    <option value="All">All Shops</option>
                    {shops.map((s) => (
                      <option key={s.id} value={s.name}>{s.name}</option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="Sort products"
                    className="h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[12px] font-semibold text-[#1F1F1F] outline-none focus:border-[#0C831F]"
                  >
                    <option value="popular">Popular</option>
                    <option value="price-low">Price: Low to High</option>
                    <option value="price-high">Price: High to Low</option>
                    <option value="discount">Best Discount</option>
                    <option value="distance">Nearest Shop</option>
                  </select>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="py-16 text-center bg-[#F9F9F9] rounded-2xl border border-[#EFEFEF]">
                  <p className="text-[15px] font-semibold text-[#1F1F1F]">No products match your search</p>
                  <p className="text-[12.5px] text-[#666666] mt-1">Try searching for milk, rice, tomato, or clear filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      setSelectedShopFilter('All');
                    }}
                    className="mt-4 bg-[#0C831F] text-white text-[13px] font-semibold px-4 py-2 rounded-lg"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      qty={getItemQty(product.id)}
                      onAdd={handleAddToCart}
                      onDecrement={handleDecrementCart}
                      onSelect={setActiveProduct}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================== CATEGORIES VIEW ===================== */}
          {view === 'categories' && (
            <div className="space-y-4">
              <h1 className="text-[20px] font-bold text-[#1F1F1F]">Shop by Category</h1>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                {categoryStripItems.filter((c) => c.id !== 'All').map((cat) => {
                  const count = products.filter((p) => p.category === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        setView('products');
                      }}
                      className="bg-white border border-[#E8E8E8] rounded-xl p-3 flex flex-col items-center hover:border-[#0C831F] hover:shadow-sm transition-all"
                    >
                      <div className="w-full aspect-square bg-[#F7F7F7] rounded-lg overflow-hidden mb-2">
                        <img src={cat.image} alt={cat.label} className="w-full h-full object-cover" />
                      </div>
                      <p className="text-[12.5px] font-semibold text-[#1F1F1F] text-center">{cat.label}</p>
                      <p className="text-[10.5px] text-[#666666] mt-0.5 tabular-nums">{count} items</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===================== NEARBY SHOPS VIEW ===================== */}
          {view === 'shops' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-[20px] font-bold text-[#1F1F1F]">
                    Nearby Shops in {location.city}
                  </h1>
                  <p className="text-[12.5px] text-[#666666]">
                    Delivering to {location.locality}, {location.district} ({location.pinCode})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('map')}
                  className="inline-flex items-center gap-1.5 bg-[#0C831F] text-white text-[12.5px] font-semibold px-3.5 py-2 rounded-lg"
                >
                  <MapIcon className="w-4 h-4" />
                  View on Map
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {shopsWithDistance.map((shop) => (
                  <div
                    key={shop.id}
                    className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
                  >
                    <div className="h-36 bg-[#F5F5F5] relative">
                      <GroceryImage
                        src={shop.image}
                        fallbackSrc={CATEGORY_IMAGES.vegetables}
                        alt={shop.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2.5 left-2.5 bg-white text-[#0C831F] text-[10.5px] font-bold px-2 py-0.5 rounded shadow-sm tabular-nums">
                        {shop.distanceKm} km away
                      </span>
                      <span className="absolute top-2.5 right-2.5 bg-[#0C831F] text-white text-[10.5px] font-bold px-2 py-0.5 rounded inline-flex items-center gap-0.5 tabular-nums">
                        <Star className="w-2.5 h-2.5 fill-white" />
                        {shop.rating}
                      </span>
                    </div>
                    <div className="p-4 flex flex-col flex-1">
                      <h2 className="text-[15.5px] font-bold text-[#1F1F1F]">{shop.name}</h2>
                      <p className="text-[12px] text-[#666666] mt-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#0C831F] shrink-0" />
                        {shop.address}
                      </p>
                      <p className="text-[11.5px] text-[#666666] mt-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#666666] shrink-0" />
                        {shop.hours} · Delivery {shop.deliveryTime}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShopFilter(shop.name);
                          setSelectedCategory('All');
                          setView('products');
                        }}
                        className="mt-4 w-full h-9 rounded-lg border border-[#0C831F] text-[#0C831F] hover:bg-[#0C831F] hover:text-white font-bold text-[12.5px] transition-colors"
                      >
                        Browse Store Products
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== LIVE MAP VIEW ===================== */}
          {view === 'map' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-[20px] font-bold text-[#1F1F1F]">Live Grocery Stores Map</h1>
                  <p className="text-[12.5px] text-[#666666]">
                    Click anywhere on the map to update your delivery pin in {location.city}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={isDetectingGps}
                  className="inline-flex items-center gap-1.5 bg-[#0C831F] text-white text-[12.5px] font-semibold px-3.5 py-2 rounded-lg"
                >
                  <LocateFixed className="w-4 h-4" />
                  {isDetectingGps ? 'Detecting...' : 'Use My GPS'}
                </button>
              </div>
              <div className="h-[480px] sm:h-[540px] w-full">
                <InteractiveGroceryMap
                  userLocation={location}
                  shops={shopsWithDistance}
                  interactiveSelection
                  onSelectLocation={(coords) => {
                    setLocation((prev) => ({
                      ...prev,
                      lat: coords.lat,
                      lng: coords.lng,
                      locality: `Pinned (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`,
                    }));
                    showToast('Delivery location pin updated.');
                  }}
                />
              </div>
            </div>
          )}

          {/* ===================== OFFERS VIEW ===================== */}
          {view === 'offers' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-[20px] font-bold text-[#1F1F1F]">Offers &amp; Coupons</h1>
                <p className="text-[12.5px] text-[#666666]">Apply coupon codes at checkout for instant savings.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {offers.map((offer) => (
                  <div key={offer.id} className="bg-white border border-[#E8E8E8] rounded-xl p-4 flex gap-4 items-center">
                    <img
                      src={offer.image}
                      alt={offer.title}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover bg-[#F7F7F7] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="inline-flex items-center gap-1 bg-[#E8F5E9] text-[#0C831F] text-[10.5px] font-bold px-2 py-0.5 rounded">
                        <Tag className="w-3 h-3" /> {offer.code}
                      </span>
                      <h2 className="text-[14.5px] font-bold text-[#1F1F1F] mt-1.5 leading-snug">
                        {offer.title}
                      </h2>
                      <p className="text-[12px] text-[#666666] mt-0.5">{offer.desc}</p>
                      <div className="flex flex-wrap items-center gap-3 mt-2.5">
                        <span className="text-[11px] text-[#666666]">Min order ₹{offer.minOrder}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (cartSubtotal >= offer.minOrder) {
                              setAppliedCoupon(offer);
                              setCouponInput(offer.code);
                              setView('cart');
                              showToast(`Applied ${offer.code}!`);
                            } else {
                              setSelectedCategory(offer.category);
                              setView('products');
                              showToast(`Shop ${offer.category} (min ₹${offer.minOrder}) to use ${offer.code}`);
                            }
                          }}
                          className="text-[12px] font-bold text-[#0C831F] hover:underline"
                        >
                          {cartSubtotal >= offer.minOrder ? 'Apply in Cart →' : 'Shop Items →'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===================== MY ORDERS VIEW ===================== */}
          {view === 'orders' && (
            <div className="max-w-3xl space-y-4">
              <h1 className="text-[20px] font-bold text-[#1F1F1F]">My Orders</h1>
              {orders.length === 0 ? (
                <div className="bg-[#F9F9F9] border border-[#EFEFEF] rounded-xl p-10 text-center">
                  <p className="text-[14px] font-semibold text-[#1F1F1F]">No orders yet</p>
                  <button
                    type="button"
                    onClick={() => setView('home')}
                    className="mt-3 bg-[#0C831F] text-white text-[13px] font-semibold px-4 py-2 rounded-lg"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => (
                    <div key={ord.id} className="bg-white border border-[#E8E8E8] rounded-xl p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F2F2F2]">
                        <div>
                          <span className="text-[13.5px] font-bold text-[#1F1F1F]">{ord.id}</span>
                          <span className="text-[12px] text-[#666666] ml-2">{ord.date}</span>
                        </div>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          ord.status === 'Delivered' || ord.status === 'Completed'
                            ? 'bg-[#E8F5E9] text-[#0C831F]'
                            : 'bg-[#FFF3CD] text-[#7A5900]'
                        }`}>
                          {ord.status}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#1F1F1F] mt-2.5">{ord.items}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-[12px] text-[#666666]">
                        <span>{ord.shop} · {ord.paymentMethod || 'UPI'}</span>
                        <span className="text-[14px] font-bold text-[#1F1F1F] tabular-nums">₹{ord.total}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================== CART VIEW (Blinkit style) ===================== */}
          {view === 'cart' && (
            <div className="max-w-5xl mx-auto">
              <div className="flex items-center gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => setView('home')}
                  className="p-1.5 rounded-lg hover:bg-[#F5F5F5]"
                  aria-label="Back to shopping"
                >
                  <ArrowLeft className="w-4 h-4 text-[#1F1F1F]" />
                </button>
                <h1 className="text-[20px] font-bold text-[#1F1F1F]">
                  My Cart {cartCount > 0 ? `(${cartCount} item${cartCount > 1 ? 's' : ''})` : ''}
                </h1>
              </div>

              {cartItemsDetailed.length === 0 ? (
                <div className="bg-[#F9F9F9] border border-[#EFEFEF] rounded-2xl py-16 px-6 text-center">
                  <div className="w-14 h-14 mx-auto rounded-full bg-[#E8F5E9] text-[#0C831F] flex items-center justify-center mb-3">
                    <ShoppingCart className="w-7 h-7" />
                  </div>
                  <h2 className="text-[16px] font-bold text-[#1F1F1F]">Your cart is empty</h2>
                  <p className="text-[13px] text-[#666666] mt-1">
                    Add fresh groceries, milk, vegetables or daily essentials to get started.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('home')}
                    className="mt-5 bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold px-5 py-2.5 rounded-lg transition-colors"
                  >
                    Browse Groceries
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                  {/* Left: Items & Address */}
                  <div className="lg:col-span-2 space-y-4">
                    <div className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
                      <div className="bg-[#E8F5E9] px-4 py-2.5 flex items-center gap-2 text-[12.5px] font-semibold text-[#0C831F]">
                        <Truck className="w-4 h-4" />
                        <span>Delivery in 10 minutes · Free delivery above ₹199</span>
                      </div>

                      <div className="divide-y divide-[#F0F0F0]">
                        {cartItemsDetailed.map((item) => (
                          <div key={item.id} className="p-3.5 flex items-center gap-3">
                            <div className="w-16 h-16 bg-[#F7F7F7] rounded-lg overflow-hidden shrink-0">
                              <GroceryImage
                                src={item.image}
                                fallbackSrc={item.fallbackImage}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="text-[13px] font-semibold text-[#1F1F1F] line-clamp-1">{item.name}</h3>
                              <p className="text-[11.5px] text-[#666666]">{item.unit} · {item.shop}</p>
                              <div className="flex items-baseline gap-1.5 mt-1">
                                <span className="text-[13px] font-bold text-[#1F1F1F] tabular-nums">₹{item.price}</span>
                                {item.mrp > item.price && (
                                  <span className="text-[11px] text-[#888888] line-through tabular-nums">₹{item.mrp}</span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="h-8 rounded-md bg-[#0C831F] text-white flex items-center">
                                <button
                                  type="button"
                                  onClick={() => handleDecrementCart(item.id)}
                                  className="w-7 h-full flex items-center justify-center hover:bg-[#096818] rounded-l-md"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-[12px] font-bold w-6 text-center tabular-nums">{item.qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handleAddToCart(item.id)}
                                  className="w-7 h-full flex items-center justify-center hover:bg-[#096818] rounded-r-md"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveFromCart(item.id)}
                                aria-label={`Remove ${item.name}`}
                                className="p-1.5 text-[#888888] hover:text-red-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Delivery Address Selector */}
                    <div className="bg-white border border-[#E8E8E8] rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[14px] font-bold text-[#1F1F1F]">Delivery Address</h2>
                        <button
                          type="button"
                          onClick={() => setShowAddAddress((v) => !v)}
                          className="text-[12px] font-bold text-[#0C831F]"
                        >
                          {showAddAddress ? 'Cancel' : '+ Add New'}
                        </button>
                      </div>

                      {showAddAddress && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 bg-[#F7F7F7] rounded-lg">
                          <input
                            type="text"
                            placeholder="Label (Home / Work)"
                            value={newAddress.label}
                            onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                            className="h-9 px-3 bg-white border border-[#E8E8E8] rounded-lg text-[12.5px]"
                          />
                          <input
                            type="text"
                            placeholder="House / Plot No."
                            value={newAddress.houseNo}
                            onChange={(e) => setNewAddress({ ...newAddress, houseNo: e.target.value })}
                            className="h-9 px-3 bg-white border border-[#E8E8E8] rounded-lg text-[12.5px]"
                          />
                          <input
                            type="text"
                            placeholder="Area / Locality"
                            value={newAddress.locality}
                            onChange={(e) => setNewAddress({ ...newAddress, locality: e.target.value })}
                            className="h-9 px-3 bg-white border border-[#E8E8E8] rounded-lg text-[12.5px]"
                          />
                          <input
                            type="text"
                            placeholder="PIN Code"
                            value={newAddress.pinCode}
                            onChange={(e) => setNewAddress({ ...newAddress, pinCode: e.target.value })}
                            className="h-9 px-3 bg-white border border-[#E8E8E8] rounded-lg text-[12.5px]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newAddress.houseNo.trim()) return;
                              const created: SavedAddress = {
                                id: Date.now(),
                                label: newAddress.label || 'Home',
                                houseNo: newAddress.houseNo.trim(),
                                locality: newAddress.locality || 'Tilakwadi',
                                city: location.city,
                                district: location.district,
                                state: location.state,
                                pinCode: newAddress.pinCode || location.pinCode,
                                instructions: newAddress.instructions,
                              };
                              setSavedAddresses((prev) => [...prev, created]);
                              setSelectedAddressId(created.id);
                              setShowAddAddress(false);
                              setNewAddress({ label: 'Home', houseNo: '', locality: 'Tilakwadi', pinCode: '591307', instructions: '' });
                              showToast('Delivery address saved.');
                            }}
                            className="sm:col-span-2 h-9 bg-[#0C831F] text-white text-[12.5px] font-bold rounded-lg"
                          >
                            Save Address
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {savedAddresses.map((addr) => {
                          const selected = addr.id === selectedAddressId;
                          return (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => setSelectedAddressId(addr.id)}
                              className={`text-left p-3 rounded-lg border transition-colors ${
                                selected
                                  ? 'border-[#0C831F] bg-[#E8F5E9]/60'
                                  : 'border-[#E8E8E8] bg-white hover:border-[#CCCCCC]'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[12px] font-bold text-[#1F1F1F]">{addr.label}</span>
                                {selected && <Check className="w-3.5 h-3.5 text-[#0C831F]" />}
                              </div>
                              <p className="text-[11.5px] text-[#666666] mt-0.5 leading-snug">
                                {addr.houseNo}, {addr.locality}, {addr.city} - {addr.pinCode}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Right: Coupon + Bill details + Place order */}
                  <div className="space-y-4">
                    {/* Coupon */}
                    <div className="bg-white border border-[#E8E8E8] rounded-xl p-4">
                      <h2 className="text-[13.5px] font-bold text-[#1F1F1F] mb-2">Apply Coupon</h2>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="e.g. VEG40, OIL25"
                          className="flex-1 min-w-0 h-9 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[12.5px] uppercase outline-none focus:border-[#0C831F]"
                        />
                        <button
                          type="button"
                          onClick={() => handleApplyCoupon(couponInput)}
                          className="px-3.5 h-9 bg-[#0C831F] text-white text-[12px] font-bold rounded-lg shrink-0"
                        >
                          Apply
                        </button>
                      </div>
                      {appliedCoupon && (
                        <div className="mt-2 flex items-center justify-between text-[11.5px] text-[#0C831F] font-semibold">
                          <span>Applied {appliedCoupon.code} (-₹{couponDiscount})</span>
                          <button type="button" onClick={() => setAppliedCoupon(null)} className="text-red-600">Remove</button>
                        </div>
                      )}
                    </div>

                    {/* Bill Details */}
                    <div className="bg-white border border-[#E8E8E8] rounded-xl p-4 space-y-2.5 text-[13px]">
                      <h2 className="text-[14px] font-bold text-[#1F1F1F] mb-1">Bill Details</h2>
                      <div className="flex justify-between text-[#555555]">
                        <span>Items total</span>
                        <span className="tabular-nums">
                          {cartMrpTotal > cartSubtotal && (
                            <span className="line-through text-[#888888] mr-1.5">₹{cartMrpTotal}</span>
                          )}
                          ₹{cartSubtotal}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#555555]">
                        <span>Delivery charge</span>
                        <span className={`tabular-nums ${deliveryFee === 0 ? 'text-[#0C831F] font-semibold' : ''}`}>
                          {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#555555]">
                        <span>Handling charge</span>
                        <span className="tabular-nums">₹{handlingFee}</span>
                      </div>
                      {couponDiscount > 0 && (
                        <div className="flex justify-between text-[#0C831F] font-semibold">
                          <span>Coupon discount</span>
                          <span className="tabular-nums">-₹{couponDiscount}</span>
                        </div>
                      )}
                      <div className="pt-2.5 border-t border-[#E8E8E8] flex justify-between text-[15px] font-bold text-[#1F1F1F]">
                        <span>Grand total</span>
                        <span className="tabular-nums">₹{grandTotal}</span>
                      </div>
                      {productSavings + couponDiscount > 0 && (
                        <div className="bg-[#E8F5E9] text-[#0C831F] text-[11.5px] font-semibold px-3 py-2 rounded-lg text-center">
                          Your total savings: ₹{productSavings + couponDiscount}
                        </div>
                      )}

                      {/* Payment */}
                      <div className="pt-2">
                        <p className="text-[12px] font-semibold text-[#666666] mb-2 flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#0C831F]" /> Payment Method
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['UPI', 'Cash on Delivery', 'Card'] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setPaymentMethod(m)}
                              className={`text-[11px] font-semibold py-2 px-1 rounded-lg border transition-colors ${
                                paymentMethod === m
                                  ? 'border-[#0C831F] bg-[#E8F5E9] text-[#0C831F]'
                                  : 'border-[#E8E8E8] text-[#555555] bg-white'
                              }`}
                            >
                              {m === 'Cash on Delivery' ? 'COD' : m}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handlePlaceOrder}
                        className="w-full h-11 mt-2 bg-[#0C831F] hover:bg-[#096818] text-white font-bold text-[13.5px] rounded-lg flex items-center justify-between px-4 transition-colors"
                      >
                        <span className="tabular-nums">₹{grandTotal} TOTAL</span>
                        <span>Place Order →</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Clean Compact Footer */}
      <footer className="bg-[#F5F5F5] border-t border-[#E8E8E8] mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#666666]">
          <div>
            <span className="font-extrabold text-[15px]" style={{ fontFamily: "'Poppins', sans-serif" }}>
              <span className="text-[#1F1F1F]">grama</span>
              <span className="text-[#0C831F]">mart</span>
            </span>
            <p className="mt-1">Connecting {location.city}, {location.district} with local grocery stores in 10 minutes.</p>
          </div>
          <div className="flex flex-wrap gap-4 font-semibold text-[#444444]">
            <button type="button" onClick={() => setView('shops')} className="hover:text-[#0C831F]">Nearby Shops</button>
            <button type="button" onClick={() => setView('map')} className="hover:text-[#0C831F]">Live Map</button>
            <button type="button" onClick={() => setView('offers')} className="hover:text-[#0C831F]">Offers</button>
            <button type="button" onClick={() => setAuthModalOpen(true)} className="hover:text-[#0C831F]">Partner / Admin</button>
          </div>
        </div>
      </footer>

      {/* ========================================================= */}
      {/* 6. FIXED MOBILE BOTTOM NAVIGATION BAR                     */}
      {/* ========================================================= */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-[800] bg-white border-t border-[#E8E8E8] h-[60px] grid grid-cols-5"
      >
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'categories', label: 'Categories', icon: LayoutGrid },
          { id: 'shops', label: 'Nearby Shops', icon: Store },
          { id: 'offers', label: 'Offers', icon: Percent },
          { id: 'orders', label: 'My Orders', icon: Package },
        ].map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id as ViewName)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] transition-colors ${
                active ? 'text-[#0C831F] font-bold' : 'text-[#666666] font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ========================================================= */}
      {/* 8. FLOATING AI VOICE & CHAT ASSISTANT (Dual buttons)      */}
      {/* ========================================================= */}
      <FloatingAssistant
        products={productsWithMeta}
        shops={shopsWithDistance}
        offers={[
          ...activeFestivalData.campaigns
            .filter((c) => c.active && c.promoCode)
            .map((c, idx) => ({
              id: 8000 + idx,
              code: c.promoCode,
              title: `${c.name} — ${c.discountLabel}`,
              category: c.targetCategory,
              discountPct: 15,
              minOrder: 199,
              validTill: c.endDate,
              shop: 'All Grama Mart Stores',
              image: c.image,
              desc: c.subtitle,
            })),
          ...offers,
        ]}
        orders={orders}
        cartItems={cartItemsDetailed.map((i) => ({
          id: i.id,
          name: i.name,
          qty: i.qty,
          price: i.price,
        }))}
        location={location}
        user={currentUser}
        getItemQty={getItemQty}
        onAddToCart={handleAddToCart}
        onDecrementCart={handleDecrementCart}
        onNavigate={(v) => setView(v as ViewName)}
        onFilterCategory={(cat) => {
          setSelectedCategory(cat);
          setSelectedShopFilter('All');
        }}
        onShowToast={showToast}
      />

      {/* ===================== LOCATION MODAL ===================== */}
      {locationModalOpen && (
        <div
          className="fixed inset-0 z-[1000] bg-black/45 flex items-center justify-center p-4"
          onClick={() => setLocationModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md max-h-[85vh] overflow-y-auto p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[16px] font-bold text-[#1F1F1F]">Change Delivery Location</h2>
              <button type="button" onClick={() => setLocationModalOpen(false)} className="p-1 text-[#666666] hover:text-[#1F1F1F]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={isDetectingGps}
              className="w-full h-10 bg-[#0C831F] hover:bg-[#096818] text-white font-semibold text-[13px] rounded-lg flex items-center justify-center gap-2 mb-4"
            >
              <LocateFixed className="w-4 h-4" />
              {isDetectingGps ? 'Detecting GPS...' : 'Detect my current location'}
            </button>

            <input
              type="text"
              value={locationSearch}
              onChange={(e) => setLocationSearch(e.target.value)}
              placeholder="Search Gokak area or PIN code..."
              className="w-full h-10 px-3 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[13px] outline-none focus:border-[#0C831F] mb-3"
            />

            <div className="space-y-1.5 mb-4">
              {popularLocations
                .filter((loc) =>
                  `${loc.name} ${loc.city} ${loc.pinCode}`.toLowerCase().includes(locationSearch.toLowerCase())
                )
                .map((loc) => (
                  <button
                    key={loc.name}
                    type="button"
                    onClick={() => {
                      setLocation({
                        city: loc.city,
                        locality: loc.locality,
                        district: loc.district,
                        state: 'Karnataka',
                        country: 'India',
                        pinCode: loc.pinCode,
                        lat: loc.lat,
                        lng: loc.lng,
                      });
                      setLocationModalOpen(false);
                      showToast(`Delivery set to ${loc.name}`);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-lg border border-[#EFEFEF] hover:border-[#0C831F] hover:bg-[#E8F5E9]/40 flex items-center justify-between text-[13px]"
                  >
                    <span className="font-medium text-[#1F1F1F] flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#0C831F]" />
                      {loc.name}
                    </span>
                    <span className="text-[11px] text-[#666666] tabular-nums">{loc.pinCode}</span>
                  </button>
                ))}
            </div>

            <div className="pt-3 border-t border-[#EFEFEF] space-y-2">
              <p className="text-[12px] font-bold text-[#1F1F1F]">Enter manually</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Area / Village"
                  value={manualLocation.locality}
                  onChange={(e) => setManualLocation({ ...manualLocation, locality: e.target.value })}
                  className="h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[12px]"
                />
                <input
                  type="text"
                  placeholder="PIN Code"
                  value={manualLocation.pinCode}
                  onChange={(e) => setManualLocation({ ...manualLocation, pinCode: e.target.value })}
                  className="h-9 px-2.5 bg-[#F5F5F5] border border-[#E8E8E8] rounded-lg text-[12px]"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setLocation((prev) => ({
                    ...prev,
                    locality: manualLocation.locality || prev.locality,
                    pinCode: manualLocation.pinCode || prev.pinCode,
                  }));
                  setLocationModalOpen(false);
                  showToast('Location updated.');
                }}
                className="w-full h-9 border border-[#0C831F] text-[#0C831F] hover:bg-[#E8F5E9] font-bold text-[12.5px] rounded-lg"
              >
                Save Location
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== LOGIN / ROLE MODAL ===================== */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-[1000] bg-black/45 flex items-center justify-center p-4"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-[#1F1F1F]">Account &amp; Role</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setAuthModalOpen(false)}
                className="p-1 text-[#666666] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C831F]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#F5F5F5] rounded-xl p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#0C831F] text-white flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[#1F1F1F] truncate">{currentUser.name}</p>
                <p className="text-[11.5px] text-[#666666] truncate">{currentUser.email}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[12px] font-semibold text-[#666666]">Select workspace</p>
              {[
                { id: 'customer', title: 'Customer Store', desc: 'Browse groceries, cart & track orders', icon: ShoppingCart },
                { id: 'shopkeeper', title: 'Shopkeeper Dashboard', desc: 'Manage products, prices & incoming orders', icon: Store },
                { id: 'admin', title: 'Admin Panel', desc: 'Approve shops & monitor platform orders', icon: ShieldCheck },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = role === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => switchRole(opt.id as 'customer' | 'shopkeeper' | 'admin')}
                    className={`w-full text-left p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                      active
                        ? 'border-[#0C831F] bg-[#E8F5E9]'
                        : 'border-[#E8E8E8] hover:border-[#0C831F]'
                    }`}
                  >
                    <Icon className="w-5 h-5 text-[#0C831F] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#1F1F1F]">{opt.title}</p>
                      <p className="text-[11px] text-[#666666]">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
              <div className="pt-2 border-t border-[#EFEFEF] space-y-2">
                <p className="text-[12px] font-semibold text-[#666666]">Dedicated Live Dashboards</p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalOpen(false);
                    if (dbProfile) {
                      openRoleDesktop(dbProfile.role);
                    } else {
                      setPortalMode('auth');
                    }
                  }}
                  className="w-full h-10 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold transition-colors"
                >
                  {dbProfile
                    ? `Open ${dbProfile.role === 'shopkeeper' ? 'Shopkeeper' : dbProfile.role === 'admin' ? 'Admin' : 'Customer'} Desktop`
                    : 'Sign In / Register (Customer & Shopkeeper)'}
                </button>
                {dbProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      handleSignOut();
                    }}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] text-[12px] font-semibold text-[#666666] hover:text-red-600"
                  >
                    Sign out ({dbProfile.email})
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== PRODUCT DETAIL MODAL ===================== */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-[1000] bg-black/45 flex items-center justify-center p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
          >
            <div className="relative bg-[#F7F7F7] h-56 flex items-center justify-center p-4">
              <GroceryImage
                src={activeProduct.image}
                fallbackSrc={activeProduct.fallbackImage}
                alt={activeProduct.name}
                className="h-full w-auto max-w-full object-contain rounded-lg"
              />
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setActiveProduct(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white shadow flex items-center justify-center text-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C831F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="inline-flex items-center gap-1 bg-[#F5F5F5] px-2 py-0.5 rounded text-[10.5px] font-bold text-[#1F1F1F]">
                <Clock className="w-3 h-3 text-[#0C831F]" />
                {activeProduct.deliveryMins} MINS
              </div>
              <h2 className="text-[17px] font-bold text-[#1F1F1F] leading-snug">{activeProduct.name}</h2>
              <p className="text-[12.5px] text-[#666666]">
                {activeProduct.unit} · {activeProduct.brand} · Sold by <span className="font-semibold text-[#1F1F1F]">{activeProduct.shop}</span>
              </p>
              <div className="flex items-center justify-between pt-3 border-t border-[#EFEFEF]">
                <div>
                  <span className="text-[20px] font-bold text-[#1F1F1F] tabular-nums">₹{activeProduct.price}</span>
                  {activeProduct.mrp > activeProduct.price && (
                    <span className="text-[13px] text-[#888888] line-through ml-2 tabular-nums">₹{activeProduct.mrp}</span>
                  )}
                </div>
                {getItemQty(activeProduct.id) === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleAddToCart(activeProduct.id)}
                    className="h-10 px-6 rounded-lg bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-bold"
                  >
                    Add to Cart
                  </button>
                ) : (
                  <div className="h-10 rounded-lg bg-[#0C831F] text-white flex items-center">
                    <button
                      type="button"
                      onClick={() => handleDecrementCart(activeProduct.id)}
                      className="w-9 h-full flex items-center justify-center hover:bg-[#096818] rounded-l-lg"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-3 font-bold text-[14px] tabular-nums">{getItemQty(activeProduct.id)}</span>
                    <button
                      type="button"
                      onClick={() => handleAddToCart(activeProduct.id)}
                      className="w-9 h-full flex items-center justify-center hover:bg-[#096818] rounded-r-lg"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      <div className={`gm-toast ${toast ? 'show' : ''}`} role="status">
        {toast}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GramaMartApp />
    </ErrorBoundary>
  );
}

