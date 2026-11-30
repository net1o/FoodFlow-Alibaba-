import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useFoodFlow } from '../context/FoodFlowContext.tsx';
import { formatPKR, type AuthoritativeQuoteResult } from '../modules/core/businessLogic.ts';
import type {
  Order,
  PaymentMethod,
  Product,
  ProductAddon,
  ProductVariant,
  SavedAddress,
} from '../types/foodflow.ts';
import { StatusLabel } from '../components/StatusLabel.tsx';
import {
  AddressAutocompleteInput,
  DeliveryCoverageAndTrackingMap,
  type SelectedLocation,
} from '../components/maps/FoodFlowMap.tsx';

import type { CustomerSection } from '../App.tsx';

interface CustomerPortalProps {
  section: CustomerSection;
  onChangeSection: (s: CustomerSection) => void;
  cartOpen: boolean;
  onCloseCart: () => void;
  onOpenCart: () => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  section,
  onChangeSection,
  cartOpen,
  onCloseCart,
  onOpenCart,
}) => {
  const { user, signIn, savedAddresses, phone, saveProfileDetails } = useAuth();
  const {
    organization,
    branches,
    selectedBranch,
    setSelectedBranchId,
    orderType,
    setOrderType,
    categories,
    products,
    coupons,
    cart,
    cartSubtotal,
    addToCart,
    updateCartQty,
    removeFromCart,
    reorderFromOrder,
    orders,
    workers,
    mapsApiKey,
    placeOrder,
    changeOrderStatus,
    notifications,
    markNotificationRead,
  } = useFoodFlow();

  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(undefined);
  const [selectedAddons, setSelectedAddons] = useState<ProductAddon[]>([]);
  const [itemNotes, setItemNotes] = useState('');
  const [itemQty, setItemQty] = useState(1);

  // Checkout state (Islamabad Farash Town default)
  const [deliveryLoc, setDeliveryLoc] = useState<SelectedLocation>({
    address: 'Sultana Foundation Rd, Farash Town, Islamabad, Pakistan',
    lat: 33.6352,
    lng: 73.1715,
  });
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentSenderPhone, setPaymentSenderPhone] = useState('');
  const [customerNameInput, setCustomerNameInput] = useState(user?.displayName || '');
  const [customerPhoneInput, setCustomerPhoneInput] = useState(phone || '+92 323 5967989');
  const [orderSpecialNotes, setOrderSpecialNotes] = useState('');
  const [serverQuote, setServerQuote] = useState<AuthoritativeQuoteResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Address manager state
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrLoc, setNewAddrLoc] = useState<SelectedLocation>({
    address: 'Park Road, Chak Shahzad, Islamabad, Pakistan',
    lat: 33.6625,
    lng: 73.151,
  });
  const [profilePhoneEdit, setProfilePhoneEdit] = useState(phone);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user?.displayName && !customerNameInput) {
      setCustomerNameInput(user.displayName);
    }
    if (phone) {
      setCustomerPhoneInput(phone);
      setProfilePhoneEdit(phone);
    }
  }, [user, phone, customerNameInput]);

  useEffect(() => {
    if (savedAddresses.length > 0) {
      setDeliveryLoc({
        address: savedAddresses[0].addressLine,
        lat: savedAddresses[0].lat,
        lng: savedAddresses[0].lng,
      });
    }
  }, [savedAddresses]);

  // Fetch authoritative server quote whenever cart, branch, orderType, location, or coupon changes
  useEffect(() => {
    if (cart.length === 0) {
      setServerQuote(null);
      return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    setCheckoutError(null);

    fetch('/api/orders/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        branchId: selectedBranch.id,
        orderType,
        items: cart.map((c) => ({
          productId: c.product.id,
          variantId: c.variant?.id,
          addonIds: c.addons.map((a) => a.id),
          quantity: c.quantity,
          specialInstructions: c.specialInstructions,
        })),
        deliveryLat: orderType === 'DELIVERY' ? deliveryLoc.lat : undefined,
        deliveryLng: orderType === 'DELIVERY' ? deliveryLoc.lng : undefined,
        couponCode: appliedCoupon || undefined,
      }),
    })
      .then((r) => r.json())
      .then((data: AuthoritativeQuoteResult) => {
        if (!cancelled) {
          setServerQuote(data);
          if (!data.valid && data.error) {
            setCheckoutError(data.error);
          }
          setQuoteLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cart, selectedBranch.id, orderType, deliveryLoc.lat, deliveryLoc.lng, appliedCoupon]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const catMatch = activeCategoryId === 'all' || p.categoryId === activeCategoryId;
      const q = searchQuery.trim().toLowerCase();
      const textMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.dietaryTag || '').toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [products, activeCategoryId, searchQuery]);

  const myOrders = useMemo(() => {
    const list = user ? orders.filter((o) => o.customerId === user.uid) : [];
    return [...list].sort((a, b) => (b.orderNumber > a.orderNumber ? 1 : -1));
  }, [orders, user]);

  const trackedOrder: Order | undefined = useMemo(() => {
    if (selectedOrderId) {
      return myOrders.find((o) => o.id === selectedOrderId) || myOrders[0];
    }
    return myOrders[0];
  }, [myOrders, selectedOrderId]);

  const openCustomizer = (product: Product) => {
    setCustomizingProduct(product);
    setSelectedVariant(product.variants?.[0]);
    setSelectedAddons([]);
    setItemNotes('');
    setItemQty(1);
  };

  const modalUnitPrice = useMemo(() => {
    if (!customizingProduct) return 0;
    const base = customizingProduct.basePrice + (selectedVariant?.priceDelta || 0);
    const addonsSum = selectedAddons.reduce((s, a) => s + a.price, 0);
    return base + addonsSum;
  }, [customizingProduct, selectedVariant, selectedAddons]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signIn();
      return;
    }
    if (cart.length === 0) return;
    if (serverQuote && !serverQuote.valid) {
      setCheckoutError(serverQuote.error || 'Please resolve coverage or coupon errors.');
      return;
    }
    if (
      (paymentMethod === 'EASYPAISA' || paymentMethod === 'JAZZCASH') &&
      (!paymentReference.trim() || paymentReference.trim().length < 6)
    ) {
      setCheckoutError(
        `Please enter your ${paymentMethod === 'EASYPAISA' ? 'EasyPaisa' : 'JazzCash'} Transaction ID (TID) after sending the payment.`
      );
      return;
    }
    setPlacingOrder(true);
    setCheckoutError(null);
    try {
      const idempotencyKey = `isb-${user.uid.slice(0, 6)}-${Date.now()}`;
      const res = await placeOrder({
        customerName: customerNameInput || user.displayName || 'Valued Guest',
        customerPhone: customerPhoneInput || '+92 323 5967989',
        paymentMethod,
        paymentReference:
          paymentMethod === 'EASYPAISA' || paymentMethod === 'JAZZCASH'
            ? paymentReference.trim()
            : undefined,
        paymentSenderPhone:
          paymentMethod === 'EASYPAISA' || paymentMethod === 'JAZZCASH'
            ? (paymentSenderPhone.trim() || customerPhoneInput.trim())
            : undefined,
        deliveryAddress: orderType === 'DELIVERY' ? deliveryLoc.address : selectedBranch.address,
        deliveryLat: orderType === 'DELIVERY' ? deliveryLoc.lat : undefined,
        deliveryLng: orderType === 'DELIVERY' ? deliveryLoc.lng : undefined,
        couponCode: appliedCoupon || undefined,
        specialInstructions: orderSpecialNotes || undefined,
        idempotencyKey,
      });
      setSelectedOrderId(res.orderId);
      setAppliedCoupon('');
      setCouponInput('');
      setPaymentReference('');
      setPaymentSenderPhone('');
      onCloseCart();
      onChangeSection('orders');
    } catch (err: unknown) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleAddSavedAddress = async () => {
    if (!user) return;
    const next: SavedAddress[] = [
      ...savedAddresses,
      {
        id: `addr-${Date.now()}`,
        label: newAddrLabel || 'Saved',
        addressLine: newAddrLoc.address,
        lat: newAddrLoc.lat,
        lng: newAddrLoc.lng,
      },
    ];
    await saveProfileDetails(profilePhoneEdit, next);
    setProfileSavedMsg('Address saved to your profile.');
    setTimeout(() => setProfileSavedMsg(null), 3000);
  };

  const handleRemoveSavedAddress = async (id: string) => {
    await saveProfileDetails(
      profilePhoneEdit,
      savedAddresses.filter((a) => a.id !== id)
    );
  };

  return (
    <div className="bg-[#FAF9F7] min-h-[calc(100vh-4rem)] text-stone-900">
      {section === 'menu' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
          {/* Editorial Hero Split */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between bg-white border border-stone-200 rounded-xl p-6 sm:p-10">
              <div className="space-y-4">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E85D04]">
                  Ali Baba Samosa Chat · Farash Town, Islamabad · Est. 2007
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-stone-950 leading-[1.08]">
                  Fresh hand-folded samosas, chaat &amp; biryani—made daily in Islamabad.
                </h1>
                <p className="text-sm sm:text-base text-stone-600 max-w-xl leading-relaxed">
                  Serving Sultana Foundation Road &amp; Farash Town for over 15 years. Order hot samosas with complimentary Lahori chana &amp; chutneys, Sindhi chicken biryani, desi ghee jalebi, or wedding platters—with COD, EasyPaisa, and JazzCash.
                </p>
              </div>

              <div className="pt-8 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex rounded-lg border border-stone-200 p-1 bg-stone-100">
                    <button
                      type="button"
                      onClick={() => setOrderType('DELIVERY')}
                      className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                        orderType === 'DELIVERY'
                          ? 'bg-stone-900 text-white shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <Truck className="w-4 h-4" />
                      <span>Home Delivery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderType('PICKUP')}
                      className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                        orderType === 'PICKUP'
                          ? 'bg-stone-900 text-white shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>Self Pickup</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onChangeSection('presentation')}
                    className="px-3.5 py-2.5 rounded-md border border-stone-300 bg-white hover:bg-stone-50 text-xs sm:text-sm font-semibold text-stone-800 transition-colors"
                  >
                    Owner Presentation Guide
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
                  <span className="font-medium text-stone-900">
                    Promo codes: <span className="font-mono font-bold text-[#E85D04]">SAMOSA15</span> (15% off Rs. 800+) ·{' '}
                    <span className="font-mono font-bold text-[#E85D04]">ALIBABA100</span> (Rs. 100 off Rs. 600+)
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-xl overflow-hidden border border-stone-200 bg-stone-900 min-h-[260px] sm:min-h-[320px]">
              <img
                src="/src/assets/images/alibaba_hero_spread_1795892316876.jpg"
                alt="Ali Baba Samosa Chat golden samosas, chana chaat, mint and imli chutneys, jalebi and doodh patti chai"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </section>

          {/* Store & Coverage Strip */}
          <section className="bg-white border border-stone-200 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-5 space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                {branches.length > 1 ? 'Select Fulfillment Branch' : 'Main Islamabad Branch (Expansion-Ready)'}
              </label>
              <div className="grid grid-cols-1 gap-2">
                {branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBranchId(b.id)}
                    className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                      selectedBranch.id === b.id
                        ? 'border-[#E85D04] bg-orange-50/60'
                        : 'border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-stone-900">{b.name}</span>
                      <span className="text-[11px] font-mono text-stone-500">{b.code}</span>
                    </div>
                    <p className="text-xs text-stone-600 mt-0.5">{b.address}</p>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {b.deliveryRadiusKm} km Islamabad delivery · Free over {formatPKR(b.freeDeliveryThreshold)}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {orderType === 'DELIVERY' ? (
                <>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Verify Islamabad Delivery Area &amp; Coverage
                  </label>
                  <AddressAutocompleteInput
                    mapsApiKey={mapsApiKey}
                    value={deliveryLoc.address}
                    onSelect={setDeliveryLoc}
                  />
                </>
              ) : (
                <div className="p-4 rounded-lg bg-stone-50 border border-stone-200">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Self-Collection Counter
                  </p>
                  <p className="text-sm font-semibold text-stone-900 mt-1">{selectedBranch.name}</p>
                  <p className="text-sm text-stone-600">{selectedBranch.address}</p>
                  <p className="text-xs text-emerald-700 font-medium mt-1">
                    Zero delivery fee · Fresh counter pickup ready in 10–15 minutes
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Menu Filter Bar & Catalog Grid */}
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveCategoryId('all')}
                  className={`px-3.5 py-1.5 rounded-md text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    activeCategoryId === 'all'
                      ? 'bg-stone-900 text-white'
                      : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  All Dishes
                </button>
                {categories
                  .filter((c) => c.isActive)
                  .map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategoryId(cat.id)}
                      className={`px-3.5 py-1.5 rounded-md text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                        activeCategoryId === cat.id
                          ? 'bg-stone-900 text-white'
                          : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter dishes or dietary tags..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-stone-200 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-600/25 focus:border-orange-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-stone-300 transition-colors"
                >
                  <div>
                    <div className="aspect-[4/3] bg-stone-100 overflow-hidden">
                      <img
                        src={product.imageUrl || '/src/assets/images/alibaba_samosa_box_1795892316918.jpg'}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-display text-lg font-bold text-stone-950 leading-snug">
                          {product.name}
                        </h2>
                        <span className="font-mono tabular-nums font-bold text-base text-stone-950 shrink-0">
                          {formatPKR(product.basePrice)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-stone-500">
                        {product.dietaryTag || 'Kitchen Special'} · {product.prepTimeMinutes} min prep
                      </p>
                      <p className="text-sm text-stone-600 line-clamp-2">{product.description}</p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3">
                    {!product.isAvailable ? (
                      <span className="text-xs font-semibold text-red-700 uppercase">
                        Temporarily Sold Out
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openCustomizer(product)}
                        className="w-full py-2.5 px-4 rounded-md bg-stone-900 hover:bg-[#E85D04] text-white text-sm font-semibold transition-colors"
                      >
                        Customize &amp; Add
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Brand Heritage & Storefront Showcase (Section 3 of 4) */}
          <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#E85D04]">
                  Farash Town Heritage · Since 2007
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-950 mt-1">
                  15+ Years of Hygiene, Taste &amp; Islamabad Hospitality
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onChangeSection('presentation')}
                className="px-4 py-2 rounded-md bg-stone-900 hover:bg-[#E85D04] text-white text-xs font-semibold transition-colors"
              >
                Explore Website Guide for Owners
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="border border-stone-200 rounded-xl overflow-hidden bg-[#FAF9F7]">
                <div className="aspect-[4/3] bg-stone-100">
                  <img
                    src="/assets/aistudio/FB_IMG_1795891604190_af5a55e7.jpg"
                    alt="Ali Baba Samosa Chat Farash Town Islamabad store counter"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4">
                  <p className="font-display font-bold text-sm text-stone-950">
                    Farash Town Flagship Counter
                  </p>
                  <p className="text-xs text-stone-600 mt-1">
                    Sultana Foundation Road — fresh samosas, pakoray &amp; morning special chana.
                  </p>
                </div>
              </div>

              <div className="border border-stone-200 rounded-xl overflow-hidden bg-[#FAF9F7]">
                <div className="aspect-[4/3] bg-stone-100">
                  <img
                    src="/assets/aistudio/FB_IMG_1795891598703_ea368626.jpg"
                    alt="Ali Baba founder preparing snacks in Islamabad"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="p-4">
                  <p className="font-display font-bold text-sm text-stone-950">
                    Crafted Under Founder Supervision
                  </p>
                  <p className="text-xs text-stone-600 mt-1">
                    Daily event &amp; shadi bulk trays made to order with clean ingredients.
                  </p>
                </div>
              </div>

              <div className="border border-stone-200 rounded-xl overflow-hidden bg-[#FAF9F7]">
                <div className="aspect-[4/3] bg-[#FAF7F0]">
                  <img
                    src="/src/assets/images/alibaba_brand_emblem_1795892315519.jpg"
                    alt="Ali Baba Samosa Chat 2026 unified brand crest"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-4">
                  <p className="font-display font-bold text-sm text-stone-950">
                    Expansion-Ready Brand System
                  </p>
                  <p className="text-xs text-stone-600 mt-1">
                    Unified 2026 crest built to scale cleanly to upcoming Islamabad sectors.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Quiet Footer (Section 4 of 4) */}
          <footer className="border-t border-stone-200 pt-6 pb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-600">
            <div className="space-y-1">
              <p className="font-display font-bold text-sm text-stone-950">
                Ali Baba Samosa Chat · Sultana Foundation Road, Farash Town, Islamabad
              </p>
              <p>
                Order &amp; Catering Lines: 0323-5967989 · 0302-5995845 · 0305-5534028 · TikTok @alibabasamosachat
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-medium">
              <button type="button" onClick={() => onChangeSection('presentation')} className="hover:text-[#E85D04]">
                Owner Presentation
              </button>
              <button type="button" onClick={() => onChangeSection('support')} className="hover:text-[#E85D04]">
                Support &amp; Terms
              </button>
            </div>
          </footer>
        </main>
      )}

      {section === 'orders' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold text-stone-950">
                Order Tracking &amp; History
              </h1>
              <p className="text-sm text-stone-600">
                Live kitchen preparation progress, rider dispatch route, and instant one-click reorder.
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => void signIn()}
                className="px-4 py-2 rounded-md bg-[#E85D04] text-white text-sm font-semibold"
              >
                Sign In to View Your Orders
              </button>
            )}
          </div>

          {notifications.filter((n) => !n.isRead).length > 0 && (
            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Recent Order Alerts
              </p>
              <div className="space-y-2">
                {notifications
                  .filter((n) => !n.isRead)
                  .slice(0, 4)
                  .map((n) => (
                    <div
                      key={n.id}
                      className="flex items-center justify-between gap-4 text-sm bg-orange-50/70 border border-orange-200 rounded-md px-3 py-2"
                    >
                      <div>
                        <span className="font-semibold text-stone-900">{n.title}: </span>
                        <span className="text-stone-700">{n.body}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="text-xs font-semibold text-orange-700 hover:underline shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {myOrders.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-stone-900">
                {user ? 'No orders placed yet.' : 'Sign in with Google to track orders and reorder.'}
              </p>
              <button
                type="button"
                onClick={() => onChangeSection('menu')}
                className="px-4 py-2 rounded-md bg-stone-900 text-white text-sm font-semibold"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-3">
                {myOrders.map((ord) => (
                  <div
                    key={ord.id}
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={`cursor-pointer bg-white border rounded-xl p-4 space-y-2 transition-colors ${
                      trackedOrder?.id === ord.id
                        ? 'border-[#E85D04] ring-1 ring-[#E85D04]'
                        : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-stone-950">
                        {ord.orderNumber}
                      </span>
                      <StatusLabel status={ord.status} />
                    </div>
                    <p className="text-xs text-stone-600">
                      {branches.find((b) => b.id === ord.branchId)?.name || ord.branchId} ·{' '}
                      {ord.orderType} · {ord.paymentMethod} ({ord.paymentStatus.replace(/_/g, ' ')})
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-stone-500">
                        {ord.items.map((i) => `${i.quantity}x ${i.productName}`).join(', ')}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-sm text-stone-950">
                        {formatPKR(ord.totalAmount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {trackedOrder && (
                <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                        Live Tracking · {trackedOrder.orderType} · {trackedOrder.paymentMethod}
                      </p>
                      <h2 className="font-display text-2xl font-bold text-stone-950 mt-0.5">
                        Order {trackedOrder.orderNumber}
                      </h2>
                      {trackedOrder.paymentReference && (
                        <p className="text-xs text-stone-600 mt-1">
                          Wallet TID: <span className="font-mono font-bold">{trackedOrder.paymentReference}</span> ·{' '}
                          <span className="font-semibold text-amber-700">
                            {trackedOrder.paymentStatus.replace(/_/g, ' ')}
                          </span>
                        </p>
                      )}
                      {trackedOrder.delayReason && (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1 mt-2">
                          Kitchen update: {trackedOrder.delayReason}
                        </p>
                      )}
                      {trackedOrder.rejectionReason && (
                        <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded px-2.5 py-1 mt-2">
                          Rejection reason: {trackedOrder.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {trackedOrder.status === 'NEW' && (
                        <button
                          type="button"
                          onClick={() =>
                            void changeOrderStatus({
                              order: trackedOrder,
                              toStatus: 'CANCELLED',
                              reason: 'Cancelled by customer prior to branch acceptance',
                            })
                          }
                          className="px-3 py-1.5 rounded-md border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
                        >
                          Cancel Order
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          reorderFromOrder(trackedOrder);
                          onOpenCart();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-stone-900 text-white text-xs font-semibold hover:bg-[#E85D04]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reorder</span>
                      </button>
                    </div>
                  </div>

                  {/* Lifecycle Stepper */}
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    {(trackedOrder.orderType === 'DELIVERY'
                      ? [
                          'NEW',
                          'BRANCH_ACCEPTED',
                          'KITCHEN_QUEUED',
                          'PREPARING',
                          'OUT_FOR_DELIVERY',
                          'DELIVERED',
                        ]
                      : [
                          'NEW',
                          'BRANCH_ACCEPTED',
                          'KITCHEN_QUEUED',
                          'PREPARING',
                          'READY_FOR_PICKUP',
                          'COLLECTED',
                        ]
                    ).map((step, idx, arr) => {
                      const currentIdx = arr.indexOf(trackedOrder.status);
                      const active =
                        trackedOrder.status === step ||
                        (trackedOrder.status === 'READY' && step === 'PREPARING') ||
                        (currentIdx !== -1 && idx <= currentIdx);
                      return (
                        <div
                          key={step}
                          className={`p-2 rounded-md border text-[11px] font-semibold text-center ${
                            active
                              ? 'bg-orange-50 border-[#E85D04] text-stone-950'
                              : 'bg-stone-50 border-stone-200 text-stone-400'
                          }`}
                        >
                          {step.replace(/_/g, ' ')}
                        </div>
                      );
                    })}
                  </div>

                  {trackedOrder.orderType === 'DELIVERY' &&
                    typeof trackedOrder.deliveryLat === 'number' &&
                    typeof trackedOrder.deliveryLng === 'number' && (
                      <DeliveryCoverageAndTrackingMap
                        mapsApiKey={mapsApiKey}
                        branch={
                          branches.find((b) => b.id === trackedOrder.branchId) || selectedBranch
                        }
                        destination={{
                          lat: trackedOrder.deliveryLat,
                          lng: trackedOrder.deliveryLng,
                          label: trackedOrder.deliveryAddress,
                        }}
                        rider={(() => {
                          const r = workers.find((w) => w.id === trackedOrder.riderId);
                          if (!r || typeof r.lat !== 'number' || typeof r.lng !== 'number') {
                            return undefined;
                          }
                          return { lat: r.lat, lng: r.lng, name: r.fullName };
                        })()}
                        heightClass="h-64"
                      />
                    )}

                  <div className="border-t border-stone-100 pt-4 space-y-2 text-sm">
                    {trackedOrder.items.map((line, i) => (
                      <div key={i} className="flex justify-between gap-4">
                        <span className="text-stone-700">
                          {line.quantity}x {line.productName}
                          {line.variantName ? ` (${line.variantName})` : ''}
                        </span>
                        <span className="font-mono tabular-nums font-medium">
                          {formatPKR(line.lineTotal)}
                        </span>
                      </div>
                    ))}
                    <div className="border-t border-stone-100 pt-2 flex justify-between font-bold text-stone-950">
                      <span>Total ({trackedOrder.paymentMethod})</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(trackedOrder.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {section === 'account' && (
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <h1 className="font-display text-3xl font-bold text-stone-950">
            Profile &amp; Saved Delivery Addresses
          </h1>
          {!user ? (
            <div className="bg-white border border-stone-200 rounded-xl p-8 text-center space-y-4">
              <p className="text-stone-700">
                Sign in with Google to save delivery addresses and speed up checkout.
              </p>
              <button
                type="button"
                onClick={() => void signIn()}
                className="px-5 py-2.5 rounded-md bg-[#E85D04] text-white font-semibold text-sm"
              >
                Sign In with Google
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold">Contact Details</h2>
                <div>
                  <label className="block text-xs font-semibold text-stone-500 uppercase mb-1">
                    Name
                  </label>
                  <p className="text-sm font-medium text-stone-900">{user.displayName}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-500 uppercase mb-1">
                    Email
                  </label>
                  <p className="text-sm font-medium text-stone-900">{user.email}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-500 uppercase mb-1">
                    Delivery Phone
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={profilePhoneEdit}
                      onChange={(e) => setProfilePhoneEdit(e.target.value)}
                      placeholder="+92 323 5967989"
                      className="flex-1 px-3 py-2 text-sm border border-stone-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void saveProfileDetails(profilePhoneEdit, savedAddresses);
                        setProfileSavedMsg('Phone number updated.');
                      }}
                      className="px-3.5 py-2 bg-stone-900 text-white text-xs font-semibold rounded-md"
                    >
                      Save
                    </button>
                  </div>
                </div>
                {profileSavedMsg && (
                  <p className="text-xs font-semibold text-emerald-700">{profileSavedMsg}</p>
                )}
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold">Add Delivery Address</h2>
                <input
                  type="text"
                  value={newAddrLabel}
                  onChange={(e) => setNewAddrLabel(e.target.value)}
                  placeholder="Label (Home Farash Town, Office Chak Shahzad, Hostel)"
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                />
                <AddressAutocompleteInput
                  mapsApiKey={mapsApiKey}
                  value={newAddrLoc.address}
                  onSelect={setNewAddrLoc}
                />
                <button
                  type="button"
                  onClick={() => void handleAddSavedAddress()}
                  className="w-full py-2.5 rounded-md bg-[#E85D04] text-white text-sm font-semibold"
                >
                  Save Address
                </button>

                <div className="pt-3 border-t border-stone-100 space-y-2">
                  {savedAddresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex items-start justify-between gap-2 p-3 rounded-lg bg-stone-50 border border-stone-200"
                    >
                      <div>
                        <p className="text-xs font-bold text-stone-900">{addr.label}</p>
                        <p className="text-xs text-stone-600">{addr.addressLine}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveSavedAddress(addr.id)}
                        className="text-stone-400 hover:text-red-600"
                        aria-label="Delete address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {section === 'support' && (
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-4">
            <h1 className="font-display text-3xl font-bold text-stone-950">
              Customer Support &amp; Store Location
            </h1>
            <p className="text-sm text-stone-600">
              Need help with an active delivery, EasyPaisa/JazzCash payment verification, or shadi/event party platters? Reach Ali Baba Samosa Chat directly in Farash Town, Islamabad.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
              <div className="p-4 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-xs font-semibold uppercase text-stone-500">Store Hotlines &amp; WhatsApp</p>
                <p className="font-semibold text-stone-900 mt-1">
                  {organization.supportPhone} · 0302-5995845 · 0305-5534028
                </p>
              </div>
              <div className="p-4 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-xs font-semibold uppercase text-stone-500">Social &amp; Support Email</p>
                <p className="font-semibold text-stone-900 mt-1">
                  {organization.supportEmail} · TikTok @alibabasamosachat
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 space-y-4">
            <h2 className="font-display text-xl font-bold text-stone-950">
              Terms of Service &amp; Privacy Policy
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              Ali Baba Samosa Chat operates an in-house Islamabad delivery fleet from Sultana Foundation Road, Farash Town and calculates all order totals, GST, promotional discounts, and EasyPaisa/JazzCash verification records server-side. Personal delivery addresses and phone numbers are stored in private account documents strictly accessible to the account holder and authorized store dispatch staff.
            </p>
            <p className="text-sm text-stone-600 leading-relaxed">
              This application integrates Google Maps Platform features for delivery address autocomplete, coverage verification, and live dispatch routing. By using address search or map views, you agree to the{' '}
              <a
                href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-medium text-[#E85D04]"
              >
                Google Maps / Google Earth Additional Terms of Service
              </a>{' '}
              and the{' '}
              <a
                href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-medium text-[#E85D04]"
              >
                Google Privacy Policy
              </a>
              .
            </p>
          </div>
        </main>
      )}

      {/* Product Customization Modal */}
      {customizingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200">
            <div className="relative h-52 bg-stone-100">
              <img
                src={customizingProduct.imageUrl}
                alt={customizingProduct.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setCustomizingProduct(null)}
                aria-label="Close product customization"
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 text-stone-900 flex items-center justify-center shadow"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-stone-950">
                  {customizingProduct.name}
                </h2>
                <p className="text-sm text-stone-600 mt-1">{customizingProduct.description}</p>
              </div>

              {customizingProduct.variants && customizingProduct.variants.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Choose Size / Style
                  </p>
                  <div className="space-y-2">
                    {customizingProduct.variants.map((v) => (
                      <label
                        key={v.id}
                        className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer ${
                          selectedVariant?.id === v.id
                            ? 'border-[#E85D04] bg-orange-50/50'
                            : 'border-stone-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="variant"
                            checked={selectedVariant?.id === v.id}
                            onChange={() => setSelectedVariant(v)}
                            className="accent-[#E85D04]"
                          />
                          <span className="text-sm font-medium text-stone-900">{v.name}</span>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-stone-600">
                          {v.priceDelta === 0
                            ? 'Included'
                            : `${v.priceDelta > 0 ? '+' : '-'}${formatPKR(Math.abs(v.priceDelta))}`}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {customizingProduct.addons && customizingProduct.addons.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Chutneys &amp; Add-ons
                  </p>
                  <div className="space-y-2">
                    {customizingProduct.addons.map((addon) => {
                      const checked = selectedAddons.some((a) => a.id === addon.id);
                      return (
                        <label
                          key={addon.id}
                          className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer ${
                            checked ? 'border-[#E85D04] bg-orange-50/50' : 'border-stone-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedAddons((prev) =>
                                  checked
                                    ? prev.filter((a) => a.id !== addon.id)
                                    : [...prev, addon]
                                )
                              }
                              className="accent-[#E85D04]"
                            />
                            <span className="text-sm font-medium text-stone-900">{addon.name}</span>
                          </div>
                          <span className="text-xs font-mono tabular-nums text-stone-600">
                            +{formatPKR(addon.price)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                  Kitchen Special Instructions
                </label>
                <input
                  type="text"
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                  placeholder="Spice level, chutney on side, extra crisp..."
                  className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-2 border-t border-stone-100">
                <div className="inline-flex items-center border border-stone-200 rounded-md">
                  <button
                    type="button"
                    onClick={() => setItemQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 hover:bg-stone-50"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 font-mono tabular-nums text-sm font-semibold">{itemQty}</span>
                  <button
                    type="button"
                    onClick={() => setItemQty((q) => q + 1)}
                    className="p-2.5 hover:bg-stone-50"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addToCart({
                      product: customizingProduct,
                      variant: selectedVariant,
                      addons: selectedAddons,
                      quantity: itemQty,
                      specialInstructions: itemNotes || undefined,
                    });
                    setCustomizingProduct(null);
                  }}
                  className="flex-1 py-3 px-4 rounded-md bg-[#E85D04] hover:bg-[#d15203] text-white text-sm font-semibold font-mono tabular-nums"
                >
                  Add to Order · {formatPKR(modalUnitPrice * itemQty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart & Verified Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white w-full max-w-lg h-full overflow-y-auto shadow-2xl flex flex-col justify-between">
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-stone-200 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-stone-950">
                    Your {orderType === 'DELIVERY' ? 'Delivery' : 'Pickup'} Order
                  </h2>
                  <p className="text-xs text-stone-500">
                    {selectedBranch.name} ({selectedBranch.code})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseCart}
                  aria-label="Close cart"
                  className="p-2 rounded-md hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm text-stone-600">Your cart is currently empty.</p>
                  <button
                    type="button"
                    onClick={onCloseCart}
                    className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-semibold"
                  >
                    Explore Menu
                  </button>
                </div>
              ) : (
                <form id="checkout-form" onSubmit={(e) => void handlePlaceOrder(e)} className="space-y-6">
                  {/* Cart Line Items */}
                  <div className="divide-y divide-stone-100">
                    {cart.map((item) => {
                      const unit =
                        item.product.basePrice +
                        (item.variant?.priceDelta || 0) +
                        item.addons.reduce((s, a) => s + a.price, 0);
                      return (
                        <div key={item.cartKey} className="py-3 flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-stone-900">
                              {item.product.name}
                            </p>
                            {item.variant && (
                              <p className="text-xs text-stone-500">{item.variant.name}</p>
                            )}
                            {item.addons.length > 0 && (
                              <p className="text-xs text-stone-500">
                                + {item.addons.map((a) => a.name).join(', ')}
                              </p>
                            )}
                            {item.specialInstructions && (
                              <p className="text-xs text-orange-700 italic">
                                &ldquo;{item.specialInstructions}&rdquo;
                              </p>
                            )}
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.cartKey, -1)}
                                className="w-6 h-6 rounded border border-stone-200 flex items-center justify-center"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-mono tabular-nums font-bold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.cartKey, 1)}
                                className="w-6 h-6 rounded border border-stone-200 flex items-center justify-center"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.cartKey)}
                                className="ml-2 text-stone-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-sm font-semibold text-stone-950">
                            {formatPKR(unit * item.quantity)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Coupon Code */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                      Promo Code
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder={coupons.map((c) => c.code).join(' or ')}
                        className="flex-1 px-3 py-2 text-sm border border-stone-200 rounded-md uppercase"
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedCoupon(couponInput.trim().toUpperCase())}
                        className="px-4 py-2 rounded-md bg-stone-900 text-white text-xs font-semibold"
                      >
                        Apply
                      </button>
                    </div>
                  </div>

                  {/* Fulfillment Location */}
                  {orderType === 'DELIVERY' ? (
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                        Islamabad Delivery Address &amp; Coverage Check
                      </label>
                      {savedAddresses.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {savedAddresses.map((addr) => (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() =>
                                setDeliveryLoc({
                                  address: addr.addressLine,
                                  lat: addr.lat,
                                  lng: addr.lng,
                                })
                              }
                              className="text-xs px-2.5 py-1 rounded border border-stone-200 bg-stone-50 hover:bg-stone-100 font-medium"
                            >
                              <MapPin className="w-3 h-3 inline mr-1 text-[#E85D04]" />
                              {addr.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <AddressAutocompleteInput
                        mapsApiKey={mapsApiKey}
                        value={deliveryLoc.address}
                        onSelect={setDeliveryLoc}
                      />
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs text-stone-700">
                      Self Pickup at <strong>{selectedBranch.name}</strong> ({selectedBranch.address})
                    </div>
                  )}

                  {/* Contact & Payment Method */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={customerNameInput}
                      onChange={(e) => setCustomerNameInput(e.target.value)}
                      placeholder="Full Name"
                      className="px-3 py-2 text-sm border border-stone-200 rounded-md"
                    />
                    <input
                      type="text"
                      required
                      value={customerPhoneInput}
                      onChange={(e) => setCustomerPhoneInput(e.target.value)}
                      placeholder="+92 3xx xxxxxxx"
                      className="px-3 py-2 text-sm border border-stone-200 rounded-md"
                    />
                  </div>

                  <input
                    type="text"
                    value={orderSpecialNotes}
                    onChange={(e) => setOrderSpecialNotes(e.target.value)}
                    placeholder="House / street landmark, spice note, extra chutney..."
                    className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
                  />

                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                      Payment Method (Pakistan)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('COD')}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          paymentMethod === 'COD'
                            ? 'border-[#E85D04] bg-orange-50/50'
                            : 'border-stone-200'
                        }`}
                      >
                        <Sparkles className="w-4 h-4 text-[#E85D04] mb-1" />
                        <p className="text-xs font-bold text-stone-900">Cash on Delivery</p>
                        <p className="text-[11px] text-stone-500">Pay rider / counter</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('EASYPAISA')}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          paymentMethod === 'EASYPAISA'
                            ? 'border-emerald-600 bg-emerald-50/50'
                            : 'border-stone-200'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-emerald-700 mb-1" />
                        <p className="text-xs font-bold text-stone-900">EasyPaisa</p>
                        <p className="text-[11px] text-stone-500">Mobile wallet / Till</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('JAZZCASH')}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          paymentMethod === 'JAZZCASH'
                            ? 'border-red-600 bg-red-50/50'
                            : 'border-stone-200'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-red-700 mb-1" />
                        <p className="text-xs font-bold text-stone-900">JazzCash</p>
                        <p className="text-[11px] text-stone-500">Mobile wallet / IBFT</p>
                      </button>
                    </div>

                    {(paymentMethod === 'EASYPAISA' || paymentMethod === 'JAZZCASH') && (
                      <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs">
                        <div>
                          <p className="font-bold text-stone-900">
                            Send{' '}
                            {formatPKR(
                              serverQuote?.valid ? serverQuote.totalAmount : cartSubtotal
                            )}{' '}
                            via {paymentMethod === 'EASYPAISA' ? 'EasyPaisa' : 'JazzCash'}:
                          </p>
                          <p className="text-stone-700 mt-0.5 font-mono">
                            Account:{' '}
                            <strong>
                              {paymentMethod === 'EASYPAISA'
                                ? organization.easypaisaNumber || '0323-5967989'
                                : organization.jazzcashNumber || '0302-5995845'}
                            </strong>{' '}
                            · Title:{' '}
                            <strong>
                              {paymentMethod === 'EASYPAISA'
                                ? organization.easypaisaTitle || organization.name
                                : organization.jazzcashTitle || organization.name}
                            </strong>
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={paymentReference}
                            onChange={(e) => setPaymentReference(e.target.value)}
                            placeholder="Transaction ID (TID e.g. 12345678901)"
                            className="px-2.5 py-2 text-xs bg-white border border-amber-300 rounded-md font-mono"
                          />
                          <input
                            type="text"
                            value={paymentSenderPhone}
                            onChange={(e) => setPaymentSenderPhone(e.target.value)}
                            placeholder="Sender Mobile (03xx-xxxxxxx)"
                            className="px-2.5 py-2 text-xs bg-white border border-amber-300 rounded-md font-mono"
                          />
                        </div>
                        <p className="text-[11px] text-stone-600">
                          Our counter manager verifies your TID instantly before kitchen dispatch.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Authoritative Server Quote Breakdown */}
                  <div className="bg-stone-50 border border-stone-200 rounded-lg p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-stone-600">
                      <span>Subtotal (Server Verified)</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(serverQuote?.valid ? serverQuote.subtotal : cartSubtotal)}
                      </span>
                    </div>
                    {serverQuote?.discountAmount ? (
                      <div className="flex justify-between text-emerald-700 font-medium">
                        <span>Promo ({serverQuote.appliedCouponCode})</span>
                        <span className="font-mono tabular-nums">
                          -{formatPKR(serverQuote.discountAmount)}
                        </span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-stone-600">
                      <span>
                        Delivery Fee{' '}
                        {serverQuote?.distanceKm ? `(${serverQuote.distanceKm} km)` : ''}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(serverQuote?.deliveryFee ?? 0)}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>GST ({(selectedBranch.taxRate * 100).toFixed(1)}%)</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(serverQuote?.taxAmount ?? 0)}
                      </span>
                    </div>
                    <div className="border-t border-stone-200 pt-2 flex justify-between font-bold text-base text-stone-950">
                      <span>Total Due</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(serverQuote?.valid ? serverQuote.totalAmount : cartSubtotal)}
                      </span>
                    </div>
                  </div>

                  {checkoutError && (
                    <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                      {checkoutError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={placingOrder || quoteLoading || Boolean(serverQuote && !serverQuote.valid)}
                    className="w-full py-3.5 rounded-md bg-[#E85D04] hover:bg-[#d15203] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    {!user ? (
                      <span>Sign In with Google &amp; Place Order</span>
                    ) : placingOrder ? (
                      <span>Verifying Payment &amp; Dispatching...</span>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>
                          Confirm Order ·{' '}
                          {formatPKR(serverQuote?.valid ? serverQuote.totalAmount : cartSubtotal)}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            <div className="px-6 py-3 border-t border-stone-100 text-[11px] text-stone-500 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Prices, coupons, and delivery zones are validated server-side.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
