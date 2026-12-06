import { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AppNavigation } from './components/AppNavigation';
import { HomeScreen } from './components/HomeScreen';
import { MapScreen } from './components/MapScreen';
import { CartScreen, OrderTrackingScreen, SokoScreen } from './components/SokoScreens';
import {
  MpesaGatewayConfig,
  MpesaWalletScreen,
  StkPushPayloadOptions,
} from './components/MpesaWalletScreen';
import {
  AfyaScreen,
  AjiraScreen,
  ElimuScreen,
  TujuaneScreen,
  UsalamaScreen,
} from './components/CommunityScreens';
import { AdminScreen, SignupScreen } from './components/AccountAdminScreens';
import { StkModalState, StkPushModal } from './components/StkPushModal';
import {
  ASSETS,
  INITIAL_AFYA,
  INITIAL_AJIRA,
  INITIAL_CHAT,
  INITIAL_ELIMU,
  INITIAL_SOKO_ITEMS,
  calculateDistanceKm,
  normalizeKenyanPhone,
} from './data/jiraniData';
import {
  ActiveOrder,
  AfyaFacility,
  AjiraJob,
  BusinessProfile,
  CartItem,
  ChatMessage,
  ElimuSchool,
  MpesaTransaction,
  OrderRecord,
  ScreenId,
  SokoItem,
  SosAlert,
  UserLocation,
  UserProfile,
} from './types';

