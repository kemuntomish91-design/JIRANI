import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  ChevronRight,
  Crosshair,
  GraduationCap,
  HeartPulse,
  Lock,
  MapPin,
  MessageSquare,
  Search,
  ShieldAlert,
  ShoppingBasket,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  ASSETS,
  calculateDistanceKm,
  formatKES,
} from '../data/jiraniData';
import {
  ActiveOrder,
  AfyaFacility,
  AjiraJob,
  ElimuSchool,
  MpesaTransaction,
  ScreenId,
  SokoItem,
  UserLocation,
  UserProfile,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface HomeScreenProps {
  location: UserLocation | null;
  detectingLocation: boolean;
  user: UserProfile | null;
  onDetectLocation: () => void;
  onTriggerStkPush: (amount: number, phone: string, items: string) => void;
  onNavigate: (screen: ScreenId) => void;
  sokoItems: SokoItem[];
  afyaList: AfyaFacility[];
  ajiraList: AjiraJob[];
  elimuList: ElimuSchool[];
  transactions: MpesaTransaction[];
  activeOrder: ActiveOrder | null;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  location,
  detectingLocation,
  user,
  onDetectLocation,
  onTriggerStkPush,
  onNavigate,
  sokoItems,
  afyaList,
  ajiraList,
  elimuList,
  transactions,
  activeOrder,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [quickStkPhone, setQuickStkPhone] = useState('0712345678');
  const [quickStkAmount, setQuickStkAmount] = useState('250');

  const nearestSokoDist = useMemo(() => {
    if (!location || location.lat === null || sokoItems.length === 0) return null;
    const dists = sokoItems
      .map((item) => calculateDistanceKm(location.lat, location.lng, item.lat, item.lng))
      .filter((d): d is number => d !== null);
    return dists.length ? Math.min(...dists) : null;
  }, [location, sokoItems]);

  const nearestAfyaDist = useMemo(() => {
    if (!location || location.lat === null || afyaList.length === 0) return null;
    const dists = afyaList
      .map((item) => calculateDistanceKm(location.lat, location.lng, item.lat, item.lng))
      .filter((d): d is number => d !== null);
    return dists.length ? Math.min(...dists) : null;
  }, [location, afyaList]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { id: string; title: string; subtitle: string; screen: ScreenId }[] = [];
    sokoItems.forEach((s) => {
      if (s.name.toLowerCase().includes(q) || s.vendor.toLowerCase().includes(q) || s.cat.toLowerCase().includes(q)) {
        results.push({ id: s.id, title: s.name, subtitle: `${s.vendor} · ${formatKES(s.price)}`, screen: 'soko' });
      }
    });
    afyaList.forEach((a) => {
      if (a.name.toLowerCase().includes(q) || a.service.toLowerCase().includes(q)) {
        results.push({ id: a.id, title: a.name, subtitle: a.service, screen: 'afya' });
      }
    });
    ajiraList.forEach((j) => {
      if (j.title.toLowerCase().includes(q) || j.employer.toLowerCase().includes(q)) {
        results.push({ id: j.id, title: j.title, subtitle: `${j.employer} · ${j.pay}`, screen: 'ajira' });
      }
    });
    elimuList.forEach((e) => {
      if (e.name.toLowerCase().includes(q) || e.details.toLowerCase().includes(q)) {
        results.push({ id: e.id, title: e.name, subtitle: e.fees, screen: 'elimu' });
      }
    });
    return results.slice(0, 6);
  }, [searchQuery, sokoItems, afyaList, ajiraList, elimuList]);

  const shortArea = location ? location.name.split(',')[0] : 'Jirani';

  return (
    <div className="space-y-8">
      {/* Hero Banner with Google Maps Location Detection */}
      <section className="rounded-3xl bg-[#0B1E2D] text-white p-6 sm:p-8 lg:p-10">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 text-sm font-medium text-white">
                <MapPin className="w-4 h-4 text-[#4ADE80] shrink-0" />
                <span className="truncate max-w-[280px]">
                  {detectingLocation && !location
                    ? 'Detecting your location...'
                    : location
                      ? location.name
                      : 'Waiting for location access'}
                </span>
              </div>
              <button
                onClick={onDetectLocation}
                disabled={detectingLocation}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-70 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Crosshair className="w-4 h-4 shrink-0" />
                <span>{detectingLocation ? 'Detecting...' : location ? 'Refresh Location' : 'Detect My Location'}</span>
              </button>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-white">
              Karibu, {shortArea}. Local commerce and care near you.
            </h1>
            <p className="text-slate-300 text-base max-w-xl leading-relaxed">
              Order fresh produce and essentials from nearby dukas, track deliveries on Google Maps, pay with M-PESA, and access neighborhood clinics, jobs, and schools.
            </p>

            <div className="relative max-w-xl">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search mboga, duka items, clinics, jobs, or schools..."
                className="w-full min-h-[50px] pl-12 pr-4 rounded-2xl bg-white text-[#0B1E2D] placeholder:text-slate-400 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
              />
              {searchResults.length > 0 && (
                <div className="mt-2 rounded-2xl bg-white text-[#0B1E2D] border border-slate-200 shadow-xl divide-y divide-slate-100 overflow-hidden">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      onClick={() => {
                        setSearchQuery('');
                        onNavigate(res.screen);
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{res.title}</p>
                        <p className="text-xs text-slate-500 truncate">{res.subtitle}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Primary Action Cards (Soko, Map, Security Sign-up) */}
          <div className="lg:col-span-5 grid sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <button
              onClick={() => onNavigate('soko')}
              className="w-full text-left p-5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white transition-colors flex items-center justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-1">
                <p className="text-xl font-bold tracking-tight">Order from Soko</p>
                <p className="text-sm text-emerald-50">
                  Fresh mboga, duka staples & hot meals
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <ShoppingBasket className="w-6 h-6" />
              </div>
            </button>

            <button
              onClick={() => onNavigate('map')}
              className="w-full text-left p-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white transition-colors flex items-center justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-1">
                <p className="text-xl font-bold tracking-tight">Explore Google Map</p>
                <p className="text-sm text-slate-300">
                  Live pins for shops, clinics, jobs & schools
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <MapPin className="w-6 h-6 text-[#4ADE80]" />
              </div>
            </button>

            <div className="sm:col-span-2 lg:col-span-1 p-4 rounded-2xl bg-white text-[#0B1E2D] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Lock className="w-3.5 h-3.5 text-[#16A34A]" />
                  <span>{user ? 'Verified Account' : 'Protected Account'}</span>
                </div>
                <p className="text-sm font-bold truncate mt-0.5">
                  {user ? `${user.name} · 2FA ${user.twoFactorEnabled ? 'On' : 'Off'}` : 'Sign up with 2FA & recovery protection'}
                </p>
              </div>
              <button
                onClick={() => onNavigate('signup')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user ? 'Security' : 'Sign Up'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Order Live Banner */}
      {activeOrder && activeOrder.status !== 'delivered' && (
        <button
          onClick={() => onNavigate('track')}
          className="w-full text-left p-5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-4 hover:bg-amber-100/70 transition-colors cursor-pointer"
        >
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-amber-800">Active Soko Delivery</p>
            <p className="text-base font-bold text-[#0B1E2D] truncate">{activeOrder.items}</p>
            <p className="text-xs font-mono tabular-nums text-slate-600">
              Order {activeOrder.id} · {formatKES(activeOrder.total)}
            </p>
          </div>
          <Truck className="w-5 h-5 text-amber-700 shrink-0" />
        </button>
      )}

      {/* Huduma za Jirani Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-bold tracking-tight text-[#0B1E2D]">Huduma za Jirani</h2>
          <p className="text-sm text-slate-500">
            {location ? `Sorted nearest to ${location.name}` : 'Enable Google Maps detection for live distances'}
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button
            onClick={() => onNavigate('soko')}
            className="group text-left rounded-2xl bg-white border border-slate-200/90 overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
          >
            <ResilientImage
              src={ASSETS.sokoMboga}
              alt="Fresh market produce at Jirani Soko"
              className="w-full h-36 object-cover group-hover:scale-[1.02] transition-transform duration-300"
              fallbackIcon={ShoppingBasket}
              fallbackLabel="Jirani Soko"
              tone="green"
            />
            <div className="p-4 space-y-1">
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Soko · {nearestSokoDist !== null ? `${nearestSokoDist} km` : 'Nearby'}
              </p>
              <p className="text-base font-bold text-[#0B1E2D]">Jirani Soko</p>
              <p className="text-xs text-slate-600">Mboga, duka & meals</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate('track')}
            className="group text-left rounded-2xl bg-white border border-slate-200/90 overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
          >
            <ResilientImage
              src={ASSETS.foodDelivery}
              alt="Delivery rider delivering neighborhood food order"
              className="w-full h-36 object-cover group-hover:scale-[1.02] transition-transform duration-300"
              fallbackIcon={Truck}
              fallbackLabel="Track Order"
              tone="amber"
            />
            <div className="p-4 space-y-1">
              <p className="text-xs text-slate-500">Delivery · Google Maps</p>
              <p className="text-base font-bold text-[#0B1E2D]">Track Order</p>
              <p className="text-xs text-slate-600">Follow delivery route</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate('afya')}
            className="group text-left rounded-2xl bg-white border border-slate-200/90 overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
          >
            <ResilientImage
              src={ASSETS.clinicAfya}
              alt="Neighborhood health clinic and pharmacy"
              className="w-full h-36 object-cover group-hover:scale-[1.02] transition-transform duration-300"
              fallbackIcon={HeartPulse}
              fallbackLabel="Afya Clinics"
              tone="blue"
            />
            <div className="p-4 space-y-1">
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Afya · {nearestAfyaDist !== null ? `${nearestAfyaDist} km` : 'Clinics'}
              </p>
              <p className="text-base font-bold text-[#0B1E2D]">Afya Care</p>
              <p className="text-xs text-slate-600">Clinics, pharmacy & vet</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate('elimu')}
            className="group text-left rounded-2xl bg-white border border-slate-200/90 overflow-hidden hover:border-slate-300 transition-colors cursor-pointer"
          >
            <ResilientImage
              src={ASSETS.schoolElimu}
              alt="Neighborhood primary school campus"
              className="w-full h-36 object-cover group-hover:scale-[1.02] transition-transform duration-300"
              fallbackIcon={GraduationCap}
              fallbackLabel="Elimu Schools"
              tone="slate"
            />
            <div className="p-4 space-y-1">
              <p className="text-xs text-slate-500">Elimu · Education</p>
              <p className="text-base font-bold text-[#0B1E2D]">Schools</p>
              <p className="text-xs text-slate-600">Primary & vocational</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate('mpesa')}
            className="text-left rounded-2xl bg-white border border-slate-200/90 p-5 hover:border-slate-300 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#16A34A] flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500">Wallet · STK Push</p>
              <p className="text-base font-bold text-[#0B1E2D]">M-PESA</p>
              <p className="text-xs text-slate-600">Pay & view receipts</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate('usalama')}
            className="text-left rounded-2xl bg-white border border-red-200 p-5 hover:border-red-300 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-red-600 font-medium">Usalama · Community</p>
              <p className="text-base font-bold text-[#0B1E2D]">Neighborhood Watch</p>
              <p className="text-xs text-slate-600">Share local safety alerts</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate('ajira')}
            className="text-left rounded-2xl bg-white border border-slate-200/90 p-5 hover:border-slate-300 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B1E2D] flex items-center justify-center">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500">Ajira · Local Work</p>
              <p className="text-base font-bold text-[#0B1E2D]">Jobs Board</p>
              <p className="text-xs text-slate-600">Find or post local gigs</p>
            </div>
          </button>

          <button
            onClick={() => onNavigate('signup')}
            className="text-left rounded-2xl bg-white border border-slate-200/90 p-5 hover:border-slate-300 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#16A34A] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500">Account · 2FA Security</p>
              <p className="text-base font-bold text-[#0B1E2D]">Secure Sign Up</p>
              <p className="text-xs text-slate-600">OTP, recovery & sessions</p>
            </div>
          </button>
        </div>
      </section>

      {/* Bottom 2-Column Activity Strip */}
      <section className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-lg font-bold text-[#0B1E2D]">Quick M-PESA STK Push</h3>
            <button
              onClick={() => onNavigate('mpesa')}
              className="text-sm font-semibold text-[#16A34A] hover:text-[#15803D] cursor-pointer whitespace-nowrap"
            >
              Open Wallet
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onTriggerStkPush(parseInt(quickStkAmount, 10) || 0, quickStkPhone, 'Quick STK Push');
            }}
            className="grid sm:grid-cols-12 gap-2"
          >
            <input
              type="tel"
              value={quickStkPhone}
              onChange={(e) => setQuickStkPhone(e.target.value)}
              placeholder="0712345678"
              aria-label="M-PESA phone number"
              className="sm:col-span-5 min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs font-mono tabular-nums"
            />
            <input
              type="number"
              min={1}
              max={150000}
              value={quickStkAmount}
              onChange={(e) => setQuickStkAmount(e.target.value)}
              placeholder="KES"
              aria-label="Amount in KES"
              className="sm:col-span-3 min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs font-mono tabular-nums"
            />
            <button
              type="submit"
              className="sm:col-span-4 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Send STK Push
            </button>
          </form>
          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500">
              No transactions yet. Send an STK Push above or complete a Soko checkout.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.slice(0, 3).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-[#0B1E2D] truncate">{tx.items}</p>
                    <p className="text-xs text-slate-500">{tx.createdAt}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums font-semibold text-[#0B1E2D]">
                      {formatKES(tx.amount)}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        tx.status === 'Paid'
                          ? 'text-[#16A34A]'
                          : tx.status === 'Failed'
                            ? 'text-red-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {tx.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-slate-500 text-xs font-medium">
              <MessageSquare className="w-4 h-4 text-[#16A34A]" />
              <span>Tujuane · Neighborhood Updates</span>
            </div>
            <h3 className="text-lg font-bold text-[#0B1E2D]">Chat with neighbors in {shortArea}</h3>
            <p className="text-sm text-slate-600">
              Share fresh market arrivals, community announcements, and trusted recommendations nearby.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('tujuane')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              Open Tujuane Chat
            </button>
            <button
              onClick={() => onNavigate('admin')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1E2D] text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              Business Portal
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
