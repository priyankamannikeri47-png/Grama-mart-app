import React, { useState, useEffect } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  ShoppingBag,
  Store,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Phone,
  User,
  Home,
  LogOut,
  Loader2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { defaultLocation } from '../data/catalog';
import type { DbUserProfile, UserRole } from '../types/marketplace';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  createUserProfile,
  createOrUpdateShop,
  updateUserProfile,
} from '../lib/marketplaceService';
import { formatFriendlyAuthOrDbError } from '../lib/firebase';
import { ShopLocationPicker } from './ShopLocationMap';

interface AuthPortalPageProps {
  firebaseUser: FirebaseUser | null;
  profile: DbUserProfile | null;
  authLoading: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onProfileReady: (profile: DbUserProfile) => void;
  onBackToStore: () => void;
  onGoToDashboard: (role: UserRole) => void;
  onShowToast: (msg: string) => void;
}

const ROLE_CARDS: {
  id: UserRole;
  title: string;
  subtitle: string;
  highlights: string[];
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'customer',
    title: 'Customer',
    subtitle: 'Shop nearby groceries in 10 minutes',
    highlights: ['Live stock & prices', 'Wishlist & saved addresses', 'Real-time order tracking'],
    icon: ShoppingBag,
  },
  {
    id: 'shopkeeper',
    title: 'Shopkeeper',
    subtitle: 'Run your store & accept local orders',
    highlights: ['Products, prices & offers', 'Google Maps shop pin', 'Sales charts & customer chat'],
    icon: Store,
  },
  {
    id: 'admin',
    title: 'Admin',
    subtitle: 'Manage platform shops & festivals',
    highlights: ['Approve local stores', 'Monitor all platform orders', 'Schedule festival banners'],
    icon: ShieldCheck,
  },
];

