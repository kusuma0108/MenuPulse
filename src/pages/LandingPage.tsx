import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  QrCode,
  Sparkles,
  CheckCircle2,
  Smartphone,
  MessageCircle,
  CalendarClock,
  Star,
  Menu as MenuIcon,
  X,
  SlidersHorizontal,
  Utensils,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMenuPulse } from '../store/MenuPulseContext';
import { formatCurrency } from '../utils/formatters';
import { buildTableMenuUrl, generateQrDataUrl } from '../services/qrService';
import {
  DietaryBadge,
  LivePulseBadge,
  PulseLogo,
  PulseWaveform,
} from '../components/shared/PulseLogo';
import { SmartSpotlightSection } from '../components/landing/SmartSpotlightSection';
import { LandingAnalyticsPreview } from '../components/landing/LandingAnalyticsPreview';
import { SignInModal } from '../components/landing/SignInModal';

export function LandingPage() {
  const { state } = useMenuPulse();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [heroActiveDishId, setHeroActiveDishId] = useState('dish-chicken-burger');
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>('');
  const [demoSlot, setDemoSlot] = useState('7:30 PM');
  const [demoTartAvailable, setDemoTartAvailable] = useState(false);

  useEffect(() => {
    document.title = 'MenuPulse — Every Menu Has a Pulse. Make Yours Smarter.';
  }, []);

  useEffect(() => {
    let active = true;
    generateQrDataUrl(buildTableMenuUrl(4, state.networkOrigin)).then((url) => {
      if (active) setQrPreviewUrl(url);
    });
    return () => {
      active = false;
    };
  }, [state.networkOrigin]);

  const heroBurger = state.dishes.find((d) => d.id === 'dish-chicken-burger');
  const heroPizza = state.dishes.find((d) => d.id === 'dish-truffle-pizza');
  const demoToggleDish = state.dishes.find(
    (d) => d.id === 'dish-seasonal-tart'
  );

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#252824] overflow-x-hidden">
      {/* Navigation */}
      <header className="sticky top-0 z-40 bg-[#F8F6F0]/90 backdrop-blur-md border-b border-[#203D32]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <Link to="/" aria-label="MenuPulse Home">
            <PulseLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#5C635A]">
            <a
              href="#product"
              className="hover:text-[#203D32] transition-colors"
            >
              Product
            </a>
            <a
              href="#features"
              className="hover:text-[#203D32] transition-colors"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#203D32] transition-colors"
            >
              How It Works
            </a>
            <a
              href="#for-restaurants"
              className="hover:text-[#203D32] transition-colors"
            >
              For Restaurants
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSignInOpen(true)}
              className="rounded-full px-4 py-2 text-sm font-medium text-[#203D32] hover:bg-[#203D32]/8 transition-colors"
            >
              Sign In
            </button>
            <Link
              to="/menu?table=4"
              className="inline-flex items-center gap-2 rounded-full bg-[#203D32] text-[#F8F6F0] px-5 py-2.5 text-sm font-semibold hover:bg-[#2D5244] transition-colors"
            >
              Get Started
              <ArrowRight className="h-4 w-4 text-[#F2D98C]" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl border border-[#203D32]/15 text-[#203D32]"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <MenuIcon className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#203D32]/10 bg-[#FFFDF8] px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-medium text-[#252824]">
              <a
                href="#product"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2"
              >
                Product
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2"
              >
                How It Works
              </a>
              <a
                href="#for-restaurants"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2"
              >
                For Restaurants
              </a>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSignInOpen(true);
                }}
                className="w-full rounded-xl border border-[#203D32]/20 py-2.5 text-sm font-semibold text-[#203D32]"
              >
                Sign In
              </button>
              <Link
                to="/menu?table=4"
                className="w-full text-center rounded-xl bg-[#203D32] text-[#F8F6F0] py-2.5 text-sm font-semibold"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="pt-10 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2.5 rounded-full bg-[#E5ECE0] border border-[#B8C6A4]/70 px-3.5 py-1.5 text-xs font-semibold text-[#203D32] mb-6">
                <PulseWaveform className="h-3.5" color="#F47745" />
                <span>Intelligent Hospitality Platform</span>
              </div>

              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.65rem] font-semibold text-[#203D32] leading-[1.06] tracking-tight">
                Every Menu Has a Pulse. Make Yours Smarter.
              </h1>

              <p className="mt-5 text-base sm:text-lg text-[#5C635A] leading-relaxed max-w-xl">
                Transform the way customers discover, customise and order food.
                One intelligent platform for restaurant menus, ordering and
                business insights.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/menu?table=4"
                  className="inline-flex items-center gap-2.5 rounded-full bg-[#F47745] text-[#FFFDF8] px-7 py-3.5 text-sm sm:text-base font-semibold shadow-sm hover:bg-[#DC5D2B] transition-all"
                >
                  Explore MenuPulse
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-full border border-[#203D32]/20 bg-[#FFFDF8] text-[#203D32] px-6 py-3.5 text-sm sm:text-base font-medium hover:bg-[#F1EDE2] transition-colors"
                >
                  See How It Works
                </a>
              </div>

              <div className="mt-10 pt-7 border-t border-[#203D32]/10 grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <p className="font-mono text-xl sm:text-2xl font-semibold text-[#203D32]">
                    +24%
                  </p>
                  <p className="text-xs text-[#5C635A] mt-0.5">
                    Higher ticket via smart pairings
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xl sm:text-2xl font-semibold text-[#203D32]">
                    &lt; 30s
                  </p>
                  <p className="text-xs text-[#5C635A] mt-0.5">
                    Scan QR to order placed
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xl sm:text-2xl font-semibold text-[#203D32]">
                    Real-Time
                  </p>
                  <p className="text-xs text-[#5C635A] mt-0.5">
                    Dish availability sync
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Hero Right: Interactive Product Preview */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="lg:col-span-6"
            >
              <div className="relative rounded-[2rem] bg-[#FFFDF8] border border-[#203D32]/12 p-4 sm:p-6 shadow-[0_24px_60px_-20px_rgba(32,61,50,0.16)]">
                {/* Mockup Top Bar */}
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#203D32]/10">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl overflow-hidden border border-[#203D32]/10">
                      <img
                        src={state.restaurant.coverImage}
                        alt="The Green Table"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-editorial text-base font-semibold text-[#203D32]">
                          {state.restaurant.name}
                        </p>
                        <span className="rounded-full bg-[#FAF1D2] px-2 py-0.5 text-[10px] font-semibold text-[#203D32]">
                          Table 04
                        </span>
                      </div>
                      <p className="text-xs text-[#5C635A]">
                        QR Digital Menu Preview
                      </p>
                    </div>
                  </div>
                  <LivePulseBadge label="Live Kitchen" />
                </div>

                {/* Featured Dish Cards inside Hero Preview */}
                <div className="mt-4 grid sm:grid-cols-2 gap-3.5">
                  {[heroBurger, heroPizza].map(
                    (dish) =>
                      dish && (
                        <button
                          key={dish.id}
                          type="button"
                          onClick={() => setHeroActiveDishId(dish.id)}
                          className={`text-left rounded-2xl border p-3 transition-all ${
                            heroActiveDishId === dish.id
                              ? 'border-[#203D32] bg-[#F8F6F0] ring-1 ring-[#203D32]/20'
                              : 'border-[#203D32]/10 bg-[#FFFDF8] hover:border-[#203D32]/30'
                          }`}
                        >
                          <div className="relative aspect-[4/3] rounded-xl overflow-hidden mb-2.5">
                            <img
                              src={dish.image}
                              alt={dish.name}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm ${
                                dish.available
                                  ? 'bg-[#203D32]/90 text-[#F8F6F0]'
                                  : 'bg-[#252824]/85 text-[#F2D98C]'
                              }`}
                            >
                              {dish.available ? 'Available Now' : 'Sold Out'}
                            </span>
                          </div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <span className="mt-0.5 shrink-0">
                                <DietaryBadge dietary={dish.dietary} />
                              </span>
                              <span className="font-medium text-xs sm:text-sm text-[#203D32] leading-snug">
                                {dish.name}
                              </span>
                            </div>
                            <span className="font-mono text-xs font-semibold text-[#203D32] shrink-0">
                              {formatCurrency(
                                dish.price,
                                state.restaurant.currencySymbol
                              )}
                            </span>
                          </div>
                        </button>
                      )
                  )}
                </div>

                {/* Contextual Smart Recommendation Strip inside Hero */}
                <div className="mt-4 rounded-2xl bg-[#203D32] text-[#F8F6F0] p-4">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#F2D98C]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        Smart Pairings for{' '}
                        {heroActiveDishId === 'dish-chicken-burger'
                          ? 'Chicken Burger'
                          : 'Truffle Mushroom Pizza'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#B8C6A4]">
                      Save up to ₹140
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(heroActiveDishId === 'dish-chicken-burger'
                      ? [
                          {
                            name: 'French Fries',
                            tag: 'Ordered together',
                            price: '₹160',
                            img: '/images/french-fries.jpg',
                          },
                          {
                            name: 'Iced Lemon Tea',
                            tag: 'Perfect pairing',
                            price: '₹140',
                            img: '/images/iced-lemon-tea.jpg',
                          },
                          {
                            name: 'Brownie',
                            tag: 'Also enjoyed',
                            price: '₹210',
                            img: '/images/chocolate-brownie.jpg',
                          },
                        ]
                      : [
                          {
                            name: 'Paneer Skewers',
                            tag: 'Ordered together',
                            price: '₹290',
                            img: '/images/paneer-skewers.jpg',
                          },
                          {
                            name: 'Iced Lemon Tea',
                            tag: 'Perfect pairing',
                            price: '₹140',
                            img: '/images/iced-lemon-tea.jpg',
                          },
                          {
                            name: 'Brownie',
                            tag: 'Also enjoyed',
                            price: '₹210',
                            img: '/images/chocolate-brownie.jpg',
                          },
                        ]
                    ).map((rec) => (
                      <div
                        key={rec.name}
                        className="rounded-xl bg-[#F8F6F0]/10 p-2 border border-[#F8F6F0]/10"
                      >
                        <img
                          src={rec.img}
                          alt={rec.name}
                          className="h-12 w-full rounded-lg object-cover mb-1.5"
                        />
                        <p className="text-[11px] font-medium truncate">
                          {rec.name}
                        </p>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="text-[9px] text-[#B8C6A4] truncate">
                            {rec.tag}
                          </span>
                          <span className="font-mono text-[10px] text-[#F2D98C]">
                            {rec.price}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Feature Showcase Band 1: QR Digital Menus & Real-Time Availability */}
      <section
        id="product"
        className="py-16 sm:py-24 border-t border-[#203D32]/10 bg-[#FFFDF8]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Interactive QR & Availability Mockup */}
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="rounded-[2rem] bg-[#F8F6F0] border border-[#203D32]/12 p-5 sm:p-7">
                <div className="grid sm:grid-cols-5 gap-5 items-center">
                  <div className="sm:col-span-2 rounded-2xl bg-[#FFFDF8] border border-[#203D32]/10 p-4 text-center">
                    {qrPreviewUrl ? (
                      <img
                        src={qrPreviewUrl}
                        alt="Table 4 QR Code"
                        className="w-32 h-32 mx-auto rounded-lg"
                      />
                    ) : (
                      <div className="w-32 h-32 mx-auto bg-[#F1EDE2] rounded-lg animate-pulse" />
                    )}
                    <p className="text-xs font-semibold text-[#203D32] mt-2">
                      Table 04 · Scan Menu
                    </p>
                    <Link
                      to="/menu?table=4"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F47745] mt-1 hover:underline"
                    >
                      Open link <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>

                  <div className="sm:col-span-3 space-y-3">
                    <div className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/10 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5C635A]">
                          Try Live Stock Toggle
                        </span>
                        <PulseWaveform className="h-3" color="#203D32" />
                      </div>
                      {demoToggleDish && (
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#203D32] truncate">
                              {demoToggleDish.name}
                            </p>
                            <p className="text-xs text-[#5C635A]">
                              Demo Status:{' '}
                              <span
                                className={
                                  demoTartAvailable
                                    ? 'text-[#203D32] font-semibold'
                                    : 'text-[#DC5D2B] font-semibold'
                                }
                              >
                                {demoTartAvailable
                                  ? 'Available to Order'
                                  : 'Marked Unavailable'}
                              </span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDemoTartAvailable((v) => !v)}
                            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                              demoTartAvailable
                                ? 'bg-[#203D32]'
                                : 'bg-[#B8C6A4]/60'
                            }`}
                            aria-label="Toggle availability"
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-[#FFFDF8] transition-transform ${
                                demoTartAvailable
                                  ? 'translate-x-6'
                                  : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>
                      )}
                      <p className="text-[11px] text-[#5C635A] mt-2.5">
                        Flipping this switch immediately updates the live
                        customer menu.
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#E5ECE0]/60 border border-[#B8C6A4]/60 p-3.5 flex items-center gap-3">
                      <SlidersHorizontal className="h-4 w-4 text-[#203D32] shrink-0" />
                      <p className="text-xs text-[#203D32]">
                        Rich dish customisations: size, spice level, cheese &
                        ingredient removals with dynamic pricing.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Editorial Copy */}
            <div className="lg:col-span-6 order-1 lg:order-2">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F47745]">
                Digital Menus & Live Operations
              </span>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#203D32] mt-2 leading-tight">
                Menus That Stay in Sync With Your Kitchen.
              </h2>
              <p className="mt-4 text-[#5C635A] text-base leading-relaxed">
                Replace static PDFs with tactile, editorial QR menus built for
                smartphones. Out of sourdough or seasonal tarts? Toggle a dish
                off once and diners see live availability immediately.
              </p>
              <div className="mt-6 grid sm:grid-cols-2 gap-4">
                <div className="flex items-start gap-3">
                  <QrCode className="h-5 w-5 text-[#203D32] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#203D32]">
                      Table-Aware QR Codes
                    </h3>
                    <p className="text-xs text-[#5C635A] mt-1">
                      Auto-detects table numbers so servers never chase down
                      misplaced orders.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Utensils className="h-5 w-5 text-[#203D32] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#203D32]">
                      Seamless Online Ordering
                    </h3>
                    <p className="text-xs text-[#5C635A] mt-1">
                      Fast cart, customisations, special kitchen notes and live
                      order tracking.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase Band 2: UPI, WhatsApp, Reservations & Feedback */}
      <section id="features" className="py-16 sm:py-24 bg-[#F8F6F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#203D32]">
              Frictionless Checkout & Guest Care
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#203D32] mt-2 leading-tight">
              Every Payment, Conversation, and Table Covered.
            </h2>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left Large Editorial Feature: UPI + WhatsApp */}
            <div className="lg:col-span-7 rounded-[2rem] bg-[#FFFDF8] border border-[#203D32]/12 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="rounded-full bg-[#E5ECE0] text-[#203D32] px-3 py-1 text-xs font-semibold">
                    UPI QR Checkout
                  </span>
                  <span className="rounded-full bg-[#FAF1D2] text-[#203D32] px-3 py-1 text-xs font-semibold">
                    WhatsApp Ordering
                  </span>
                  <span className="rounded-full bg-[#F1EDE2] text-[#5C635A] px-3 py-1 text-xs font-medium">
                    Pay at Counter
                  </span>
                </div>
                <h3 className="font-editorial text-2xl font-semibold text-[#203D32]">
                  Meet Guests Where They Already Pay & Chat.
                </h3>
                <p className="mt-2.5 text-sm text-[#5C635A] leading-relaxed">
                  Offer instant UPI QR payment flows, pay-at-counter tickets, or
                  one-tap formatted WhatsApp orders that drop directly into your
                  kitchen channel.
                </p>
              </div>

              <div className="mt-6 grid sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#203D32]">
                    <span className="flex items-center gap-1.5">
                      <Smartphone className="h-4 w-4 text-[#F47745]" />
                      UPI Instant Flow
                    </span>
                    <span className="text-[10px] bg-[#FAF1D2] px-2 py-0.5 rounded-full">
                      Test Mode Ready
                    </span>
                  </div>
                  <p className="font-mono text-lg font-semibold text-[#203D32] mt-3">
                    ₹546.00
                  </p>
                  <p className="text-xs text-[#5C635A] mt-0.5">
                    thegreentable@okaxis · Table 04
                  </p>
                </div>

                <div className="rounded-2xl bg-[#203D32] text-[#F8F6F0] p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B8C6A4]">
                    <MessageCircle className="h-4 w-4 text-[#F2D98C]" />
                    WhatsApp Order Dispatch
                  </div>
                  <p className="text-xs font-mono text-[#F8F6F0]/90 mt-2.5 leading-relaxed">
                    1× The Classic Combo — ₹520
                    <br />
                    Table: 04 · Note: Extra garlic aioli
                  </p>
                </div>
              </div>
            </div>

            {/* Right Stacked Editorial Cards: Reservations & Feedback */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="rounded-[2rem] bg-[#E5ECE0]/60 border border-[#B8C6A4]/70 p-6">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#203D32]">
                    <CalendarClock className="h-4 w-4 text-[#F47745]" />
                    Table Reservations
                  </span>
                  <span className="text-xs text-[#203D32] font-mono">
                    4 Guests · Today
                  </span>
                </div>
                <h3 className="font-editorial text-xl font-semibold text-[#203D32] mt-2">
                  Reserve Tables in Two Taps.
                </h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  {['6:45 PM', '7:30 PM', '8:15 PM', '9:00 PM'].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setDemoSlot(slot)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                        demoSlot === slot
                          ? 'bg-[#203D32] text-[#F8F6F0]'
                          : 'bg-[#FFFDF8] text-[#203D32] border border-[#203D32]/15'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#5C635A] mt-3">
                  Selected slot: <strong className="text-[#203D32]">{demoSlot}</strong>{' '}
                  · Instant confirmation pass
                </p>
              </div>

              <div className="rounded-[2rem] bg-[#FFFDF8] border border-[#203D32]/12 p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5C635A]">
                    Customer Feedback Loop
                  </span>
                  <div className="flex items-center gap-0.5 text-[#F47745]">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                </div>
                <p className="mt-3 text-sm text-[#252824] italic leading-relaxed">
                  “
                  {state.reviews[0]?.comment ||
                    'Scanned the table QR and loved how it suggested the Iced Lemon Tea & Fries combo right under the Chicken Burger.'}
                  ”
                </p>
                <p className="mt-2.5 text-xs font-semibold text-[#203D32]">
                  — {state.reviews[0]?.customerName || 'Aarav Mehta'} · Verified Diner
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Unique Feature Spotlight */}
      <SmartSpotlightSection />

      {/* How It Works */}
      <section id="how-it-works" className="py-20 lg:py-28 bg-[#FFFDF8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F47745]">
              How It Works
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#203D32] mt-2">
              Three Steps From Table QR to Kitchen Ticket.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
            {[
              {
                step: '01',
                title: 'Scan',
                desc: "Customers scan the restaurant's table QR code with any phone camera—no app downloads or logins required.",
                accent: 'bg-[#E5ECE0] text-[#203D32]',
              },
              {
                step: '02',
                title: 'Explore',
                desc: 'They browse live dishes with photography, customise sizes and spice levels, and discover smart pairings.',
                accent: 'bg-[#FAF1D2] text-[#203D32]',
              },
              {
                step: '03',
                title: 'Order',
                desc: 'They check out via UPI, WhatsApp or counter pay, track kitchen progress live, and enjoy their meal.',
                accent: 'bg-[#F47745]/15 text-[#DC5D2B]',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-3xl bg-[#F8F6F0] border border-[#203D32]/12 p-7 flex flex-col justify-between"
              >
                <div>
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl font-mono text-sm font-bold ${item.accent}`}
                  >
                    {item.step}
                  </span>
                  <h3 className="font-editorial text-2xl font-semibold text-[#203D32] mt-5">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-[#5C635A] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-[#203D32]/10 flex items-center gap-2 text-xs font-medium text-[#203D32]">
                  <CheckCircle2 className="h-4 w-4 text-[#203D32]" />
                  <span>Instant browser experience</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Analytics Preview */}
      <LandingAnalyticsPreview />

      {/* Final CTA */}
      <section className="py-20 lg:py-24 bg-[#203D32] text-[#F8F6F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#F8F6F0]/10 px-3.5 py-1.5 text-xs font-medium text-[#F2D98C] mb-5">
            <PulseWaveform className="h-3.5" color="#F47745" />
            <span>Ready in Minutes</span>
          </div>
          <h2 className="font-editorial text-3xl sm:text-5xl font-semibold leading-tight">
            Give Your Restaurant a Smarter Menu.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#B8C6A4] max-w-xl mx-auto">
            Launch The Green Table demo as a diner or step straight into the
            owner dashboard to customise combos, dishes, and QR codes.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/menu?table=4"
              className="inline-flex items-center gap-2.5 rounded-full bg-[#F47745] text-[#FFFDF8] px-7 py-3.5 text-base font-semibold hover:bg-[#DC5D2B] transition-colors"
            >
              Get Started with MenuPulse
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-full border border-[#F8F6F0]/25 px-6 py-3.5 text-base font-medium text-[#F8F6F0] hover:bg-[#F8F6F0]/10 transition-colors"
            >
              Explore Owner Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#182E26] text-[#B8C6A4] py-12 border-t border-[#F8F6F0]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="sm:col-span-2 lg:col-span-1">
              <PulseLogo dark />
              <p className="mt-3 text-xs leading-relaxed text-[#B8C6A4]/85">
                Modern editorial hospitality & smart restaurant ordering
                platform for cafes, bakeries, restaurants & cloud kitchens.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-[#F8F6F0] mb-3">
                Product
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link to="/menu?table=4" className="hover:text-[#F8F6F0]">
                    Customer QR Menu
                  </Link>
                </li>
                <li>
                  <Link to="/dashboard" className="hover:text-[#F8F6F0]">
                    Owner Dashboard
                  </Link>
                </li>
                <li>
                  <a href="#spotlight" className="hover:text-[#F8F6F0]">
                    Smart Recommendations
                  </a>
                </li>
                <li>
                  <a href="#for-restaurants" className="hover:text-[#F8F6F0]">
                    Restaurant Analytics
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-[#F8F6F0] mb-3">
                Contact
              </h4>
              <ul className="space-y-2 text-xs">
                <li>hello@menupulse.app</li>
                <li>+91 80 4123 9876</li>
                <li>14 Lavelle Road, Bengaluru</li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-[0.15em] text-[#F8F6F0] mb-3">
                Connect
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <a href="#product" className="hover:text-[#F8F6F0]">
                    Instagram · @menupulse
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-[#F8F6F0]">
                    LinkedIn · MenuPulse Tech
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#F8F6F0]">
                    X / Twitter · @menupulsehq
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-10 pt-6 border-t border-[#F8F6F0]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#B8C6A4]/75">
            <p>© {new Date().getFullYear()} MenuPulse. Crafted for Modern Hospitality.</p>
            <p>Sample restaurant showcase: The Green Table</p>
          </div>
        </div>
      </footer>

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}
