import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Clock,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Layers,
  CalendarClock,
  MessageSquareHeart,
  Receipt,
  Utensils,
  QrCode,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useMenuPulse } from '../store/MenuPulseContext';
import { Dish } from '../types/menuPulse';
import { formatCurrency } from '../utils/formatters';
import {
  DietaryBadge,
  LivePulseBadge,
} from '../components/shared/PulseLogo';
import { DishCustomisationModal } from '../components/customer/DishCustomisationModal';
import { CartCheckoutDrawer } from '../components/customer/CartCheckoutDrawer';
import {
  CustomerFeedbackView,
  CustomerOrdersView,
  CustomerReservationsView,
} from '../components/customer/CustomerSecondaryViews';

type CustomerTab = 'menu' | 'reservations' | 'orders' | 'feedback';

export function CustomerMenuPage() {
  const {
    state,
    cartTotals,
    activeTable,
    setActiveTable,
    addDishToCart,
    addComboToCart,
  } = useMenuPulse();

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<CustomerTab>('menu');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [customisingDish, setCustomisingDish] = useState<Dish | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [highlightOrderId, setHighlightOrderId] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${state.restaurant.name} — Digital Menu & Ordering | MenuPulse`;
  }, [state.restaurant.name]);

  useEffect(() => {
    const tableParam = searchParams.get('table');
    if (tableParam) {
      setActiveTable(tableParam);
    }
  }, [searchParams, setActiveTable]);

  const visibleCategories = useMemo(
    () =>
      [...state.categories]
        .filter((c) => c.visible)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [state.categories]
  );

  const visibleCategoryIds = useMemo(
    () => new Set(visibleCategories.map((c) => c.id)),
    [visibleCategories]
  );

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.dishes.filter((dish) => {
      if (!visibleCategoryIds.has(dish.categoryId)) return false;
      if (selectedCategory !== 'all' && dish.categoryId !== selectedCategory)
        return false;
      if (vegOnly && dish.dietary !== 'veg') return false;
      if (
        q &&
        !dish.name.toLowerCase().includes(q) &&
        !dish.description.toLowerCase().includes(q) &&
        !dish.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [
    state.dishes,
    visibleCategoryIds,
    selectedCategory,
    vegOnly,
    searchQuery,
  ]);

  const activeCombos = useMemo(
    () =>
      state.combos.filter((combo) => {
        if (!combo.active) return false;
        return combo.dishIds.every((id) =>
          state.dishes.some((d) => d.id === id && d.available)
        );
      }),
    [state.combos, state.dishes]
  );

  const currency = state.restaurant.currencySymbol;

  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#252824] pb-28 md:pb-16">
      {/* Compact Top Navigation Bar (Client-only, no owner controls visible) */}
      <header className="sticky top-0 z-40 bg-[#F8F6F0]/92 backdrop-blur-md border-b border-[#203D32]/10">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#203D32] text-[#F2D98C] font-editorial text-sm font-bold shrink-0">
              GT
            </span>
            <span className="font-editorial text-base font-semibold text-[#203D32] truncate">
              {state.restaurant.name}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#203D32] text-[#F2D98C] px-3 py-1 text-xs font-semibold shrink-0">
              <QrCode className="h-3.5 w-3.5" />
              {activeTable === 'Takeaway'
                ? 'Takeaway'
                : `Table ${String(activeTable).padStart(2, '0')}`}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {state.orders.some(
              (o) => o.tableNumber === activeTable && o.status !== 'cancelled'
            ) && (
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#203D32]/15 bg-[#FFFDF8] px-3 py-1.5 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
              >
                <Receipt className="h-3.5 w-3.5 text-[#F47745]" />
                <span>My Bill</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="hidden md:inline-flex items-center gap-2 rounded-full bg-[#F47745] text-[#FFFDF8] px-4 py-1.5 text-xs font-semibold hover:bg-[#DC5D2B] transition-colors"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>
                Cart ({cartTotals.itemCount}) ·{' '}
                {formatCurrency(cartTotals.totalAmount, currency)}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Restaurant Cover & Identity */}
      <section className="max-w-6xl mx-auto px-4 pt-4">
        <div className="relative rounded-[2rem] overflow-hidden border border-[#203D32]/12 bg-[#203D32] text-[#F8F6F0]">
          <div className="h-44 sm:h-60 w-full relative">
            <img
              src={state.restaurant.coverImage}
              alt={state.restaurant.name}
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#203D32] via-[#203D32]/45 to-transparent" />
          </div>

          <div className="relative px-5 pb-6 -mt-14 sm:-mt-16 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-[#FFFDF8] text-[#203D32] border-2 border-[#F8F6F0] flex items-center justify-center shadow-lg shrink-0 font-editorial text-2xl font-bold">
                GT
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#FFFDF8]">
                    {state.restaurant.name}
                  </h1>
                  <LivePulseBadge label="Kitchen Open" />
                </div>
                <p className="text-xs sm:text-sm text-[#B8C6A4] mt-1">
                  {state.restaurant.tagline}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#F8F6F0]/90">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#F2D98C]" />
                {state.restaurant.openingHours}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#F2D98C]" />
                {state.restaurant.location}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'menu' as CustomerTab, label: 'Digital Menu', icon: Utensils },
            {
              id: 'reservations' as CustomerTab,
              label: 'Book Table',
              icon: CalendarClock,
            },
            {
              id: 'orders' as CustomerTab,
              label: `Orders & Bill (${state.orders.filter((o) => !['completed', 'cancelled', 'rejected'].includes(o.status)).length})`,
              icon: Receipt,
            },
            {
              id: 'feedback' as CustomerTab,
              label: 'Feedback',
              icon: MessageSquareHeart,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#203D32] text-[#F8F6F0]'
                    : 'bg-[#FFFDF8] text-[#5C635A] border border-[#203D32]/12 hover:text-[#203D32]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 mt-6">
        {activeTab === 'menu' && (
          <div className="space-y-7">
            {/* Search & Veg Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#5C635A] absolute left-4 top-3.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search dishes, truffle pizza, chicken burger..."
                  className="w-full rounded-2xl border border-[#203D32]/12 bg-[#FFFDF8] pl-11 pr-4 py-3 text-sm text-[#252824] placeholder:text-[#5C635A]/70 focus:outline-none focus:border-[#203D32]"
                />
              </div>

              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-semibold transition-colors ${
                  vegOnly
                    ? 'bg-[#E5ECE0] border-[#203D32] text-[#203D32]'
                    : 'bg-[#FFFDF8] border-[#203D32]/12 text-[#5C635A]'
                }`}
              >
                <DietaryBadge dietary="veg" />
                <span>Pure Veg Filter</span>
              </button>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#F47745] text-[#FFFDF8]'
                    : 'bg-[#FFFDF8] border border-[#203D32]/12 text-[#5C635A] hover:text-[#203D32]'
                }`}
              >
                All Dishes
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-[#F47745] text-[#FFFDF8]'
                      : 'bg-[#FFFDF8] border border-[#203D32]/12 text-[#5C635A] hover:text-[#203D32]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Smart Combination Packages Strip */}
            {selectedCategory === 'all' && !searchQuery && activeCombos.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#F47745]" />
                    <h2 className="font-editorial text-xl font-semibold text-[#203D32]">
                      Smart Meal Combinations
                    </h2>
                  </div>
                  <span className="text-xs text-[#5C635A]">
                    Curated pairings with bundle savings
                  </span>
                </div>
                <div className="grid md:grid-cols-3 gap-4">
                  {activeCombos.map((combo) => {
                    const comboDishes = combo.dishIds
                      .map((id) => state.dishes.find((d) => d.id === id))
                      .filter((d): d is Dish => Boolean(d));
                    const individualSum = comboDishes.reduce(
                      (s, d) => s + d.price,
                      0
                    );
                    const savings = individualSum - combo.comboPrice;
                    return (
                      <div
                        key={combo.id}
                        className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-4 flex flex-col justify-between shadow-sm"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF1D2] px-2.5 py-0.5 text-[11px] font-semibold text-[#203D32]">
                              <Layers className="h-3 w-3 text-[#F47745]" />
                              {combo.badgeText || `Save ${formatCurrency(savings, currency)}`}
                            </span>
                          </div>
                          <div className="flex -space-x-2 mb-3">
                            {comboDishes.map((d) => (
                              <img
                                key={d.id}
                                src={d.image}
                                alt={d.name}
                                className="h-12 w-12 rounded-xl object-cover ring-2 ring-[#FFFDF8]"
                              />
                            ))}
                          </div>
                          <h3 className="font-editorial text-lg font-semibold text-[#203D32]">
                            {combo.name}
                          </h3>
                          <p className="text-xs text-[#5C635A] mt-1 leading-relaxed">
                            {combo.tagline}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#203D32]/10 flex items-center justify-between">
                          <div>
                            <span className="font-mono text-base font-bold text-[#203D32]">
                              {formatCurrency(combo.comboPrice, currency)}
                            </span>
                            <span className="ml-2 font-mono text-xs line-through text-[#5C635A]">
                              {formatCurrency(individualSum, currency)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => addComboToCart(combo, 1)}
                            className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-3.5 py-2 text-xs font-semibold hover:bg-[#2D5244] transition-colors"
                          >
                            + Add Combo
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Dish Grid */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-editorial text-xl font-semibold text-[#203D32]">
                  {selectedCategory === 'all'
                    ? 'All Menu Items'
                    : visibleCategories.find((c) => c.id === selectedCategory)
                        ?.name || 'Menu'}
                </h2>
                <span className="text-xs text-[#5C635A]">
                  {filteredDishes.length} dish
                  {filteredDishes.length === 1 ? '' : 'es'}
                </span>
              </div>

              {filteredDishes.length === 0 ? (
                <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-10 text-center">
                  <p className="font-editorial text-lg font-semibold text-[#203D32]">
                    No dishes match your filter
                  </p>
                  <p className="text-sm text-[#5C635A] mt-1">
                    Try clearing the search query or switching off Pure Veg.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                      setVegOnly(false);
                    }}
                    className="mt-4 rounded-xl bg-[#203D32] text-[#F8F6F0] px-4 py-2 text-xs font-semibold"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {filteredDishes.map((dish) => {
                    const isUnavailable = !dish.available;
                    return (
                      <article
                        key={dish.id}
                        className={`rounded-3xl border bg-[#FFFDF8] overflow-hidden flex flex-col justify-between transition-all ${
                          isUnavailable
                            ? 'border-[#203D32]/10 opacity-75'
                            : 'border-[#203D32]/12 hover:shadow-md hover:-translate-y-0.5'
                        }`}
                      >
                        <div>
                          <button
                            type="button"
                            disabled={isUnavailable}
                            onClick={() => setCustomisingDish(dish)}
                            className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1EDE2] block text-left disabled:cursor-not-allowed"
                          >
                            <img
                              src={dish.image}
                              alt={dish.name}
                              loading="lazy"
                              decoding="async"
                              className={`w-full h-full object-cover transition-transform duration-300 ${
                                isUnavailable
                                  ? 'grayscale-[60%]'
                                  : 'hover:scale-105'
                              }`}
                            />
                            <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                              {isUnavailable ? (
                                <span className="rounded-full bg-[#252824]/90 text-[#F2D98C] px-2.5 py-1 text-[11px] font-semibold">
                                  Currently Unavailable
                                </span>
                              ) : dish.stockStatus === 'low_stock' ? (
                                <span className="rounded-full bg-[#FAF1D2] text-[#203D32] px-2.5 py-1 text-[11px] font-semibold">
                                  Few Left Today
                                </span>
                              ) : dish.featured ? (
                                <span className="rounded-full bg-[#203D32]/90 text-[#F8F6F0] px-2.5 py-1 text-[11px] font-semibold">
                                  Chef’s Signature
                                </span>
                              ) : null}
                            </div>
                          </button>

                          <div className="p-4 pb-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <DietaryBadge dietary={dish.dietary} />
                                <h3 className="font-editorial text-lg font-semibold text-[#203D32] truncate">
                                  {dish.name}
                                </h3>
                              </div>
                              <span className="font-mono text-base font-semibold text-[#203D32] shrink-0">
                                {formatCurrency(dish.price, currency)}
                              </span>
                            </div>
                            <p className="text-xs text-[#5C635A] mt-1.5 line-clamp-2 leading-relaxed">
                              {dish.description}
                            </p>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                          {isUnavailable ? (
                            <div className="w-full rounded-xl bg-[#F1EDE2] text-[#5C635A] py-2.5 px-3 text-center text-xs font-semibold">
                              Unavailable Today
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setCustomisingDish(dish)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                Customise
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (dish.customisationGroups.length > 0) {
                                    setCustomisingDish(dish);
                                  } else {
                                    addDishToCart({
                                      dish,
                                      quantity: 1,
                                      selectedCustomisations: [],
                                    });
                                  }
                                }}
                                className="flex-1 rounded-xl bg-[#F47745] text-[#FFFDF8] py-2 px-3.5 text-xs font-semibold hover:bg-[#DC5D2B] transition-colors"
                              >
                                + Add to Order
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'reservations' && <CustomerReservationsView />}
        {activeTab === 'orders' && (
          <CustomerOrdersView highlightOrderId={highlightOrderId} />
        )}
        {activeTab === 'feedback' && <CustomerFeedbackView />}
      </main>

      {/* Mobile Floating Cart Bar */}
      {cartTotals.itemCount > 0 && (
        <div className="md:hidden fixed bottom-3 left-3 right-3 z-50">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full rounded-2xl bg-[#203D32] text-[#F8F6F0] px-4 py-3.5 shadow-xl border border-[#B8C6A4]/25 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <span className="h-8 w-8 rounded-xl bg-[#F47745] text-[#FFFDF8] font-mono text-xs font-bold flex items-center justify-center">
                {cartTotals.itemCount}
              </span>
              <div className="text-left">
                <p className="text-xs font-semibold">View Order & Checkout</p>
                <p className="text-[11px] text-[#B8C6A4]">
                  {activeTable === 'Takeaway'
                    ? 'Takeaway'
                    : `Table ${activeTable}`}{' '}
                  · Smart pairings inside
                </p>
              </div>
            </div>
            <span className="font-mono text-base font-bold text-[#F2D98C]">
              {formatCurrency(cartTotals.totalAmount, currency)}
            </span>
          </button>
        </div>
      )}

      {/* Customisation & Smart Recommendation Modal */}
      <DishCustomisationModal
        dish={customisingDish}
        onClose={() => setCustomisingDish(null)}
      />

      {/* Cart & Checkout Drawer */}
      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onOrderSuccess={(orderId) => {
          setHighlightOrderId(orderId);
          setActiveTab('orders');
        }}
      />
    </div>
  );
}
