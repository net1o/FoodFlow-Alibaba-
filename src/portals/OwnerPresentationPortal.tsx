import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChefHat,
  CreditCard,
  LayoutGrid,
  MapPin,
  Printer,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Truck,
} from 'lucide-react';
import { formatPKR } from '../modules/core/businessLogic.ts';

interface OwnerPresentationPortalProps {
  onOpenStorefront: () => void;
}

interface SlideDef {
  number: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  plainSummary: string;
  bullets: { heading: string; detail: string }[];
  visualType:
    | 'cover'
    | 'brand'
    | 'ordering'
    | 'payments'
    | 'counter'
    | 'kitchen'
    | 'rider'
    | 'hq'
    | 'expansion'
    | 'checklist';
}

const SLIDES: SlideDef[] = [
  {
    number: '01',
    eyebrow: 'Executive Overview · Islamabad Flagship',
    title: 'Ali Baba Samosa Chat — Digital Store & Expansion System',
    subtitle:
      'Built around your Farash Town kitchen (Est. 2007) so customers order directly, staff work faster, and opening future Islamabad branches takes minutes.',
    plainSummary:
      'Think of this website as four connected screens running inside one system: a Menu Website for customers, a Cash & Dispatch screen for your counter, a Cooking Screen for Ustad & chefs, and a Phone App for your riders.',
    bullets: [
      {
        heading: '1 Main Branch Today, Ready for 10+ Tomorrow',
        detail:
          'Starts cleanly as 1 shop on Sultana Foundation Road, Farash Town (ISB-MAIN), without confusing customers with empty branch menus.',
      },
      {
        heading: 'Zero App Commissions',
        detail:
          'Keep 100% of every rupee instead of paying 25%–30% per order to third-party delivery apps.',
      },
      {
        heading: 'Pakistani Rupees & Local Wallets',
        detail:
          'Everything displays in Rs. (PKR) and supports Cash on Delivery, EasyPaisa (0323-5967989), and JazzCash (0302-5995845).',
      },
    ],
    visualType: 'cover',
  },
  {
    number: '02',
    eyebrow: '2026 Brand Upgrade & Visual Identity',
    title: 'From Local Street Legend to Expansion-Ready Islamabad Brand',
    subtitle:
      'Unifying your trusted 15-year storefront heritage with one recognizable logo, disciplined color palette, and consistent food photography.',
    plainSummary:
      'Before, your Facebook page, round Urdu board, and cartoon logos looked slightly different from each other. The new identity keeps your signature saffron orange, emerald chutney green, and deep charcoal so customers trust your brand across Islamabad.',
    bullets: [
      {
        heading: 'Consistent Spelling & Heritage Stamp',
        detail:
          'Standardized to "Ali Baba Samosa Chat · Founded 2007 · Islamabad" across website headers, Google previews, and phone icons.',
      },
      {
        heading: 'Color System That Works on Signs, Boxes & Phones',
        detail:
          'Saffron Orange (#E85D04) for energy & appetite, Heritage Emerald (#15803D) for fresh chutney/halal trust, and Charcoal (#141210) for crisp readability.',
      },
      {
        heading: 'Real Shop Photos + Commercial Dish Cards',
        detail:
          'Highlights your authentic Farash Town counter, Ali Baba himself, and real chaat bowls alongside high-clarity samosa, biryani, and jalebi photography.',
      },
    ],
    visualType: 'brand',
  },
  {
    number: '03',
    eyebrow: 'Customer Experience · No Login Needed to Browse',
    title: 'How Customers Order in 3 Simple Steps',
    subtitle:
      'Mobile-friendly storefront designed for quick tea-time, breakfast chana, biryani lunch, and wedding platter orders.',
    plainSummary:
      'A customer in Chak Shahzad, Tramri, Khanna Pul, or Farash Town opens your link, picks Aloo/Chicken Samosas, Special Samosa Chaat, Creamy Fruit Chaat, or Sindhi Biryani, and sees their exact delivery fee before confirming.',
    bullets: [
      {
        heading: 'Authentic Menu With Free Chana & Raita Options',
        detail:
          'Matches your real menu board: Samosas with free Lahori chana, Special Samosa Chaat, Dahi Bhalla, Gol Gappay, Sindhi Biryani, Desi Ghee Jalebi, and Khoya Badam Shakes.',
      },
      {
        heading: 'Automatic 12 km Islamabad Coverage Check',
        detail:
          'Google Maps measures distance from Sultana Foundation Road automatically. Free delivery activates automatically on orders above Rs. 1,500.',
      },
      {
        heading: 'Tamper-Proof Pricing & Promos',
        detail:
          'Discounts like SAMOSA15 (15% off Rs. 800+) and ALIBABA100 (Rs. 100 off Rs. 600+) are verified on the server so nobody can fake a total.',
      },
    ],
    visualType: 'ordering',
  },
  {
    number: '04',
    eyebrow: 'Payments in Pakistan · Zero Paperwork Needed',
    title: 'Cash on Delivery, EasyPaisa & JazzCash Built In',
    subtitle:
      'Start accepting mobile wallet payments on Day 1 using your existing shop numbers—upgrade to automated bank API whenever you want.',
    plainSummary:
      'Customers choose Cash on Delivery, EasyPaisa, or JazzCash at checkout. For mobile wallets, the website displays your shop account number and asks the customer to enter their Transaction ID (TID) SMS code.',
    bullets: [
      {
        heading: 'EasyPaisa & JazzCash TID Verification',
        detail:
          'Customers send money to 0323-5967989 (EasyPaisa) or 0302-5995845 (JazzCash) and type the 11-digit TID. Your counter verifies the SMS and taps "Verify & Mark Paid".',
      },
      {
        heading: 'Cash on Delivery (COD) Ledger',
        detail:
          'Riders record exact cash collected at the door separately from their own salary so cash registers never mix up.',
      },
      {
        heading: 'Change Numbers Anytime Without Code',
        detail:
          'Want to switch to a new till number later? Update it in Super Admin -> System Settings in 10 seconds.',
      },
    ],
    visualType: 'payments',
  },
  {
    number: '05',
    eyebrow: 'Counter Manager Screen · Branch Ops',
    title: 'Manage Orders, Assign Riders & Close the Cash Register',
    subtitle:
      'One clean control board for the counter lead to accept new orders, verify wallet TIDs, and balance every rupee at closing time.',
    plainSummary:
      'When an order arrives from the website, it rings in Branch Ops. Your manager checks the payment (if EasyPaisa/JazzCash), accepts the order into the kitchen, and lets the system recommend the best free rider.',
    bullets: [
      {
        heading: 'Smart Rider Recommendation',
        detail:
          'Automatically suggests the closest available rider with the fewest active deliveries—no shouting across the shop.',
      },
      {
        heading: 'Nightly Cash Drawer Closing Check',
        detail:
          'Enter counted cash in the register at night; the system compares Expected COD Cash vs. Actual Cash and flags any variance immediately.',
      },
      {
        heading: 'Full Action History',
        detail:
          'Every refund, cancellation, or price edit records who did it and when.',
      },
    ],
    visualType: 'counter',
  },
  {
    number: '06',
    eyebrow: 'Kitchen Display System · Dark High-Contrast Screen',
    title: 'Live Kitchen Screen Keeps Every Batch Crisp & Hot',
    subtitle:
      'Designed for kitchen tablets or monitors so chefs never lose paper tickets near hot karahis.',
    plainSummary:
      'Once the counter accepts an order, it pops up automatically on the dark Kitchen KDS screen. Chefs tap items as they pack them and tap "Ready" when the samosas, chaat, or biryani leave the pass.',
    bullets: [
      {
        heading: 'Tap-to-Tick Dish Lines',
        detail:
          'Large buttons work smoothly even in a busy kitchen environment—no tiny checkboxes.',
      },
      {
        heading: 'Automatic Raw Material Stock Deduction',
        detail:
          'Every accepted samosa or biryani plate automatically subtracts Maida, Potatoes, Oil, Rice, or Qeema from store stock based on your recipe.',
      },
      {
        heading: 'One-Tap Delay Warning',
        detail:
          'If a wedding tray needs 10 extra minutes during rush hour, one tap alerts the counter and customer automatically.',
      },
    ],
    visualType: 'kitchen',
  },
  {
    number: '07',
    eyebrow: 'Staff & Rider App · Zero Play Store Fees',
    title: 'Install Directly on Any Rider or Staff Phone (PWA)',
    subtitle:
      'Riders open the website on Chrome or Safari and tap "Install App"—it works full-screen like a native app without publishing to Google Play.',
    plainSummary:
      'Your delivery riders do not need expensive phones or app store downloads. They sign in with their Google account, clock in for their shift, see assigned deliveries, and launch turn-by-turn Google Maps.',
    bullets: [
      {
        heading: '1-Tap Google Maps Directions',
        detail:
          'Opens straight from Farash Town to the customer’s exact pin in Chak Shahzad, Tramri, or Khanna Pul.',
      },
      {
        heading: 'Accept / Reject With Reason',
        detail:
          'If a rider’s bike has a flat tire, they decline with one tap and the system immediately suggests the next rider.',
      },
      {
        heading: 'Transparent Weekly Salary & Advances',
        detail:
          'Riders see their shift wage + Rs. 70/order delivery incentive minus petrol advances—reducing end-of-week disputes.',
      },
    ],
    visualType: 'rider',
  },
  {
    number: '08',
    eyebrow: 'Owner Control Room · 21 Built-In Business Tools',
    title: 'Super Admin HQ: Run Everything Without Calling a Programmer',
    subtitle:
      'Only the owner (dazzlingmushk@gmail.com) can see and control all 21 management screens.',
    plainSummary:
      'Change samosa prices, pause sold-out dishes, create Eid/Ramzan promo codes, record morning Sabzi Mandi expenses, track low flour/oil stock, approve rider salaries, and download Excel/CSV reports anytime.',
    bullets: [
      {
        heading: 'Live Menu, Price & Promo Control',
        detail:
          'Edit prices in Rupees or mark an item Sold Out with 1 click—customers see the update within 1 second.',
      },
      {
        heading: 'Inventory & Supplier Alerts',
        detail:
          'Tracks I-11 Sabzi Mandi, Halal Meat, and Chak Shahzad Dairy stock; highlights low ingredients before you run out.',
      },
      {
        heading: 'Weekly Payroll & CSV Exports',
        detail:
          'Calculate staff wages + per-order bonuses minus advances, and export clean financial spreadsheets.',
      },
    ],
    visualType: 'hq',
  },
  {
    number: '09',
    eyebrow: 'Future Growth Blueprint · Scaling Across Islamabad',
    title: 'How Expanding From 1 Branch to Many Works Automatically',
    subtitle:
      'Today your storefront hides branch complexity. The day you open Branch #2 in G-11, F-10, or DHA Islamabad, everything adapts automatically.',
    plainSummary:
      'Most small shop websites break and require an expensive rebuild when a second branch opens. Your platform was architected from Day 1 with branch codes (ISB-MAIN, ISB-G11, ISB-F10) built underneath.',
    bullets: [
      {
        heading: 'Step 1 (Today): Single Flagship Simplicity',
        detail:
          'With 1 branch in the database, customers go straight to the menu without picking a location dropdown.',
      },
      {
        heading: 'Step 2 (New Branch Opens): 30-Second Setup',
        detail:
          'Owner opens Super Admin -> Branch Management, enters e.g. "Ali Baba — F-10 Markaz (ISB-F10)" and coordinates.',
      },
      {
        heading: 'Step 3: Smart Routing Turns On Automatically',
        detail:
          'Customer checkout automatically shows branch selection, separates F-10 kitchen orders from Farash Town kitchen orders, and tracks profit per branch.',
      },
    ],
    visualType: 'expansion',
  },
  {
    number: '10',
    eyebrow: 'Go-Live Playbook · Non-Coder Checklist',
    title: 'Your 5-Minute Owner Launch Checklist',
    subtitle:
      'Simple steps to start taking real Islamabad orders and onboarding your counter & delivery team today.',
    plainSummary:
      'Everything is already live on the web and connected to your database. Follow these five simple actions to go from setup to your first live online order.',
    bullets: [
      {
        heading: '1. Sign In as Owner (Super Admin)',
        detail:
          'Click "Sign In" at the top right with dazzlingmushk@gmail.com to unlock the "Ops" menu (Super Admin HQ, Branch Ops, Kitchen KDS, Worker PWA).',
      },
      {
        heading: '2. Confirm Menu Prices & Wallet Numbers',
        detail:
          'Check System Settings in Super Admin HQ to confirm EasyPaisa (0323-5967989) & JazzCash (0302-5995845) and adjust any dish prices in Menu & Products.',
      },
      {
        heading: '3. Assign Staff Roles by Email',
        detail:
          'Ask your counter manager, chef, and riders to sign in once, then set their role (branch_manager, kitchen_staff, or rider) in Roles & Permissions.',
      },
      {
        heading: '4. Install Worker App on Rider Phones',
        detail:
          'Open the website on each rider phone and tap "Install App" so they receive live Farash Town & Chak Shahzad delivery pins.',
      },
      {
        heading: '5. Share Link on WhatsApp, Facebook & TikTok',
        detail:
          'Put your website link on your Facebook page, TikTok (@alibabasamosachat), and printed samosa boxes with promo code ALIBABA100.',
      },
    ],
    visualType: 'checklist',
  },
];