export function AuthPortalPage({
  firebaseUser,
  profile,
  authLoading,
  onGoogleSignIn,
  onSignOut,
  onProfileReady,
  onBackToStore,
  onGoToDashboard,
  onShowToast,
}: AuthPortalPageProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('customer');
  const [signingIn, setSigningIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Profile registration fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  // Initial shop setup fields for new shopkeepers
  const [shopName, setShopName] = useState('');
  const [shopArea, setShopArea] = useState('Tilakwadi');
  const [shopCity, setShopCity] = useState(defaultLocation.city);
  const [shopAddress, setShopAddress] = useState('');
  const [shopHours, setShopHours] = useState('7:00 AM – 10:00 PM');
  const [deliveryRadius, setDeliveryRadius] = useState(8);
  const [shopCoords, setShopCoords] = useState({ lat: defaultLocation.lat, lng: defaultLocation.lng });

  const isAdminEmail =
    (firebaseUser?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    if (firebaseUser) {
      setFullName((prev) => prev || firebaseUser.displayName || '');
      if (isAdminEmail) {
        setSelectedRole('admin');
      }
    }
  }, [firebaseUser, isAdminEmail]);

  const handleSignInClick = async () => {
    setErrorMsg('');
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } catch (error) {
      setErrorMsg(formatFriendlyAuthOrDbError(error));
    } finally {
      setSigningIn(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg('');

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (selectedRole === 'admin' && !isAdminEmail) {
      setErrorMsg('Admin access is restricted to authorized administrators. Please register as Customer or Shopkeeper.');
      return;
    }
    if (selectedRole === 'shopkeeper') {
      if (shopName.trim().length < 2) {
        setErrorMsg('Please enter your grocery shop name.');
        return;
      }
      if (shopAddress.trim().length < 5) {
        setErrorMsg('Please enter your full shop address.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const targetRole: UserRole = selectedRole === 'admin' && isAdminEmail ? 'admin' : selectedRole;
      const createdProfile = await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        name: cleanName,
        phone: cleanPhone,
        address: cleanAddress || (selectedRole === 'shopkeeper' ? shopAddress.trim() : ''),
        role: targetRole,
      });

      if (targetRole === 'shopkeeper') {
        const shopId = await createOrUpdateShop(firebaseUser.uid, {
          name: shopName.trim(),
          ownerName: cleanName,
          phone: cleanPhone,
          area: shopArea.trim() || 'Main Market',
          address: shopAddress.trim(),
          city: shopCity.trim() || defaultLocation.city,
          district: defaultLocation.district,
          state: defaultLocation.state,
          pinCode: defaultLocation.pinCode,
          lat: shopCoords.lat,
          lng: shopCoords.lng,
          maxDeliveryRadiusKm: deliveryRadius,
          hours: shopHours.trim() || '7:00 AM – 10:00 PM',
          deliveryTime: '10–15 mins',
          isOpen: true,
        });
        await updateUserProfile(firebaseUser.uid, { shopId });
        createdProfile.shopId = shopId;
      }

      onProfileReady(createdProfile);
      onShowToast(
        targetRole === 'shopkeeper'
          ? 'Shopkeeper account & store created!'
          : targetRole === 'admin'
          ? 'Welcome back, Admin!'
          : 'Welcome to Grama Mart!'
      );
    } catch (error) {
      setErrorMsg(formatFriendlyAuthOrDbError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8F4] text-[#1F1F1F] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5E7EB]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#1F1F1F] hover:text-[#0C831F] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Grama Mart</span>
          </button>

          <div className="text-[21px] font-extrabold tracking-tight" style={{ fontFamily: "'Poppins', sans-serif" }}>
            <span className="text-[#1F1F1F]">grama</span>
            <span className="text-[#0C831F]">mart</span>
          </div>

          {firebaseUser ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#555555] hover:text-red-600 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          ) : (
            <div className="w-20" />
          )}
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {authLoading ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center">
            <Loader2 className="w-8 h-8 text-[#0C831F] animate-spin mx-auto" />
            <p className="text-[13.5px] text-[#555555] mt-3">Checking your session...</p>
          </div>
        ) : firebaseUser && profile ? (
          /* Signed in AND already registered */
          <div className="max-w-lg mx-auto bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-[#E8F5E9] text-[#0C831F] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-[#1F1F1F]">Welcome back, {profile.name}</h1>
              <p className="text-[13px] text-[#666666] mt-1">{profile.email}</p>
              <span className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-[#E8F5E9] text-[#0C831F] text-[12px] font-bold capitalize">
                {profile.role === 'shopkeeper' ? <Store className="w-3.5 h-3.5" /> : profile.role === 'admin' ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                {profile.role} Account
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => onGoToDashboard(profile.role)}
                className="h-11 px-4 rounded-xl bg-[#0C831F] hover:bg-[#096818] text-white text-[13.5px] font-bold transition-colors"
              >
                Open {profile.role === 'shopkeeper' ? 'Shopkeeper' : profile.role === 'admin' ? 'Admin' : 'Customer'} Desktop
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className="h-11 px-4 rounded-xl border border-[#D1D5DB] text-[#1F1F1F] hover:bg-[#F9FAFB] text-[13.5px] font-semibold transition-colors"
              >
                Browse Storefront
              </button>
            </div>
          </div>
        ) : firebaseUser && !profile ? (
          /* Signed in with Google, completing first-time role registration */
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-8 shadow-sm max-w-3xl mx-auto">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-[#EFEFEF]">
              <div>
                <h1 className="text-[22px] font-bold text-[#1F1F1F]">Complete Your Account</h1>
                <p className="text-[13px] text-[#666666] mt-1">
                  Signed in as <span className="font-semibold text-[#1F1F1F]">{firebaseUser.email}</span>. Choose your role and add your details.
                </p>
              </div>
              <span className="text-[11.5px] font-semibold text-[#0C831F] bg-[#E8F5E9] px-2.5 py-1 rounded-md">
                Step 2 of 2
              </span>
            </div>

            {errorMsg && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12.5px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleCompleteRegistration} className="mt-5 space-y-6">
              {/* Role selector */}
              <div>
                <label className="block text-[13px] font-bold text-[#1F1F1F] mb-2.5">Select Account Role</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {ROLE_CARDS.map((card) => {
                    const Icon = card.icon;
                    const disabled = card.id === 'admin' && !isAdminEmail;
                    const active = selectedRole === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedRole(card.id)}
                        className={`text-left p-3.5 rounded-xl border transition-all ${
                          disabled
                            ? 'opacity-50 cursor-not-allowed border-[#E5E7EB] bg-[#F9FAFB]'
                            : active
                            ? 'border-[#0C831F] bg-[#E8F5E9]/70 ring-1 ring-[#0C831F]'
                            : 'border-[#E5E7EB] bg-white hover:border-[#0C831F]/60'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon className={`w-4.5 h-4.5 ${active ? 'text-[#0C831F]' : 'text-[#555555]'}`} />
                          <span className="text-[13.5px] font-bold text-[#1F1F1F]">{card.title}</span>
                        </div>
                        <p className="text-[11.5px] text-[#666666] mt-1 leading-snug">
                          {disabled ? 'Authorized admins only' : card.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Personal info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#444444] mb-1.5">Full Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#444444] mb-1.5">Phone Number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-[#444444] mb-1.5">
                    {selectedRole === 'shopkeeper' ? 'Personal / Billing Address' : 'Default Delivery Address'}
                  </label>
                  <div className="relative">
                    <Home className="w-4 h-4 text-[#888888] absolute left-3 top-3" />
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House / Street, Area, City, PIN Code"
                      className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                    />
                  </div>
                </div>
              </div>

              {/* Shopkeeper store registration fields */}
              {selectedRole === 'shopkeeper' && (
                <div className="p-4 sm:p-5 rounded-xl bg-[#F9FBF9] border border-[#DCE8DC] space-y-4">
                  <div className="flex items-center gap-2 text-[#0C831F]">
                    <Store className="w-4.5 h-4.5" />
                    <h2 className="text-[14.5px] font-bold">Initial Grocery Store Details</h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block text-[12px] font-semibold text-[#444444] mb-1">Shop Name *</label>
                      <input
                        type="text"
                        required
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="e.g. Sri Lakshmi Fresh Kirana"
                        className="w-full h-10 px-3 bg-white rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#444444] mb-1">Area / Locality *</label>
                      <input
                        type="text"
                        required
                        value={shopArea}
                        onChange={(e) => setShopArea(e.target.value)}
                        placeholder="e.g. Tilakwadi"
                        className="w-full h-10 px-3 bg-white rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#444444] mb-1">City *</label>
                      <input
                        type="text"
                        required
                        value={shopCity}
                        onChange={(e) => setShopCity(e.target.value)}
                        placeholder="Gokak"
                        className="w-full h-10 px-3 bg-white rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[12px] font-semibold text-[#444444] mb-1">Full Shop Address *</label>
                      <input
                        type="text"
                        required
                        value={shopAddress}
                        onChange={(e) => setShopAddress(e.target.value)}
                        placeholder="Shop No., Main Road, Landmark, PIN Code"
                        className="w-full h-10 px-3 bg-white rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#444444] mb-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#0C831F]" /> Opening Hours
                      </label>
                      <input
                        type="text"
                        value={shopHours}
                        onChange={(e) => setShopHours(e.target.value)}
                        className="w-full h-10 px-3 bg-white rounded-lg border border-[#D1D5DB] text-[13px] outline-none focus:border-[#0C831F]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#444444] mb-1">
                        Delivery Radius: <span className="text-[#0C831F] font-bold">{deliveryRadius} km</span>
                      </label>
                      <input
                        type="range"
                        min={2}
                        max={25}
                        value={deliveryRadius}
                        onChange={(e) => setDeliveryRadius(Number(e.target.value))}
                        className="w-full accent-[#0C831F] mt-2"
                      />
                    </div>
                  </div>

                  <div>
                    <p className="text-[12px] font-semibold text-[#444444] mb-1.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#F97316]" />
                      Pin your shop on Google Maps (click or drag the marker)
                    </p>
                    <ShopLocationPicker
                      lat={shopCoords.lat}
                      lng={shopCoords.lng}
                      shopName={shopName || 'Your Shop'}
                      onSelectLocation={setShopCoords}
                      heightClass="h-[240px]"
                    />
                    <p className="text-[11px] text-[#666666] mt-1 tabular-nums">
                      Selected pin: {shopCoords.lat.toFixed(5)}, {shopCoords.lng.toFixed(5)}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-[#0C831F] hover:bg-[#096818] disabled:opacity-60 text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {selectedRole === 'shopkeeper'
                    ? 'Create Shopkeeper Account & Open Store'
                    : selectedRole === 'admin'
                    ? 'Continue to Admin Panel'
                    : 'Create Customer Account'}
                </span>
              </button>
            </form>
          </div>
        ) : (
          /* Signed-out login screen */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left branding & role overview */}
            <div className="lg:col-span-7 bg-[#0C831F] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-wider text-white/80">
                  Unified Marketplace Portal
                </p>
                <h1 className="text-[28px] sm:text-[32px] font-extrabold leading-tight mt-2" style={{ fontFamily: "'Poppins', sans-serif" }}>
                  One login for customers, shopkeepers &amp; admins
                </h1>
                <p className="text-[14px] text-white/90 mt-3 max-w-xl leading-relaxed">
                  Connect directly with neighborhood grocery stores in real time. Sign in securely to access your dedicated desktop dashboard.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ROLE_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div key={card.id} className="bg-white/10 rounded-xl p-3.5 border border-white/15">
                      <Icon className="w-5 h-5 text-[#F8CB46]" />
                      <p className="text-[13.5px] font-bold mt-2">{card.title}</p>
                      <ul className="mt-1.5 space-y-1 text-[11.5px] text-white/85">
                        {card.highlights.map((h) => (
                          <li key={h} className="leading-snug">• {h}</li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right sign-in card */}
            <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 flex flex-col justify-center shadow-sm">
              <div className="mb-5">
                <h2 className="text-[21px] font-bold text-[#1F1F1F]">Sign in or Register</h2>
                <p className="text-[13px] text-[#666666] mt-1">
                  Pick your intended workspace, then continue with Google to sign in securely.
                </p>
              </div>

              <div className="space-y-2.5 mb-5">
                {ROLE_CARDS.map((card) => {
                  const Icon = card.icon;
                  const active = selectedRole === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedRole(card.id)}
                      className={`w-full text-left p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                        active
                          ? 'border-[#0C831F] bg-[#E8F5E9]'
                          : 'border-[#E5E7EB] hover:border-[#0C831F]/60'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#0C831F] text-white' : 'bg-[#F5F5F5] text-[#555555]'
                      }`}>
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#1F1F1F]">{card.title} Desktop</p>
                        <p className="text-[11.5px] text-[#666666] truncate">{card.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12.5px] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleSignInClick}
                disabled={signingIn}
                className="w-full h-12 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-bold text-[14px] flex items-center justify-center gap-2.5 transition-colors shadow-sm"
              >
                {signingIn ? (
                  <Loader2 className="w-4.5 h-4.5 animate-spin" />
                ) : (
                  <svg className="w-4.5 h-4.5 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                )}
                <span>{signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
              </button>

              <p className="text-[11.5px] text-[#666666] mt-4 text-center leading-relaxed">
                New users complete name, phone, address, and role right after signing in. Admin access is strictly limited to authorized accounts.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
