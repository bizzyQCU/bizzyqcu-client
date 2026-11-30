import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Coffee,
  CreditCard,
  Laptop,
  LifeBuoy,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Shirt,
  Store,
  UserCheck,
  Users,
} from 'lucide-react';
import { FadeUpLines } from '../components';
import PrivacyPolicyModal from '../components/PrivacyPolicyModal.jsx';
import { useAuth } from '../../../hooks/useAuth';
import useLiveSync from '../../../hooks/useLiveSync.js';
import { getProducts } from '../../marketplace/api.js';
import { resolveMediaUrl } from '../../../lib/mediaUrl.js';
import { makeProductSvg } from '../../../lib/productPlaceholder.js';

const BeeParticleMorph = lazy(() => import('../components/BeeParticleMorph.jsx'));

const TRUST_PILLS = [
  { icon: ShieldCheck, label: 'Verified QCU Community' },
  { icon: MapPin, label: 'Campus Pickup & Room Delivery' },
  { icon: CreditCard, label: 'Cash & GCash via PayMongo' },
  { icon: Store, label: 'Student-Run Shops & Orgs' },
];

const CATEGORIES = [
  {
    name: 'Food & Beverages',
    desc: 'Fresh coffee, snacks, and student-made lunch treats near campus halls.',
    icon: Coffee,
    color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
  },
  {
    name: 'Apparel & Uniforms',
    desc: 'Department lanyards, college hoodies, org shirts, and spirit merch.',
    icon: Shirt,
    color: 'bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30',
  },
  {
    name: 'Academic & Stationery',
    desc: 'Reviewer notebooks, thesis binding, print packs, and lab essentials.',
    icon: Package,
    color: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30',
  },
  {
    name: 'Tech & Accessories',
    desc: 'Laptop stands, dev sticker packs, cables, and study desk gear.',
    icon: Laptop,
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
  },
];

const BUYER_STEPS = [
  {
    step: '01',
    title: 'Verify Your QCU ID Once',
    body: 'Sign up with your QCU student/faculty ID photo and live selfie so every buyer and seller is a real QCUian.',
  },
  {
    step: '02',
    title: 'Browse Campus Stores & Cart',
    body: 'Explore verified student orgs and campus entrepreneurs, compare listings, and add items from one or multiple booths.',
  },
  {
    step: '03',
    title: 'Pay & Receive on Campus',
    body: 'Pay via Cash or GCash (PayMongo), then pick up at a campus booth or request Room-to-Room delivery between classes.',
  },
];

const SELLER_STEPS = [
  {
    step: '01',
    title: 'Pick Your Campus Seller Tier',
    body: 'Register as a Student Enterprise, Recognized Student Organization, or Independent Seller with your endorsement document.',
  },
  {
    step: '02',
    title: 'Set Up Storefront & Inventory',
    body: 'List products with photos, stock quantities, and your QCU campus pickup spot—manage everything in your Seller Portal.',
  },
  {
    step: '03',
    title: 'Fulfill Orders & Track Analytics',
    body: 'Accept orders, message buyers directly per order, export CSV reports, and monitor weekly sales and inventory trends.',
  },
];

const SELLER_TIERS = [
  {
    title: 'Student Enterprise',
    desc: 'For BS Entrepreneurship groups and official student startup teams operating booths on campus.',
    to: '/seller-signup/enterprise',
    icon: Building2,
  },
  {
    title: 'Recognized Organization',
    desc: 'For accredited QCU student councils, clubs, and academic societies selling org merch & event kits.',
    to: '/seller-signup/organization',
    icon: Users,
  },
  {
    title: 'Independent Seller',
    desc: 'For verified QCU student creators, bakers, artists, and freelancers offering handmade goods or services.',
    to: '/seller-signup/individual',
    icon: UserCheck,
  },
];

