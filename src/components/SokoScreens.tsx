import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingBasket,
  Star,
  Trash2,
  Truck,
} from 'lucide-react';
import { calculateDistanceKm, formatKES } from '../data/jiraniData';
import { ActiveOrder, CartItem, ScreenId, SokoItem, UserLocation } from '../types';
import { GoogleNeighborhoodMap } from './GoogleNeighborhoodMap';
import { ResilientImage } from './ResilientImage';

interface SokoScreenProps {
  items: SokoItem[];
  location: UserLocation | null;
  cart: CartItem[];
  onAddToCart: (item: SokoItem) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const SokoScreen: React.FC<SokoScreenProps> = ({
  items,
  location,
  cart,
  onAddToCart,
  onNavigate,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | 'Mboga' | 'Duka' | 'Food'>('all');

  const cartCount = cart.reduce((sum, entry) => sum + entry.qty, 0);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => catFilter === 'all' || item.cat === catFilter)
      .map((item) => ({
        item,
        dist: calculateDistanceKm(location?.lat ?? null, location?.lng ?? null, item.lat, item.lng),
      }))
      .sort((a, b) => (a.dist ?? 999) - (b.dist ?? 999));
  }, [items, catFilter, location]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#0B1E2D]">Jirani Soko</h1>
            <p className="text-sm text-slate-500">
              {location ? `Showing stalls nearest to ${location.name}` : 'Fresh local produce, duka goods & meals'}
            </p>
          </div>
        </div>