export const OwnerPresentationPortal: React.FC<OwnerPresentationPortalProps> = ({
  onOpenStorefront,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'deck' | 'handout'>('deck');

  const slide = SLIDES[currentIdx];

  useEffect(() => {
    if (viewMode !== 'deck') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setCurrentIdx((i) => Math.min(SLIDES.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  const renderVisualPanel = (type: SlideDef['visualType']) => {
    switch (type) {
      case 'cover':
        return (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-stone-200 bg-stone-900 aspect-[16/9]">
              <img
                src="/src/assets/images/alibaba_hero_spread_1795892316876.jpg"
                alt="Ali Baba Samosa Chat food spread"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white border border-stone-200 rounded-lg p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Flagship Location
                </p>
                <p className="font-display font-bold text-sm text-stone-950 mt-1">
                  Farash Town, Islamabad
                </p>
                <p className="text-xs text-stone-600 mt-0.5">Sultana Foundation Rd</p>
              </div>
              <div className="bg-white border border-stone-200 rounded-lg p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Heritage
                </p>
                <p className="font-display font-bold text-sm text-stone-950 mt-1">
                  Est. 2007 (15+ Years)
                </p>
                <p className="text-xs text-stone-600 mt-0.5">Code: ISB-MAIN</p>
              </div>
              <div className="bg-white border border-stone-200 rounded-lg p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Direct Hotline
                </p>
                <p className="font-mono font-bold text-sm text-[#E85D04] mt-1">0323-5967989</p>
                <p className="text-xs text-stone-600 mt-0.5">0302-5995845</p>
              </div>
            </div>
          </div>
        );

      case 'brand':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Real Store Heritage
                </p>
                <div className="aspect-[4/3] rounded-lg overflow-hidden bg-stone-100">
                  <img
                    src="/assets/aistudio/FB_IMG_1795891604190_af5a55e7.jpg"
                    alt="Ali Baba Samosa Chat Farash Town storefront"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs text-stone-600">
                  Authentic Farash Town storefront &amp; loyal local following since 2007.
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E85D04]">
                  New Unified Expansion Emblem
                </p>
                <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#FAF7F0] flex items-center justify-center">
                  <img
                    src="/src/assets/images/alibaba_brand_emblem_1795892315519.jpg"
                    alt="Ali Baba Samosa Chat modern crest emblem"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <p className="text-xs text-stone-600">
                  Clean scalable mark for boxes, rider jackets, signage &amp; mobile app icon.
                </p>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-3">
                Official Brand Palette (4 Disciplined Colors)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-md bg-[#E85D04] shrink-0 border border-black/10" />
                  <div>
                    <p className="font-semibold text-stone-900">Saffron</p>
                    <p className="font-mono text-[11px] text-stone-500">#E85D04</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-md bg-[#15803D] shrink-0 border border-black/10" />
                  <div>
                    <p className="font-semibold text-stone-900">Chutney Green</p>
                    <p className="font-mono text-[11px] text-stone-500">#15803D</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-md bg-[#141210] shrink-0 border border-black/10" />
                  <div>
                    <p className="font-semibold text-stone-900">Karahi Dark</p>
                    <p className="font-mono text-[11px] text-stone-500">#141210</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-md bg-[#FAF9F7] shrink-0 border border-stone-300" />
                  <div>
                    <p className="font-semibold text-stone-900">Warm Paper</p>
                    <p className="font-mono text-[11px] text-stone-500">#FAF9F7</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'ordering':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                <div className="aspect-[4/3] bg-stone-100">
                  <img
                    src="/src/assets/images/alibaba_samosa_box_1795892316918.jpg"
                    alt="Aloo & Chicken Samosas"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3">
                  <p className="font-display font-bold text-sm text-stone-950">Samosa Pack</p>
                  <p className="font-mono text-xs text-[#E85D04] font-semibold mt-0.5">
                    From {formatPKR(200)} · Free Chana
                  </p>
                </div>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                <div className="aspect-[4/3] bg-stone-100">
                  <img
                    src="/assets/aistudio/FB_IMG_1795891649289_e92f45ef.jpg"
                    alt="Creamy Dry-Fruit Chaat"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3">
                  <p className="font-display font-bold text-sm text-stone-950">Dry-Fruit Chaat</p>
                  <p className="font-mono text-xs text-[#E85D04] font-semibold mt-0.5">
                    From {formatPKR(180)} · Fresh Cream
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <MapPin className="w-4 h-4 text-[#E85D04]" />
                <span>Islamabad 12 km Delivery Zones Included</span>
              </div>
              <p className="text-sm text-stone-700">
                Farash Town · Tramri Chowk · Chak Shahzad · Khanna Pul · Lehtrar Road · Bani Gala
              </p>
              <p className="text-xs text-emerald-700 font-semibold">
                Free Home Delivery automatically applied on orders Rs. 1,500+
              </p>
            </div>
          </div>
        );

      case 'payments':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3">
              <div className="bg-white border border-emerald-200 rounded-xl p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Option 1 · EasyPaisa Mobile Wallet
                  </p>
                  <p className="font-display text-lg font-bold text-stone-950 mt-1">
                    Ali Baba Samosa Chat
                  </p>
                  <p className="font-mono text-sm font-bold text-stone-800 mt-0.5">0323-5967989</p>
                </div>
                <CreditCard className="w-6 h-6 text-emerald-700 shrink-0" />
              </div>

              <div className="bg-white border border-red-200 rounded-xl p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-red-700">
                    Option 2 · JazzCash Mobile Wallet
                  </p>
                  <p className="font-display text-lg font-bold text-stone-950 mt-1">
                    Ali Baba Samosa Chat
                  </p>
                  <p className="font-mono text-sm font-bold text-stone-800 mt-0.5">0302-5995845</p>
                </div>
                <CreditCard className="w-6 h-6 text-red-700 shrink-0" />
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#E85D04]">
                    Option 3 · Cash on Delivery (COD)
                  </p>
                  <p className="font-display text-lg font-bold text-stone-950 mt-1">
                    Pay Rider or Counter Pickup
                  </p>
                  <p className="text-xs text-stone-600 mt-0.5">
                    Tracked separately in daily cash drawer closing
                  </p>
                </div>
                <Sparkles className="w-6 h-6 text-[#E85D04] shrink-0" />
              </div>
            </div>
          </div>
        );

      case 'counter':
        return (
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Counter Manager Screen (Sample View)
                </p>
                <p className="font-display font-bold text-lg text-stone-950">
                  ISB-MAIN · Farash Town Desk
                </p>
              </div>
              <Store className="w-6 h-6 text-[#E85D04]" />
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-stone-900">Order #ISB-1048 · EasyPaisa TID 9823411205</p>
                  <p className="text-stone-600">Chak Shahzad · 12x Samosas + Sindhi Biryani</p>
                </div>
                <span className="font-mono font-bold text-stone-950">{formatPKR(1280)}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
                  <p className="text-stone-500">1. Verify Wallet SMS</p>
                  <p className="font-semibold text-emerald-700 mt-1">Tap Verify &amp; Mark Paid</p>
                </div>
                <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
                  <p className="text-stone-500">2. Auto-Pick Free Rider</p>
                  <p className="font-semibold text-stone-900 mt-1">Bilal Ahmed (0.4 km away)</p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-stone-900 text-white flex items-center justify-between">
                <span>Nightly Cash Closing Formula</span>
                <span className="font-mono text-amber-300">Expected vs. Counted Cash</span>
              </div>
            </div>
          </div>
        );

      case 'kitchen':
        return (
          <div className="bg-zinc-950 text-zinc-100 border border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-[#E85D04]" />
                <span className="font-display font-bold">Kitchen KDS · Live Ticket</span>
              </div>
              <span className="font-mono text-xs text-emerald-400">Firestore Sync Active</span>
            </div>

            <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-white">#ISB-1048 · DELIVERY</span>
                <span className="font-mono text-xs text-amber-400">6m 12s elapsed</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="line-through">1x 12-Piece Aloo &amp; Qeema Samosa Pack</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-100">
                  <span className="w-4 h-4 rounded border border-zinc-500 inline-block shrink-0" />
                  <span>2x Sindhi Chicken Biryani (With Free Raita)</span>
                </div>
              </div>
              <div className="pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
                Auto-deducted from store inventory: -0.2 kg Maida, -0.6 kg Basmati Rice
              </div>
            </div>
          </div>
        );

      case 'rider':
        return (
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#E85D04]" />
                <span className="font-display font-bold text-stone-950">
                  Rider Phone App (Installable PWA)
                </span>
              </div>
              <Truck className="w-5 h-5 text-stone-500" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-stone-500">App Store Cost</p>
                <p className="font-display text-lg font-bold text-emerald-700 mt-1">Rs. 0 Forever</p>
                <p className="text-stone-600 mt-0.5">Installs from Chrome/Safari</p>
              </div>
              <div className="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-stone-500">Rider Cash vs. Wage</p>
                <p className="font-display text-lg font-bold text-stone-950 mt-1">100% Separate</p>
                <p className="text-stone-600 mt-0.5">Never mixes COD &amp; salary</p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-orange-50/70 border border-orange-200 text-xs space-y-1">
              <p className="font-bold text-stone-950">Active Stop: Chak Shahzad, Park Road</p>
              <p className="text-stone-700">
                Tap "Navigate in Google Maps" · Collect COD {formatPKR(1280)} · Tap "Delivered"
              </p>
            </div>
          </div>
        );

      case 'hq':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              {[
                ['1. Live Sales', 'Today PKR & Orders'],
                ['2. Menu Prices', 'Update in 1 click'],
                ['3. Promo Codes', 'SAMOSA15 / Eid deals'],
                ['4. Raw Stock', 'Maida, Oil, Rice alerts'],
                ['5. Mandi Expenses', 'Daily potato/milk spend'],
                ['6. Weekly Payroll', 'Wages + incentives'],
              ].map(([t, d]) => (
                <div key={t} className="bg-white border border-stone-200 rounded-lg p-3.5">
                  <LayoutGrid className="w-4 h-4 text-[#E85D04] mb-1.5" />
                  <p className="font-bold text-stone-950">{t}</p>
                  <p className="text-stone-600 mt-0.5">{d}</p>
                </div>
              ))}
            </div>
            <div className="bg-stone-900 text-white rounded-xl p-4 flex items-center gap-3 text-xs">
              <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
              <p>
                Locked strictly to owner email <span className="font-mono">dazzlingmushk@gmail.com</span>. Customers and riders cannot touch business prices or reports.
              </p>
            </div>
          </div>
        );

      case 'expansion':
        return (
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Multi-Branch Expansion Architecture
            </p>
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-lg border-2 border-[#E85D04] bg-orange-50/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-[#E85D04] shrink-0" />
                  <div>
                    <p className="font-bold text-stone-950">Branch #1 (Live Now)</p>
                    <p className="text-stone-600">Farash Town, Sultana Foundation Rd · Code: ISB-MAIN</p>
                  </div>
                </div>
                <span className="font-mono font-bold text-emerald-700">ACTIVE</span>
              </div>

              <div className="p-3.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-stone-400 shrink-0" />
                  <div>
                    <p className="font-bold text-stone-800">Future Branch #2 (e.g., Sector G-11 or F-10)</p>
                    <p className="text-stone-500">Add via Super Admin HQ in 30 seconds · Code: ISB-F10</p>
                  </div>
                </div>
                <span className="font-mono text-stone-500">READY</span>
              </div>

              <div className="p-3.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-stone-400 shrink-0" />
                  <div>
                    <p className="font-bold text-stone-800">Future Branch #3 (e.g., Bahria / DHA Islamabad)</p>
                    <p className="text-stone-500">Separate KDS, Riders, Stock &amp; Cash Register · Code: ISB-DHA</p>
                  </div>
                </div>
                <span className="font-mono text-stone-500">READY</span>
              </div>
            </div>
          </div>
        );

      case 'checklist':
        return (
          <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
            <div className="aspect-[16/10] rounded-lg overflow-hidden bg-stone-100">
              <img
                src="/assets/aistudio/FB_IMG_1795891598703_ea368626.jpg"
                alt="Ali Baba founder at the counter"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="space-y-1">
              <p className="font-display font-bold text-base text-stone-950">
                Ali Baba Samosa Chat · Ready for Islamabad Orders
              </p>
              <p className="text-xs text-stone-600">
                Farash Town, Sultana Foundation Road · 0323-5967989 · 0302-5995845 · 0305-5534028
              </p>
            </div>
          </div>
        );
    }
  };

  const renderSlideCard = (s: SlideDef, index: number) => (
    <section
      key={s.number}
      className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start break-inside-avoid print:shadow-none print:mb-6"
    >
      <div className="lg:col-span-7 space-y-5">
        <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#E85D04]">
          <span className="font-mono text-stone-950">{s.number} / 10</span>
          <span>·</span>
          <span>{s.eyebrow}</span>
        </div>

        <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-stone-950 leading-[1.12]">
          {s.title}
        </h2>

        <p className="text-sm sm:text-base text-stone-600 leading-relaxed">{s.subtitle}</p>

        <div className="p-4 rounded-xl bg-[#FAF9F7] border border-stone-200">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
            In Simple Words
          </p>
          <p className="text-sm text-stone-800 leading-relaxed">{s.plainSummary}</p>
        </div>

        <div className="space-y-3 pt-1">
          {s.bullets.map((b) => (
            <div key={b.heading} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-stone-950">{b.heading}</p>
                <p className="text-xs sm:text-sm text-stone-600 mt-0.5">{b.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5">{renderVisualPanel(s.visualType)}</div>

      {viewMode === 'deck' && (
        <div className="lg:col-span-12 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-stone-300 bg-white text-stone-800 text-xs font-semibold disabled:opacity-40 hover:bg-stone-50"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Previous Slide</span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {SLIDES.map((item, i) => (
              <button
                key={item.number}
                type="button"
                onClick={() => setCurrentIdx(i)}
                className={`px-2.5 py-1 rounded text-xs font-mono font-semibold transition-colors ${
                  i === currentIdx
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {item.number}
              </button>
            ))}
          </div>

          {index < SLIDES.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(SLIDES.length - 1, i + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#E85D04] hover:bg-[#d15203] text-white text-xs font-semibold"
            >
              <span>Next Slide</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenStorefront}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              <span>Open Live Storefront</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </section>
  );

  return (
    <div className="bg-[#FAF9F7] min-h-[calc(100vh-4rem)] text-stone-900">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Presentation Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-stone-200 rounded-xl px-5 py-4 print:hidden">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E85D04]">
              Owner &amp; Partner Guide · No Technical Knowledge Needed
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-stone-950 mt-0.5">
              Ali Baba Samosa Chat — Website &amp; Business Presentation
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-stone-200 p-1 bg-stone-100 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('deck')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  viewMode === 'deck' ? 'bg-stone-900 text-white' : 'text-stone-600'
                }`}
              >
                Slide Deck ({currentIdx + 1}/10)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('handout')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  viewMode === 'handout' ? 'bg-stone-900 text-white' : 'text-stone-600'
                }`}
              >
                All 10 Slides
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-800"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onOpenStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-stone-900 hover:bg-[#E85D04] text-white text-xs font-semibold transition-colors"
            >
              <span>Back to Menu</span>
            </button>
          </div>
        </div>

        {viewMode === 'deck'
          ? renderSlideCard(slide, currentIdx)
          : SLIDES.map((s, idx) => renderSlideCard(s, idx))}
      </main>
    </div>
  );
};