const FAQS = [
  {
    q: 'Who can buy and sell on BizzyQCU?',
    a: 'BizzyQCU is built exclusively for Quezon City University students, faculty, and recognized campus organizations. Every account goes through QCU ID and live selfie verification to keep campus transactions safe.',
  },
  {
    q: 'Can I browse products before creating an account?',
    a: 'Yes! Click "Start Shopping" or any category card to explore verified campus storefronts and listings right away. You only sign in when you are ready to check out and track orders.',
  },
  {
    q: 'What payment methods are accepted at checkout?',
    a: 'Buyers can pay with Cash on Pickup / Room-to-Room Delivery or pay online via GCash through the PayMongo payment gateway.',
  },
  {
    q: 'How do Campus Pickup and Room-to-Room Delivery work?',
    a: 'During checkout you can choose to pick up your order at the seller’s designated QCU campus booth/lobby or specify your campus building and room number for Room-to-Room handoff.',
  },
  {
    q: 'How long does account or seller verification take?',
    a: 'Campus administrators review QCU IDs, live selfies, and seller endorsement letters through the Verification Queue—typically within 1 school day. You can check your status anytime in Account & Security.',
  },
  {
    q: 'What if there is an issue or delay with my order?',
    a: 'Message the seller directly from your order details page, or file an official dispute ticket through our Support Desk (/contact-admin) so campus admins can investigate and assist.',
  },
  {
    q: 'How is my QCU ID and personal data protected?',
    a: 'All verification uploads and account records follow the Philippine Data Privacy Act of 2012 (Republic Act No. 10173). Payment credentials stay strictly with PayMongo. See our Privacy Policy for full details.',
  },
];

