import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Plus, Check, ArrowRight, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency } from '../../utils/formatters';
import { DietaryBadge, PulseWaveform } from '../shared/PulseLogo';

const SPOTLIGHT_DISH_IDS = [
  'dish-chicken-burger',
  'dish-truffle-pizza',
  'dish-harvest-bowl',
  'dish-pasta-pesto',
];

export function SmartSpotlightSection() {
  const { state, getRecommendationsForDish, getCombosContainingDish } =
    useMenuPulse();
  const [selectedDishId, setSelectedDishId] = useState<string>(
    'dish-chicken-burger'
  );
  const [addedIds, setAddedIds] = useState<string[]>([]);

  const selectedDish =
    state.dishes.find((d) => d.id === selectedDishId) || state.dishes[0];
  const recommendations = selectedDish
    ? getRecommendationsForDish(selectedDish.id)
    : [];
  const matchingCombos = selectedDish
    ? getCombosContainingDish(selectedDish.id)
    : [];
  const activeCombo = matchingCombos[0];

  const toggleSampleAdd = (id: string) => {
    setAddedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const comboIndividualTotal = activeCombo
    ? activeCombo.dishIds.reduce((sum, id) => {
        const d = state.dishes.find((item) => item.id === id);
        return sum + (d?.price || 0);
      }, 0)
    : 0;

  return (
    <section
      id="spotlight"
      className="py-20 lg:py-28 bg-[#203D32] text-[#F8F6F0] relative overflow-hidden"
    >
      {/* Subtle architectural line accent */}
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, #F2D98C 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#F8F6F0]/10 border border-[#F8F6F0]/15 px-3.5 py-1.5 text-xs font-medium text-[#F2D98C] mb-5">
            <PulseWaveform className="h-3.5" color="#F47745" />
            <span>Context-Aware Pairing Engine</span>
          </div>
          <h2 className="font-editorial text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1]">
            Not Just a Menu. A Smarter Way to Order.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#B8C6A4] leading-relaxed max-w-2xl">
            Every dish triggers thoughtful, real-time pairings configured by the
            kitchen—increasing average ticket value while making meal decisions
            effortless for diners.
          </p>
        </div>

        {/* Interactive Dish Switcher */}
        <div className="mt-10 flex flex-wrap items-center gap-2.5">
          <span className="text-xs uppercase tracking-[0.16em] text-[#B8C6A4] mr-2">
            Try selecting a dish:
          </span>
          {SPOTLIGHT_DISH_IDS.map((id) => {
            const dish = state.dishes.find((d) => d.id === id);
            if (!dish) return null;
            const active = dish.id === selectedDish?.id;
            return (
              <button
                key={dish.id}
                type="button"
                onClick={() => {
                  setSelectedDishId(dish.id);
                  setAddedIds([]);
                }}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${
                  active
                    ? 'bg-[#F47745] text-[#FFFDF8] shadow-sm'
                    : 'bg-[#F8F6F0]/10 text-[#F8F6F0] hover:bg-[#F8F6F0]/20 border border-[#F8F6F0]/10'
                }`}
              >
                <img
                  src={dish.image}
                  alt={dish.name}
                  className="h-5 w-5 rounded-full object-cover"
                />
                {dish.name}
              </button>
            );
          })}
        </div>

        {/* Interactive Comparison Stage */}
        {selectedDish && (
          <div className="mt-8 grid lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Selected Dish */}
            <motion.div
              key={`source-${selectedDish.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="lg:col-span-5 min-w-0 rounded-3xl bg-[#FFFDF8] text-[#252824] p-4 sm:p-6 border border-[#F8F6F0]/20 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] uppercase tracking-[0.15em] font-semibold text-[#203D32] bg-[#E5ECE0] px-2.5 py-1 rounded-full">
                    Customer Selects
                  </span>
                  <DietaryBadge dietary={selectedDish.dietary} showLabel />
                </div>
                <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#F1EDE2] mb-4">
                  <img
                    src={selectedDish.image}
                    alt={selectedDish.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-editorial text-2xl font-semibold text-[#203D32]">
                    {selectedDish.name}
                  </h3>
                  <span className="font-mono text-lg font-semibold text-[#203D32]">
                    {formatCurrency(
                      selectedDish.price,
                      state.restaurant.currencySymbol
                    )}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#5C635A] leading-relaxed">
                  {selectedDish.description}
                </p>
              </div>

              {activeCombo && (
                <div className="mt-5 rounded-2xl bg-[#FAF1D2] border border-[#F2D98C] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#203D32]">
                      <Layers className="h-3.5 w-3.5 text-[#F47745]" />
                      <span>SMART COMBO UPGRADE</span>
                    </div>
                    <span className="text-[11px] font-semibold bg-[#203D32] text-[#F2D98C] px-2 py-0.5 rounded-full">
                      Save{' '}
                      {formatCurrency(
                        comboIndividualTotal - activeCombo.comboPrice,
                        state.restaurant.currencySymbol
                      )}
                    </span>
                  </div>
                  <p className="font-editorial text-base font-semibold text-[#203D32] mt-1.5">
                    {activeCombo.name}
                  </p>
                  <p className="text-xs text-[#5C635A] mt-0.5">
                    {activeCombo.tagline}
                  </p>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="font-mono text-base font-bold text-[#203D32]">
                      {formatCurrency(
                        activeCombo.comboPrice,
                        state.restaurant.currencySymbol
                      )}
                    </span>
                    <span className="font-mono text-xs line-through text-[#5C635A]">
                      {formatCurrency(
                        comboIndividualTotal,
                        state.restaurant.currencySymbol
                      )}
                    </span>
                  </div>
                </div>
              )}
            </motion.div>

            {/* Right: Contextual Pairings */}
            <div className="lg:col-span-7 min-w-0 rounded-3xl bg-[#F8F6F0]/[0.07] border border-[#F8F6F0]/15 p-4 sm:p-7 flex flex-col justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="h-4 w-4 text-[#F2D98C] shrink-0" />
                    <span className="text-sm font-medium text-[#F8F6F0]">
                      MenuPulse Recommends for{' '}
                      <strong className="text-[#F2D98C]">
                        {selectedDish.name}
                      </strong>
                    </span>
                  </div>
                  <span className="text-xs text-[#D4DFC7]">
                    Click + to preview bundle impact
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedDish.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-3.5"
                  >
                    {recommendations.map(({ dish, label }) => {
                      const isAdded = addedIds.includes(dish.id);
                      return (
                        <div
                          key={dish.id}
                          className="group flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 rounded-2xl bg-[#FFFDF8] text-[#252824] p-3 sm:p-3.5 border border-[#F8F6F0]/15 shadow-sm transition-transform hover:-translate-y-0.5 min-w-0"
                        >
                          <img
                            src={dish.image}
                            alt={dish.name}
                            loading="lazy"
                            decoding="async"
                            className="h-14 w-16 sm:h-16 sm:w-20 rounded-xl object-cover shrink-0 bg-[#F1EDE2]"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="inline-flex items-center rounded-full bg-[#FAF1D2] px-2.5 py-0.5 text-[11px] font-semibold text-[#203D32]">
                              {label}
                            </span>
                            <div className="mt-1 flex items-center gap-2 min-w-0">
                              <DietaryBadge dietary={dish.dietary} />
                              <h4 className="font-medium text-sm sm:text-base text-[#203D32] truncate">
                                {dish.name}
                              </h4>
                            </div>
                            <p className="text-xs text-[#5C635A] truncate mt-0.5">
                              {dish.description}
                            </p>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-[#203D32]/10">
                            <span className="font-mono text-sm font-semibold text-[#203D32]">
                              +
                              {formatCurrency(
                                dish.price,
                                state.restaurant.currencySymbol
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleSampleAdd(dish.id)}
                              className={`h-9 w-9 rounded-xl flex items-center justify-center transition-colors ${
                                isAdded
                                  ? 'bg-[#203D32] text-[#F2D98C]'
                                  : 'bg-[#F47745] text-[#FFFDF8] hover:bg-[#DC5D2B]'
                              }`}
                              aria-label={`Toggle ${dish.name}`}
                            >
                              {isAdded ? (
                                <Check className="h-4 w-4" />
                              ) : (
                                <Plus className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-6 pt-5 border-t border-[#F8F6F0]/15 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#B8C6A4]">
                    Simulated Order Value with Pairings
                  </p>
                  <p className="font-mono text-xl font-semibold text-[#F8F6F0] mt-0.5">
                    {formatCurrency(
                      selectedDish.price +
                        recommendations
                          .filter((r) => addedIds.includes(r.dish.id))
                          .reduce((s, r) => s + r.dish.price, 0),
                      state.restaurant.currencySymbol
                    )}
                    {addedIds.length > 0 && (
                      <span className="ml-2 text-xs font-sans font-normal text-[#F2D98C]">
                        (+{addedIds.length} smart add-on
                        {addedIds.length > 1 ? 's' : ''})
                      </span>
                    )}
                  </p>
                </div>
                <Link
                  to="/menu?table=4"
                  className="inline-flex items-center gap-2 rounded-full bg-[#F2D98C] text-[#203D32] px-5 py-2.5 text-sm font-semibold hover:bg-[#f7e3a6] transition-colors"
                >
                  Test in Live Menu
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