function containsLegacyLocation(text: string | undefined | null): boolean {
  if (!text) return false;
  return /machakos|mumbuni/i.test(text);
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    if (containsLegacyLocation(raw)) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

  const [screen, setScreen] = useState<ScreenId>('home');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3400);
  }, []);

  // Clean up any legacy pre-migration cache entries on startup
  useEffect(() => {
    [
      'jirani_ride',
      'jirani_rides',
      'jirani_driver',
      'jirani_driver_earnings',
      'jirani_driver_trips',
      'jirani_user',
      'jirani_biz',
      'jirani_backend',
    ].forEach((legacyKey) => {
      try {
        localStorage.removeItem(legacyKey);
      } catch {
        // Ignore storage errors
      }
    });
  }, []);

  // Listen for global Google Maps quota events
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Core Detected Location State (no manual region fallback)
  const [location, setLocation] = useState<UserLocation | null>(() => {
    const saved = readStorage<UserLocation | null>('jirani_loc', null);
    if (
      !saved ||
      saved.lat === null ||
      saved.lng === null ||
      containsLegacyLocation(saved.name) ||
      (saved.source !== 'google-gps' && saved.source !== 'google-geolocation')
    ) {
      return null;
    }
    return saved;
  });
  const [detectingLocation, setDetectingLocation] = useState(false);
  const autoDetectStartedRef = useRef(false);

  // Catalog & Community Data
  const [sokoItems, setSokoItems] = useState<SokoItem[]>(() =>
    readStorage<SokoItem[]>('jirani_soko_items', INITIAL_SOKO_ITEMS)
  );
  const [afyaList] = useState<AfyaFacility[]>(INITIAL_AFYA);
  const [ajiraList, setAjiraList] = useState<AjiraJob[]>(() =>
    readStorage<AjiraJob[]>('jirani_ajira', INITIAL_AJIRA)
  );
  const [elimuList] = useState<ElimuSchool[]>(INITIAL_ELIMU);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    readStorage<ChatMessage[]>('jirani_chat', INITIAL_CHAT)
  );
  const [sosAlerts, setSosAlerts] = useState<SosAlert[]>(() =>
    readStorage<SosAlert[]>('jirani_sos', [])
  );

  // Cart & Orders
  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>('jirani_cart', []));
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(() =>
    readStorage<ActiveOrder | null>('jirani_active_order', null)
  );
  const [orderHistory, setOrderHistory] = useState<OrderRecord[]>(() =>
    readStorage<OrderRecord[]>('jirani_orders', [])
  );

  // Security & Auth State (kept strictly in memory, never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [biz, setBiz] = useState<BusinessProfile | null>(null);

  // Live M-PESA Gateway & Server Ledger State
  const [mpesaConfig, setMpesaConfig] = useState<MpesaGatewayConfig>({
    liveConfigured: false,
    environment: 'sandbox',
    shortcodeMasked: null,
  });
  const [walletBalance, setWalletBalance] = useState<number>(12450);
  const [transactions, setTransactions] = useState<MpesaTransaction[]>([]);
  const [refreshingLedger, setRefreshingLedger] = useState(false);

  // M-PESA STK Modal State & Pending Checkout Refs
  const [stkModal, setStkModal] = useState<StkModalState>({
    open: false,
    txId: null,
    mode: 'sandbox-local',
    amount: 0,
    phone: '',
    items: '',
    stage: 'awaiting',
  });
  const pendingActionRef = useRef<
    | { type: 'order'; items: string; total: number }
    | { type: 'wallet' }
    | null
  >(null);

  // Persist non-sensitive app preferences
  useEffect(() => {
    try {
      if (location) localStorage.setItem('jirani_loc', JSON.stringify(location));
      else localStorage.removeItem('jirani_loc');
    } catch {
      // Ignore storage failures
    }
  }, [location]);
  useEffect(() => {
    try {
      localStorage.setItem('jirani_soko_items', JSON.stringify(sokoItems));
    } catch {
      // Ignore
    }
  }, [sokoItems]);
  useEffect(() => {
    try {
      localStorage.setItem('jirani_ajira', JSON.stringify(ajiraList));
    } catch {
      // Ignore
    }
  }, [ajiraList]);
  useEffect(() => {
    try {
      localStorage.setItem('jirani_chat', JSON.stringify(chatMessages));
    } catch {
      // Ignore
    }
  }, [chatMessages]);
  useEffect(() => {
    try {
      localStorage.setItem('jirani_sos', JSON.stringify(sosAlerts));
    } catch {
      // Ignore
    }
  }, [sosAlerts]);
  useEffect(() => {
    try {
      localStorage.setItem('jirani_cart', JSON.stringify(cart));
    } catch {
      // Ignore
    }
  }, [cart]);
  useEffect(() => {
    try {
      if (activeOrder) localStorage.setItem('jirani_active_order', JSON.stringify(activeOrder));
      else localStorage.removeItem('jirani_active_order');
    } catch {
      // Ignore
    }
  }, [activeOrder]);
  useEffect(() => {
    try {
      localStorage.setItem('jirani_orders', JSON.stringify(orderHistory));
    } catch {
      // Ignore
    }
  }, [orderHistory]);

  const navigate = useCallback((nextScreen: ScreenId) => {
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Load M-PESA gateway config & server transaction ledger on startup
  const refreshMpesaLedger = useCallback(async () => {
    setRefreshingLedger(true);
    try {
      const res = await fetch('/api/mpesa/transactions');
      if (res.ok) {
        const data = (await res.json()) as {
          transactions: MpesaTransaction[];
          walletBalance: number;
        };
        setTransactions(data.transactions);
        if (typeof data.walletBalance === 'number') {
          setWalletBalance(data.walletBalance);
        }
      }
    } catch {
      // Keep existing state if server momentarily unreachable
    } finally {
      setRefreshingLedger(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/mpesa/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: MpesaGatewayConfig | null) => {
        if (cfg) setMpesaConfig(cfg);
      })
      .catch(() => {
        // Ignore
      });
    void refreshMpesaLedger();
  }, [refreshMpesaLedger]);

  // Google Maps Server-Proxied Reverse Geocoding & Geolocation
  const reverseGeocodeCoords = useCallback(
    async (
      lat: number,
      lng: number
    ): Promise<{ areaName: string; county: string; subcounty: string; placeId: string | null }> => {
      try {
        const res = await fetch(
          `/api/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
        );
        const data = (await res.json()) as {
          areaName?: string;
          county?: string;
          subcounty?: string;
          placeId?: string | null;
          quotaExceeded?: boolean;
        };
        if (res.status === 429 || data.quotaExceeded) {
          setQuotaExceeded(true);
        }
        if (res.ok && data.areaName) {
          return {
            areaName: data.areaName,
            county: data.county || '',
            subcounty: data.subcounty || '',
            placeId: data.placeId ?? null,
          };
        }
      } catch {
        // Fallback to coordinate label below
      }
      return {
        areaName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        county: '',
        subcounty: '',
        placeId: null,
      };
    },
    []
  );

  const geolocateViaGoogle = useCallback(async (): Promise<{ lat: number; lng: number } | null> => {
    try {
      const res = await fetch('/api/location/geolocate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = (await res.json()) as {
        lat?: number;
        lng?: number;
        quotaExceeded?: boolean;
      };
      if (res.status === 429 || data.quotaExceeded) {
        setQuotaExceeded(true);
      }
      if (res.ok && typeof data.lat === 'number' && typeof data.lng === 'number') {
        return { lat: data.lat, lng: data.lng };
      }
    } catch {
      // Unable to reach proxy
    }
    return null;
  }, []);

  const detectLocation = useCallback(
    async (silentOnFail = false) => {
      setDetectingLocation(true);

      const finishWithCoords = async (
        lat: number,
        lng: number,
        source: 'google-gps' | 'google-geolocation'
      ) => {
        const resolved = await reverseGeocodeCoords(lat, lng);
        setLocation({
          lat,
          lng,
          name: resolved.areaName,
          county: resolved.county,
          subcounty: resolved.subcounty,
          source,
          placeId: resolved.placeId,
        });
        setDetectingLocation(false);
        if (!silentOnFail) {
          showToast(`Location detected via Google Maps: ${resolved.areaName}`);
        }
      };

      const fallbackToGoogleGeolocation = async () => {
        const geo = await geolocateViaGoogle();
        if (geo) {
          await finishWithCoords(geo.lat, geo.lng, 'google-geolocation');
        } else {
          setDetectingLocation(false);
          if (!silentOnFail) {
            showToast('Unable to detect location right now. Allow location access and retry.');
          }
        }
      };

      if (!navigator.geolocation) {
        await fallbackToGoogleGeolocation();
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          await finishWithCoords(pos.coords.latitude, pos.coords.longitude, 'google-gps');
        },
        async () => {
          await fallbackToGoogleGeolocation();
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    },
    [geolocateViaGoogle, reverseGeocodeCoords, showToast]
  );

  const handleDetectLocation = useCallback(() => {
    void detectLocation(false);
  }, [detectLocation]);

  // Automatically detect user location on initial visit when none is saved yet
  useEffect(() => {
    if (location === null && !autoDetectStartedRef.current) {
      autoDetectStartedRef.current = true;
      void detectLocation(true);
    }
  }, [location, detectLocation]);

  // Live Order Delivery Simulation
  useEffect(() => {
    if (!activeOrder || activeOrder.status === 'delivered') return;

    const timer = window.setInterval(() => {
      setActiveOrder((prev) => {
        if (!prev || prev.status === 'delivered') return prev;
        const custLat = location?.lat ?? prev.shopLat + 0.008;
        const custLng = location?.lng ?? prev.shopLng + 0.008;
        const nextLat = prev.riderLat + (custLat - prev.riderLat) * 0.1;
        const nextLng = prev.riderLng + (custLng - prev.riderLng) * 0.1;
        const dist = calculateDistanceKm(nextLat, nextLng, custLat, custLng) ?? 0.2;

        const nextProgress = prev.progress + 10;
        let nextStatus = prev.status;

        if (nextProgress < 35) nextStatus = 'preparing';
        else if (nextProgress < 55) nextStatus = 'picked';
        else if (nextProgress < 95) nextStatus = 'onway';

        if (dist < 0.12 || nextProgress >= 95) {
          return {
            ...prev,
            riderLat: custLat,
            riderLng: custLng,
            progress: 100,
            status: 'delivered',
          };
        }

        return {
          ...prev,
          riderLat: nextLat,
          riderLng: nextLng,
          progress: nextProgress,
          status: nextStatus,
        };
      });
    }, 2200);

    return () => window.clearInterval(timer);
  }, [activeOrder?.id, activeOrder?.status, location?.lat, location?.lng]);

  // M-PESA Live Transaction Handlers
  const finalizeConfirmedTx = useCallback(
    (tx: MpesaTransaction, nextBalance?: number) => {
      setTransactions((prev) => {
        const exists = prev.some((t) => t.id === tx.id);
        return exists ? prev.map((t) => (t.id === tx.id ? tx : t)) : [tx, ...prev];
      });
      if (typeof nextBalance === 'number') {
        setWalletBalance(nextBalance);
      } else {
        setWalletBalance((prev) => prev + tx.amount);
      }
      setStkModal((prev) => ({
        ...prev,
        stage: 'paid',
        mpesaCode: tx.mpesaCode,
        resultDesc: tx.resultDesc,
      }));
      showToast(`M-PESA confirmed · Receipt ${tx.mpesaCode || tx.id}`);

      const action = pendingActionRef.current;
      if (action?.type === 'order') {
        const firstShop = sokoItems[0];
        const orderId = `JN-${Math.floor(10000 + Math.random() * 89999)}`;
        const newActiveOrder: ActiveOrder = {
          id: orderId,
          items: action.items,
          total: action.total,
          shopLat: firstShop?.lat ?? -1.2895,
          shopLng: firstShop?.lng ?? 36.8172,
          shopName: firstShop?.vendor ?? 'Mama Njeri Sokoni',
          status: 'preparing',
          progress: 20,
          riderLat: firstShop?.lat ?? -1.2895,
          riderLng: firstShop?.lng ?? 36.8172,
        };
        setActiveOrder(newActiveOrder);
        setOrderHistory((prev) => [
          {
            id: orderId,
            items: action.items,
            total: action.total,
            status: 'Preparing',
            createdAt: new Date().toLocaleDateString(),
          },
          ...prev,
        ]);
        setCart([]);
      }
    },
    [sokoItems, showToast]
  );

  const pollTransactionStatus = useCallback(
    async (txId: string) => {
      try {
        const res = await fetch(`/api/mpesa/status/${encodeURIComponent(txId)}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          transaction: MpesaTransaction;
          walletBalance: number;
        };
        const tx = data.transaction;
        setTransactions((prev) => prev.map((t) => (t.id === tx.id ? tx : t)));

        if (tx.status === 'Paid') {
          finalizeConfirmedTx(tx, data.walletBalance);
        } else if (tx.status === 'Failed') {
          setStkModal((prev) => ({
            ...prev,
            stage: 'failed',
            resultDesc: tx.resultDesc || 'Payment cancelled or declined.',
          }));
        }
      } catch {
        // Retry on next poll tick
      }
    },
    [finalizeConfirmedTx]
  );

  // Automatic polling while awaiting live Safaricom Daraja confirmation
  useEffect(() => {
    if (
      !stkModal.open ||
      stkModal.mode !== 'daraja' ||
      !stkModal.txId ||
      (stkModal.stage !== 'awaiting' && stkModal.stage !== 'processing')
    ) {
      return;
    }

    const txId = stkModal.txId;
    const timer = window.setInterval(() => {
      void pollTransactionStatus(txId);
    }, 2500);

    return () => window.clearInterval(timer);
  }, [stkModal.open, stkModal.mode, stkModal.txId, stkModal.stage, pollTransactionStatus]);

  const startStkPush = useCallback(
    async (
      amount: number,
      phoneRaw: string,
      itemsDesc: string,
      action: { type: 'order'; items: string; total: number } | { type: 'wallet' },
      options?: StkPushPayloadOptions
    ) => {
      if (!amount || amount <= 0) {
        showToast('Enter a valid amount in KES');
        return;
      }
      const cleanPhone = normalizeKenyanPhone(phoneRaw);
      if (cleanPhone.length < 11) {
        showToast('Enter a valid Kenyan phone number (e.g. 0712 345 678)');
        return;
      }

      try {
        const res = await fetch('/api/mpesa/stk-push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: cleanPhone,
            amount,
            items: itemsDesc,
            accountReference: options?.accountReference,
            transactionType: options?.transactionType,
          }),
        });
        const data = (await res.json()) as {
          mode?: 'daraja' | 'sandbox-local';
          transaction?: MpesaTransaction;
          customerMessage?: string;
          error?: string;
        };

        if (!res.ok || !data.transaction) {
          showToast(data.error || 'Could not initiate M-PESA STK Push');
          return;
        }

        const tx = data.transaction;
        pendingActionRef.current = action;
        setTransactions((prev) => [tx, ...prev]);
        setStkModal({
          open: true,
          txId: tx.id,
          checkoutRequestId: tx.checkoutRequestId,
          mode: data.mode || 'sandbox-local',
          amount: tx.amount,
          phone: tx.phone,
          items: tx.items,
          customerMessage: data.customerMessage,
          stage: 'awaiting',
        });

        showToast(
          data.mode === 'daraja'
            ? 'Live M-PESA STK Push sent to your phone'
            : 'M-PESA test prompt ready'
        );
      } catch {
        showToast('Unable to reach M-PESA payment server.');
      }
    },
    [showToast]
  );

  const handleSimulatePinEntered = useCallback(async () => {
    const txId = stkModal.txId;
    if (!txId || stkModal.mode === 'daraja') return;
    setStkModal((prev) => ({ ...prev, stage: 'processing' }));
    try {
      const res = await fetch('/api/mpesa/simulate-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: txId }),
      });
      const data = (await res.json()) as {
        transaction?: MpesaTransaction;
        walletBalance?: number;
        error?: string;
      };
      if (res.ok && data.transaction) {
        finalizeConfirmedTx(data.transaction, data.walletBalance);
      } else {
        setStkModal((prev) => ({
          ...prev,
          stage: 'failed',
          resultDesc: data.error || 'Confirmation failed.',
        }));
      }
    } catch {
      setStkModal((prev) => ({
        ...prev,
        stage: 'failed',
        resultDesc: 'Network error confirming transaction.',
      }));
    }
  }, [stkModal.txId, stkModal.mode, finalizeConfirmedTx]);

  const handleCheckStkStatus = useCallback(() => {
    if (stkModal.txId) {
      void pollTransactionStatus(stkModal.txId);
    }
  }, [stkModal.txId, pollTransactionStatus]);

  const handleCancelStk = useCallback(async () => {
    const txId = stkModal.txId;
    if (txId && stkModal.stage !== 'paid' && stkModal.stage !== 'failed') {
      try {
        const res = await fetch('/api/mpesa/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: txId }),
        });
        if (res.ok) {
          const data = (await res.json()) as { transaction: MpesaTransaction };
          setTransactions((prev) =>
            prev.map((t) => (t.id === txId ? data.transaction : t))
          );
        }
      } catch {
        // Ignore network errors on close
      }
    }
    pendingActionRef.current = null;
    setStkModal((prev) => ({ ...prev, open: false }));
  }, [stkModal.txId, stkModal.stage]);

  const handleContinueStk = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    setStkModal((prev) => ({ ...prev, open: false }));
    if (action?.type === 'order') navigate('track');
    else navigate('mpesa');
  }, [navigate]);

  // Cart & Soko Handlers
  const handleAddToCart = (item: SokoItem) => {
    setCart((prev) => {
      const existing = prev.find((e) => e.item.id === item.id);
      if (existing) {
        return prev.map((e) => (e.item.id === item.id ? { ...e, qty: e.qty + 1 } : e));
      }
      return [...prev, { item, qty: 1 }];
    });
    showToast(`Added ${item.name} to cart`);
  };

  const handleUpdateQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) => (e.item.id === itemId ? { ...e, qty: e.qty + delta } : e))
        .filter((e) => e.qty > 0)
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((e) => e.item.id !== itemId));
  };

  const handleCheckoutCart = (phone: string) => {
    if (cart.length === 0) return;
    const total = cart.reduce((sum, e) => sum + e.item.price * e.qty, 0);
    const summary = cart.map((e) => `${e.qty}x ${e.item.name}`).join(', ');
    void startStkPush(total, phone, summary, { type: 'order', items: summary, total });
  };

  const handleStartDemoDelivery = () => {
    const shop = sokoItems[0];
    setActiveOrder({
      id: `JN-${Math.floor(10000 + Math.random() * 89999)}`,
      items: '1x Fresh Mboga Bundle',
      total: 250,
      shopLat: shop?.lat ?? -1.2895,
      shopLng: shop?.lng ?? 36.8172,
      shopName: shop?.vendor ?? 'Mama Njeri Sokoni',
      status: 'picked',
      progress: 35,
      riderLat: shop?.lat ?? -1.2895,
      riderLng: shop?.lng ?? 36.8172,
    });
    showToast('Live demo delivery started');
  };

  const cartCount = cart.reduce((sum, entry) => sum + entry.qty, 0);

  const appShell = (
    <div className="min-h-screen bg-[#F7F8F7] text-[#0B1E2D] flex flex-col">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <AppNavigation
        activeScreen={screen}
        cartCount={cartCount}
        userName={user?.name ?? null}
        onNavigate={navigate}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
        {screen === 'home' && (
          <HomeScreen
            location={location}
            detectingLocation={detectingLocation}
            user={user}
            onDetectLocation={handleDetectLocation}
            onTriggerStkPush={(amount, phone, itemsDesc) => {
              void startStkPush(amount, phone, itemsDesc, { type: 'wallet' });
            }}
            onNavigate={navigate}
            sokoItems={sokoItems}
            afyaList={afyaList}
            ajiraList={ajiraList}
            elimuList={elimuList}
            transactions={transactions}
            activeOrder={activeOrder}
          />
        )}

        {screen === 'map' && (
          <MapScreen
            location={location}
            detectingLocation={detectingLocation}
            onDetectLocation={handleDetectLocation}
            sokoItems={sokoItems}
            afyaList={afyaList}
            ajiraList={ajiraList}
            elimuList={elimuList}
            onNavigate={navigate}
          />
        )}

        {screen === 'soko' && (
          <SokoScreen
            items={sokoItems}
            location={location}
            cart={cart}
            onAddToCart={handleAddToCart}
            onNavigate={navigate}
          />
        )}

        {screen === 'cart' && (
          <CartScreen
            cart={cart}
            defaultPhone={user?.identifier && !user.identifier.includes('@') ? user.identifier : '0712345678'}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveCartItem}
            onCheckout={handleCheckoutCart}
            onNavigate={navigate}
          />
        )}

        {screen === 'track' && (
          <OrderTrackingScreen
            activeOrder={activeOrder}
            location={location}
            onStartDemoDelivery={handleStartDemoDelivery}
            onNavigate={navigate}
          />
        )}

        {screen === 'mpesa' && (
          <MpesaWalletScreen
            walletBalance={walletBalance}
            transactions={transactions}
            mpesaConfig={mpesaConfig}
            refreshingLedger={refreshingLedger}
            onRefreshLedger={() => {
              void refreshMpesaLedger();
            }}
            onTriggerStkPush={(amount, phone, itemsDesc, options) => {
              void startStkPush(amount, phone, itemsDesc, { type: 'wallet' }, options);
            }}
            onNavigate={navigate}
          />
        )}

        {screen === 'usalama' && (
          <UsalamaScreen
            location={location}
            alerts={sosAlerts}
            onDetectLocation={handleDetectLocation}
            onTriggerSos={(category, locText) => {
              const area = locText.trim() || location?.name || 'Your Neighborhood';
              const newAlert: SosAlert = {
                id: `sos-${Date.now()}`,
                category,
                location: area,
                message: `Community safety notice shared with neighbors in ${area}.`,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              };
              setSosAlerts((prev) => [newAlert, ...prev]);
              showToast(`Community alert posted for ${area}`);
            }}
            onNavigate={navigate}
          />
        )}

        {screen === 'afya' && (
          <AfyaScreen
            facilities={afyaList}
            location={location}
            onBook={(name) => showToast(`Appointment requested at ${name}`)}
            onNavigate={navigate}
          />
        )}

        {screen === 'ajira' && (
          <AjiraScreen
            jobs={ajiraList}
            location={location}
            onApplyJob={(id) => {
              setAjiraList((prev) => prev.map((j) => (j.id === id ? { ...j, applied: true } : j)));
              showToast('Application submitted to local employer');
            }}
            onPostJob={(title, pay, employer) => {
              const newJob: AjiraJob = {
                id: `ajira-${Date.now()}`,
                title,
                pay,
                employer,
                type: 'Ajira',
                lat: location?.lat ?? -1.2921,
                lng: location?.lng ?? 36.8219,
                desc: 'Posted via Jirani Ajira board',
              };
              setAjiraList((prev) => [newJob, ...prev]);
              showToast(`Published opening: ${title}`);
            }}
            onNavigate={navigate}
          />
        )}

        {screen === 'elimu' && (
          <ElimuScreen
            schools={elimuList}
            location={location}
            onToast={showToast}
            onNavigate={navigate}
          />
        )}

        {screen === 'tujuane' && (
          <TujuaneScreen
            messages={chatMessages}
            location={location}
            onSendMessage={(text) => {
              const newMsg: ChatMessage = {
                id: `msg-${Date.now()}`,
                sender: user?.name || 'You',
                text,
                isMe: true,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              };
              setChatMessages((prev) => [...prev, newMsg]);
            }}
            onNavigate={navigate}
          />
        )}

        {screen === 'signup' && (
          <SignupScreen
            user={user}
            authToken={authToken}
            location={location}
            detectingLocation={detectingLocation}
            onDetectLocation={handleDetectLocation}
            onAuthSuccess={(token, profile) => {
              setAuthToken(token);
              setUser(profile);
              showToast(`Karibu ${profile.name}`);
            }}
            onUserUpdated={(profile) => {
              setUser(profile);
            }}
            onLogout={() => {
              setAuthToken(null);
              setUser(null);
              showToast('Signed out');
            }}
            onToast={showToast}
            onNavigate={navigate}
          />
        )}

        {screen === 'admin' && (
          <AdminScreen
            biz={biz}
            adminToken={adminToken}
            orders={orderHistory}
            transactions={transactions}
            onAdminAuthSuccess={(token, profile) => {
              setAdminToken(token);
              setBiz(profile);
              showToast(`Signed in to ${profile.name}`);
            }}
            onLogoutBiz={() => {
              setAdminToken(null);
              setBiz(null);
              showToast('Signed out of Business Portal');
            }}
            onAddProduct={(name, price, cat) => {
              const newItem: SokoItem = {
                id: `soko-${Date.now()}`,
                name,
                price,
                vendor: biz?.name || 'Local Duka',
                cat,
                type: 'Soko',
                lat: location?.lat ?? -1.2921,
                lng: location?.lng ?? 36.8219,
                rating: '5.0',
                desc: `Freshly listed by ${biz?.name || 'Local Duka'}`,
                img: cat === 'Mboga' ? ASSETS.sokoMboga : cat === 'Food' ? ASSETS.foodDelivery : ASSETS.eggsDuka,
              };
              setSokoItems((prev) => [newItem, ...prev]);
              showToast(`${name} is now live in Jirani Soko`);
              navigate('soko');
            }}
            onToast={showToast}
            onNavigate={navigate}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/80 py-4 px-4 sm:px-6 lg:px-8 pb-20 md:pb-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Jirani uses Google Maps location detection and is subject to the{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#0B1E2D]"
            >
              Google Maps End User Terms
            </a>{' '}
            and{' '}
            <a
              href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#0B1E2D]"
            >
              Google Privacy Policy
            </a>
            .
          </span>
          {location && (
            <button
              onClick={() => {
                setLocation(null);
                showToast('Detected location cleared.');
              }}
              className="underline hover:text-[#0B1E2D] cursor-pointer"
            >
              Clear detected location
            </button>
          )}
        </div>
      </footer>

      <StkPushModal
        state={stkModal}
        onSimulatePin={() => {
          void handleSimulatePinEntered();
        }}
        onCheckStatus={handleCheckStkStatus}
        onCancel={() => {
          void handleCancelStk();
        }}
        onContinue={handleContinueStk}
      />

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[9999] px-5 py-2.5 rounded-xl bg-[#0B1E2D] text-white text-sm font-medium shadow-xl max-w-[90vw] text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );

  if (mapsApiKey) {
    return (
      <APIProvider apiKey={mapsApiKey} libraries={['marker']} language="en" region="KE">
        {appShell}
      </APIProvider>
    );
  }

  return appShell;
}