        <button
          onClick={() => onNavigate('cart')}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Cart</span>
          <span className="font-mono tabular-nums">({cartCount})</span>
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {(['all', 'Mboga', 'Duka', 'Food'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCatFilter(cat)}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              catFilter === cat ? 'bg-white text-[#0B1E2D] shadow-sm' : 'text-slate-600 hover:text-[#0B1E2D]'
            }`}
          >
            {cat === 'all' ? 'All Items' : cat}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredItems.map(({ item, dist }) => (
          <div
            key={item.id}
            className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden flex flex-col justify-between"
          >
            <div>
              <ResilientImage
                src={item.img}
                alt={item.name}
                className="w-full h-44 object-cover"
                fallbackIcon={ShoppingBasket}
                fallbackLabel={item.cat}
                tone="green"
              />
              <div className="p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="truncate">{item.vendor}</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0 text-[#0B1E2D]">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {item.rating}
                  </span>
                </div>
                <h2 className="text-base font-bold text-[#0B1E2D]">{item.name}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            </div>

            <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
              <div>
                <p className="text-base font-extrabold font-mono tabular-nums text-[#0B1E2D]">
                  {formatKES(item.price)}
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {dist !== null ? `${dist} km away` : item.cat}
                </p>
              </div>
              <button
                onClick={() => onAddToCart(item)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Add to Cart
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface CartScreenProps {
  cart: CartItem[];
  defaultPhone: string;
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onCheckout: (phone: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const CartScreen: React.FC<CartScreenProps> = ({
  cart,
  defaultPhone,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  onNavigate,
}) => {
  const [phone, setPhone] = useState(defaultPhone);
  const total = cart.reduce((sum, entry) => sum + entry.item.price * entry.qty, 0);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('soko')}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
          aria-label="Back to Soko"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E2D]">Your Soko Cart</h1>
          <p className="text-sm text-slate-500">Review items and pay securely with M-PESA STK Push</p>
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-[#0B1E2D] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#0B1E2D]">Your cart is empty</h2>
          <p className="text-sm text-slate-600">Browse fresh produce and duka essentials from nearby stalls.</p>
          <button
            onClick={() => onNavigate('soko')}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold cursor-pointer"
          >
            Browse Soko
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-7 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
            {cart.map(({ item, qty }) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B1E2D] truncate">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.vendor} · <span className="font-mono tabular-nums">{formatKES(item.price)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onUpdateQty(item.id, -1)}
                    className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-6 text-center text-sm font-mono tabular-nums font-bold">
                    {qty}
                  </span>
                  <button
                    onClick={() => onUpdateQty(item.id, 1)}
                    className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onRemoveItem(item.id)}
                    className="min-h-[40px] min-w-[40px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="md:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-[#0B1E2D]">M-PESA Checkout</h2>
            <div className="flex items-center justify-between text-sm py-2 border-b border-slate-100">
              <span className="text-slate-600">Order Total</span>
              <span className="text-lg font-extrabold font-mono tabular-nums text-[#0B1E2D]">
                {formatKES(total)}
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                M-PESA Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0712 345 678"
                className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <button
              onClick={() => onCheckout(phone)}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Pay {formatKES(total)} with M-PESA
            </button>
            <button
              onClick={() => onNavigate('soko')}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1E2D] text-sm font-medium cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface OrderTrackingScreenProps {
  activeOrder: ActiveOrder | null;
  location: UserLocation | null;
  onStartDemoDelivery: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const OrderTrackingScreen: React.FC<OrderTrackingScreenProps> = ({
  activeOrder,
  location,
  onStartDemoDelivery,
  onNavigate,
}) => {
  if (!activeOrder) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
          <Truck className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-[#0B1E2D]">No Active Delivery</h1>
        <p className="text-sm text-slate-600">
          Place an order from Jirani Soko or run a live demo delivery to follow your parcel on Google Maps.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            onClick={() => onNavigate('soko')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold cursor-pointer"
          >
            Order from Soko
          </button>
          <button
            onClick={onStartDemoDelivery}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1E2D] text-sm font-semibold cursor-pointer"
          >
            Run Demo Delivery
          </button>
        </div>
      </div>
    );
  }

  const custLat = location?.lat ?? activeOrder.shopLat + 0.008;
  const custLng = location?.lng ?? activeOrder.shopLng + 0.008;
  const distKm = calculateDistanceKm(activeOrder.riderLat, activeOrder.riderLng, custLat, custLng) ?? 0.6;
  const etaMins = Math.max(1, Math.ceil(distKm * 4));

  const steps = [
    { label: 'Order Placed', desc: 'Confirmed and paid via M-PESA' },
    { label: 'Preparing Order', desc: `${activeOrder.shopName} packing items` },
    { label: 'Courier Picked Up', desc: 'Kevin collected your parcel' },
    { label: 'On The Way', desc: 'Heading toward your doorstep' },
    { label: 'Delivered', desc: 'Order handed over safely' },
  ];

  const stepIndex =
    activeOrder.status === 'placed'
      ? 0
      : activeOrder.status === 'preparing'
        ? 1
        : activeOrder.status === 'picked'
          ? 2
          : activeOrder.status === 'onway'
            ? 3
            : 4;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#0B1E2D]">Track Order</h1>
            <p className="text-sm text-slate-500 font-mono tabular-nums">
              {activeOrder.id} · {activeOrder.shopName}
            </p>
          </div>
        </div>
        <span className="font-mono tabular-nums text-sm font-bold text-[#15803D]">
          {activeOrder.status === 'delivered' ? 'Delivered' : `${etaMins} min · ${distKm} km`}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <GoogleNeighborhoodMap
            center={{ lat: custLat, lng: custLng }}
            zoom={14}
            heightClass="h-80 lg:h-[420px]"
            userPosition={{ lat: custLat, lng: custLng }}
            markers={[
              {
                id: 'shop',
                lat: activeOrder.shopLat,
                lng: activeOrder.shopLng,
                title: activeOrder.shopName,
                subtitle: 'Pickup stall',
                color: '#16A34A',
                glyph: 'S',
              },
            ]}
            routePoints={[
              { lat: activeOrder.shopLat, lng: activeOrder.shopLng },
              { lat: custLat, lng: custLng },
            ]}
            movingMarker={{
              lat: activeOrder.riderLat,
              lng: activeOrder.riderLng,
              glyph: 'K',
              ringColor: '#16A34A',
              label: 'Kevin · Delivery Courier (4.9)',
            }}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Delivery Progress</span>
              <span className="font-mono tabular-nums">{activeOrder.progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-[#16A34A] transition-all duration-500"
                style={{ width: `${activeOrder.progress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5">
            <p className="text-base font-bold text-[#0B1E2D]">Kevin · Delivery Courier</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Rating 4.9 · {activeOrder.status === 'delivered' ? 'Delivered' : 'En route to your location'}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0B1E2D]">Delivery Timeline</h2>
            <div className="space-y-3">
              {steps.map((step, idx) => {
                const done = idx < stepIndex;
                const current = idx === stepIndex;
                return (
                  <div key={step.label} className="flex items-start gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 mt-0.5 ${
                        done
                          ? 'bg-[#16A34A] text-white'
                          : current
                            ? 'border-2 border-[#16A34A] text-[#16A34A] bg-white font-bold'
                            : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </div>
                    <div>
                      <p className={`text-sm font-semibold ${current || done ? 'text-[#0B1E2D]' : 'text-slate-400'}`}>
                        {step.label}
                      </p>
                      <p className="text-xs text-slate-500">{step.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1">
              <p className="text-xs text-slate-500">{activeOrder.items}</p>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">M-PESA Paid</span>
                <span className="font-mono tabular-nums font-bold text-[#0B1E2D]">
                  {formatKES(activeOrder.total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