export default function LandingPage() {
  const { isAdmin } = useAuth();
  const [flowTab, setFlowTab] = useState('buyers');
  const [openFaq, setOpenFaq] = useState(0);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [featuredPicks, setFeaturedPicks] = useState([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);

  const loadFeatured = useCallback(async ({ background = false } = {}) => {
    if (!background) setLoadingFeatured(true);
    try {
      const res = await getProducts({ limit: 4, sort: 'newest' });
      const items = Array.isArray(res?.items) ? res.items.slice(0, 4) : [];
      setFeaturedPicks(items);
    } catch {
      if (!background) setFeaturedPicks([]);
    } finally {
      if (!background) setLoadingFeatured(false);
    }
  }, []);

  useEffect(() => {
    loadFeatured();
  }, [loadFeatured]);

  useLiveSync(() => loadFeatured({ background: true }), {
    topics: ['products', 'orders'],
    intervalMs: 15000,
  });

  const steps = flowTab === 'buyers' ? BUYER_STEPS : SELLER_STEPS;

  return (
    <main id="main-content" className="flex-1 w-full">
      {/* HERO SECTION */}
      <section className="relative min-h-[calc(100dvh-4.5rem)] flex items-center px-4 sm:px-6 lg:px-10 py-10 sm:py-14 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/3 -translate-x-1/2 -translate-y-1/2 w-[340px] sm:w-[620px] h-[280px] sm:h-[360px] rounded-full bg-[#8ACFF8]/25 dark:bg-amber-500/[0.08] blur-[110px]"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Texts, CTAs, and Trust Pills */}
          <div className="lg:col-span-7 flex flex-col items-start text-left justify-center">
            <h1 className="py-5 px-5 -mx-5 xl:px-8 xl:-mx-8 text-4xl sm:text-5xl xl:text-6xl font-black tracking-tight uppercase leading-[1.06] text-balance shine-text">
              BUY FROM A QCian.
              <span className="block mt-1 sm:mt-2">SELL AS A QCian.</span>
            </h1>

            <FadeUpLines
              text="Find snacks, merch, printing, and handmade goods from verified QCU student sellers—delivered around campus or ready for pickup between classes."
              className="mt-1 text-base sm:text-lg text-slate-700 dark:text-slate-200/95 leading-relaxed max-w-xl text-pretty"
            />

            {/* Clear Buyer + Seller Dual CTAs */}
            <div className="mt-8 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-start gap-3.5 w-full sm:w-auto">
              <Link
                to="/marketplace"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 active:scale-[0.98] text-white dark:text-slate-950 font-black text-base px-8 py-3.5 rounded-full shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
              >
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                <span>Start Shopping</span>
              </Link>

              {!isAdmin && (
                <>
                  <Link
                    to="/signup"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-sky-50 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] active:scale-[0.98] text-[#0369A1] dark:text-white font-bold text-base px-7 py-3.5 rounded-full border-[1.5px] border-[#8ACFF8] hover:border-[#0369A1] dark:border-white/15 dark:hover:border-amber-400/50 shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
                  >
                    <span>Create Buyer Account</span>
                  </Link>

                  <Link
                    to="/seller-signup"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-400/10 dark:hover:bg-amber-400/20 text-amber-900 dark:text-amber-300 font-bold text-base px-7 py-3.5 rounded-full border border-amber-300 dark:border-amber-400/35 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Store className="w-4 h-4" aria-hidden="true" />
                    <span>Become a Seller</span>
                  </Link>
                </>
              )}
            </div>

            {/* Balanced Buyer + Seller Trust Highlights */}
            <div className="mt-8 flex flex-wrap items-center justify-start gap-2.5 sm:gap-3">
              {TRUST_PILLS.map((pill) => {
                const IconComp = pill.icon;
                return (
                  <div
                    key={pill.label}
                    className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-white/95 dark:bg-slate-900/75 backdrop-blur-md border border-slate-200 dark:border-white/15 shadow-sm"
                  >
                    <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#8ACFF8]/25 border border-[#8ACFF8] text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/30 dark:text-amber-400">
                      <IconComp className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white/95 whitespace-nowrap">
                      {pill.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Interactive Bee <-> #1 Particle Morph */}
          <div className="lg:col-span-5 relative flex items-center justify-center w-full">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 rounded-full bg-gradient-to-tr from-[#0369A1]/20 via-[#0284C7]/20 to-[#8ACFF8]/25 dark:from-amber-600/20 dark:via-amber-400/15 dark:to-amber-200/10 blur-3xl"
            />
            <div className="relative w-full max-w-[460px] lg:max-w-none h-[340px] sm:h-[420px] lg:h-[480px]">
              <Suspense fallback={null}>
                <BeeParticleMorph />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION: PRODUCTS & CATEGORIES (#products) */}
      <section id="products" className="scroll-mt-24 px-4 sm:px-6 lg:px-10 py-14 sm:py-16 border-t border-slate-200/70 dark:border-white/10 bg-white/50 dark:bg-slate-950/35">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white text-balance">
                Shop by Campus Category
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 max-w-xl text-pretty">
                Jump straight into verified listings across Quezon City University student booths and org shops.
              </p>
            </div>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0369A1] dark:text-amber-300 hover:underline self-start md:self-auto"
            >
              <span>View full marketplace</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {CATEGORIES.map((cat) => {
              const IconComp = cat.icon;
              return (
                <Link
                  key={cat.name}
                  to={`/marketplace?category=${encodeURIComponent(cat.name)}`}
                  className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 shadow-sm hover:shadow-md hover:border-[#8ACFF8] dark:hover:border-amber-400/40 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-2.5">
                      <span className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${cat.color}`}>
                        <IconComp className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white group-hover:text-[#0369A1] dark:group-hover:text-amber-300 transition-colors">
                        {cat.name}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed text-pretty">
                      {cat.desc}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#0369A1] dark:text-amber-400">
                    Browse listings <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Popular Campus Picks Preview */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Popular Around Campus
              </h3>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Live campus catalog
              </span>
            </div>
            {loadingFeatured ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 animate-pulse"
                  />
                ))}
              </div>
            ) : featuredPicks.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-8 text-center">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 text-pretty">
                  Verified campus listings will appear here as stores publish approved products.
                </p>
                <Link
                  to="/marketplace"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0369A1] dark:text-amber-300 hover:underline"
                >
                  <span>Browse Marketplace</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {featuredPicks.map((item) => {
                  const storeId = item.storeId || item.store?.id;
                  const target = storeId
                    ? `/stores/${storeId}`
                    : `/marketplace?search=${encodeURIComponent(item.name)}`;
                  const imgSrc =
                    (item.imageUrls?.[0] && resolveMediaUrl(item.imageUrls[0])) ||
                    makeProductSvg(item.name);
                  return (
                    <Link
                      key={item.id}
                      to={target}
                      className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/85 overflow-hidden shadow-sm hover:shadow-md hover:border-[#8ACFF8] dark:hover:border-amber-400/40 transition-all"
                    >
                      <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={imgSrc}
                          alt={item.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-4 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#0369A1] dark:text-amber-400 truncate">
                          {item.store?.name || 'Verified QCU Store'}
                        </p>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </h4>
                        <div className="pt-1 flex items-center justify-between gap-2">
                          <span className="text-base font-black text-slate-900 dark:text-amber-300">
                            ₱{Number(item.price || 0).toFixed(2)}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 truncate">
                            {item.store?.pickupLocation || 'QCU Campus'}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION: HOW IT WORKS (#how-it-works) */}
      <section id="how-it-works" className="scroll-mt-24 px-4 sm:px-6 lg:px-10 py-14 sm:py-16">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white text-balance">
              How BizzyQCU Works
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 text-pretty">
              Switch between buyer and seller guides to see how campus verification, checkout, and fulfillment run smoothly.
            </p>

            <div
              role="tablist"
              aria-label="Workflow role selector"
              className="mt-6 inline-flex p-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={flowTab === 'buyers'}
                onClick={() => setFlowTab('buyers')}
                className={`px-5 py-2 rounded-full text-xs sm:text-sm font-extrabold transition-colors ${flowTab === 'buyers'
                  ? 'bg-[#0369A1] dark:bg-amber-400 text-white dark:text-slate-950'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                For Buyers
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={flowTab === 'sellers'}
                onClick={() => setFlowTab('sellers')}
                className={`px-5 py-2 rounded-full text-xs sm:text-sm font-extrabold transition-colors ${flowTab === 'sellers'
                  ? 'bg-[#0369A1] dark:bg-amber-400 text-white dark:text-slate-950'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                For Sellers
              </button>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {steps.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/80 p-6 shadow-sm space-y-3"
              >
                <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-black bg-sky-50 dark:bg-amber-400/15 text-[#0369A1] dark:text-amber-300 border border-sky-200 dark:border-amber-400/30">
                  Step {s.step}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{s.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION: ENTERPRISES & SELLERS (#enterprises) */}
      <section id="enterprises" className="scroll-mt-24 px-4 sm:px-6 lg:px-10 py-14 sm:py-16 border-t border-slate-200/70 dark:border-white/10 bg-white/50 dark:bg-slate-950/35">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white text-balance">
              Three Seller Tiers Across Campus
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 text-pretty">
              Whether you run a recognized student organization, a class enterprise, or an independent side hustle, apply directly under your tier.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SELLER_TIERS.map((tier) => {
              const IconComp = tier.icon;
              return (
                <div
                  key={tier.title}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/85 p-6 shadow-sm flex flex-col justify-between space-y-5"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-2.5">
                      <span className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-amber-400/15 border border-sky-200 dark:border-amber-400/30 text-[#0369A1] dark:text-amber-400 flex items-center justify-center shrink-0">
                        <IconComp className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{tier.title}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">{tier.desc}</p>
                  </div>
                  {!isAdmin && (
                    <Link
                      to={tier.to}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-amber-400 hover:bg-[#0369A1] dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs sm:text-sm font-extrabold transition-colors"
                    >
                      <span>Register as {tier.title}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION: ABOUT & TRUST (#about) */}
      <section id="about" className="scroll-mt-24 px-4 sm:px-6 lg:px-10 py-14 sm:py-16">
        <div className="max-w-6xl mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/85 p-6 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white text-balance">
              Safe Campus Commerce Backed by Verification &amp; Support
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-[65ch] text-pretty">
              Unlike open social feeds filled with unverified accounts, BizzyQCU verifies every student buyer and seller with QCU ID and live selfie checks, pairs PayMongo e-wallet checkout with campus cash handoff, and provides an active Admin Dispute &amp; Support Desk.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPrivacyModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1] dark:focus-visible:ring-amber-400"
              >
                Read Privacy Policy (RA 10173)
              </button>
              <Link
                to="/contact-admin"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-400/35 bg-amber-50 dark:bg-amber-400/10 text-xs font-bold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-400/20 transition-colors"
              >
                <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Support &amp; Dispute Desk</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 lg:border-l lg:border-slate-200/80 dark:lg:border-slate-800 lg:pl-8">
            {[
              { title: 'ID & Live Selfie Review', desc: 'Admins inspect IDs and selfies before marketplace access.' },
              { title: 'PayMongo Gateway', desc: 'Secure GCash checkout sessions with automated status tracking.' },
              { title: 'Order Chat Included', desc: 'Message sellers directly inside your order for smooth meetups.' },
              { title: 'Dispute Protection', desc: 'File order complaints anytime for administrator mediation.' },
            ].map((item) => (
              <div
                key={item.title}
                className="pt-3 sm:pt-0 border-t border-slate-200/70 dark:border-slate-800 sm:border-t-0 space-y-1"
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>{item.title}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION: EXPANDABLE FAQ (#faq) */}
      <section id="faq" className="scroll-mt-24 px-4 sm:px-6 lg:px-10 py-14 sm:py-16 border-t border-slate-200/70 dark:border-white/10 bg-white/50 dark:bg-slate-950/35">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white text-balance">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              const panelId = `faq-panel-${idx}`;
              const btnId = `faq-btn-${idx}`;
              return (
                <div
                  key={item.q}
                  className={`rounded-2xl border bg-white dark:bg-slate-900/90 overflow-hidden transition-all duration-300 ease-out ${
                    isOpen
                      ? 'border-[#8ACFF8] dark:border-amber-400/40 shadow-md'
                      : 'border-slate-200 dark:border-slate-800 shadow-sm hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0369A1] dark:focus-visible:ring-amber-400"
                  >
                    <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 dark:text-amber-400 shrink-0 transition-transform duration-300 ease-out ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    aria-hidden={!isOpen}
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="px-5 pb-4 pt-0 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80">
                        <p className="pt-3 max-w-[54ch] text-pretty">{item.a}</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* BOTTOM DUAL CTA BANNER */}
      <section className="px-4 sm:px-6 lg:px-10 py-14">
        <div className="max-w-5xl mx-auto rounded-3xl bg-[#0F2756] dark:bg-slate-900 border border-sky-400/30 dark:border-amber-400/30 p-8 sm:p-10 text-center text-white shadow-xl">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            Ready to Explore QCU&apos;s Campus Marketplace?
          </h2>
          <p className="mt-2 text-sm sm:text-base text-sky-100 dark:text-slate-300 max-w-xl mx-auto">
            Start browsing student-made items today or launch your verified student shop in minutes.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/marketplace"
              className="w-full sm:w-auto px-7 py-3 rounded-full bg-white text-[#0369A1] hover:bg-sky-50 font-black text-sm shadow-sm transition-colors"
            >
              Shop Marketplace
            </Link>
            {!isAdmin && (
              <Link
                to="/seller-signup"
                className="w-full sm:w-auto px-7 py-3 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-sm transition-colors"
              >
                Apply as a Seller
              </Link>
            )}
          </div>
        </div>
      </section>
      <PrivacyPolicyModal
        open={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
      />
    </main>
  );
}
