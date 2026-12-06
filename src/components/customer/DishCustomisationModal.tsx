import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Minus,
  Plus,
  Sparkles,
  Layers,
  Clock,
  Check,
} from 'lucide-react';
import { Dish, SelectedCustomisation } from '../../types/menuPulse';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency } from '../../utils/formatters';
import { DietaryBadge } from '../shared/PulseLogo';

interface DishCustomisationModalProps {
  dish: Dish | null;
  onClose: () => void;
}

export function DishCustomisationModal({
  dish,
  onClose,
}: DishCustomisationModalProps) {
  const {
    state,
    addDishToCart,
    addComboToCart,
    getRecommendationsForDish,
    getCombosContainingDish,
  } = useMenuPulse();

  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState('');
  const [quickAddedRecIds, setQuickAddedRecIds] = useState<string[]>([]);

  useEffect(() => {
    if (!dish) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dish, onClose]);

  useEffect(() => {
    if (!dish) return;
    const defaults: Record<string, string[]> = {};
    dish.customisationGroups.forEach((group) => {
      if (group.type === 'single' && group.options.length > 0) {
        defaults[group.id] = [group.options[0].id];
      } else {
        defaults[group.id] = [];
      }
    });
    setSelectedMap(defaults);
    setQuantity(1);
    setInstructions('');
    setQuickAddedRecIds([]);
  }, [dish]);

  const selectedCustomisations: SelectedCustomisation[] = useMemo(() => {
    if (!dish) return [];
    const list: SelectedCustomisation[] = [];
    dish.customisationGroups.forEach((group) => {
      const chosenIds = selectedMap[group.id] || [];
      chosenIds.forEach((optId) => {
        const option = group.options.find((o) => o.id === optId);
        if (option) {
          list.push({
            groupId: group.id,
            groupTitle: group.title,
            optionId: option.id,
            optionLabel: option.label,
            priceDelta: option.priceDelta,
          });
        }
      });
    });
    return list;
  }, [dish, selectedMap]);

  if (!dish) return null;

  const extrasPerUnit = selectedCustomisations.reduce(
    (sum, c) => sum + c.priceDelta,
    0
  );
  const unitPrice = dish.price + extrasPerUnit;
  const totalPrice = unitPrice * quantity;
  const currency = state.restaurant.currencySymbol;

  const recommendations = getRecommendationsForDish(dish.id);
  const combos = getCombosContainingDish(dish.id);
  const featuredCombo = combos[0];
  const comboIndividualTotal = featuredCombo
    ? featuredCombo.dishIds.reduce((sum, id) => {
        const d = state.dishes.find((x) => x.id === id);
        return sum + (d?.price || 0);
      }, 0)
    : 0;

  const handleToggleOption = (
    groupId: string,
    optionId: string,
    type: 'single' | 'multiple' | 'removal'
  ) => {
    setSelectedMap((prev) => {
      const current = prev[groupId] || [];
      if (type === 'single') {
        return { ...prev, [groupId]: [optionId] };
      }
      if (current.includes(optionId)) {
        return {
          ...prev,
          [groupId]: current.filter((id) => id !== optionId),
        };
      }
      return { ...prev, [groupId]: [...current, optionId] };
    });
  };

  const handleAddMain = () => {
    addDishToCart({
      dish,
      quantity,
      selectedCustomisations,
      specialInstructions: instructions,
    });
    onClose();
  };

  const handleQuickAddRec = (recDish: Dish) => {
    addDishToCart({
      dish: recDish,
      quantity: 1,
      selectedCustomisations: [],
    });
    setQuickAddedRecIds((prev) => [...prev, recDish.id]);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#252824]/50 backdrop-blur-[2px]"
        />
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          transition={{ duration: 0.25 }}
          role="dialog"
          aria-modal="true"
          className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] bg-[#FFFDF8] rounded-t-[2rem] sm:rounded-[2rem] border border-[#203D32]/15 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header Hero Image */}
          <div className="relative h-48 sm:h-56 shrink-0 bg-[#F1EDE2]">
            <img
              src={dish.image}
              alt={dish.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#203D32]/75 via-transparent to-transparent" />
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 h-9 w-9 rounded-full bg-[#FFFDF8]/90 text-[#203D32] flex items-center justify-center shadow-sm hover:bg-[#FFFDF8]"
              aria-label="Close customisation panel"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="absolute bottom-4 left-5 right-5 text-[#FFFDF8]">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF8]/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#203D32]">
                  <DietaryBadge dietary={dish.dietary} />
                  {dish.dietary === 'veg' ? 'Vegetarian' : 'Non-Veg'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#203D32]/85 px-2.5 py-0.5 text-[11px] text-[#F2D98C]">
                  <Clock className="h-3 w-3" /> {dish.prepTimeMins} mins
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-editorial text-2xl font-semibold">
                  {dish.name}
                </h2>
                <span className="font-mono text-lg font-semibold text-[#F2D98C]">
                  {formatCurrency(dish.price, currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            <p className="text-sm text-[#5C635A] leading-relaxed">
              {dish.description}
            </p>

            {/* Customisation Groups */}
            {dish.customisationGroups.map((group) => {
              const selected = selectedMap[group.id] || [];
              return (
                <div
                  key={group.id}
                  className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-[#203D32]">
                      {group.title}
                    </h3>
                    <span className="text-[11px] font-medium text-[#5C635A]">
                      {group.type === 'single'
                        ? group.required
                          ? 'Choose 1 · Required'
                          : 'Choose 1'
                        : group.type === 'removal'
                        ? 'Optional removals'
                        : 'Select any'}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {group.options.map((opt) => {
                      const isSelected = selected.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            handleToggleOption(group.id, opt.id, group.type)
                          }
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all ${
                            isSelected
                              ? 'border-[#203D32] bg-[#203D32] text-[#FFFDF8]'
                              : 'border-[#203D32]/12 bg-[#FFFDF8] text-[#252824] hover:border-[#203D32]/35'
                          }`}
                        >
                          <span className="font-medium truncate">
                            {opt.label}
                          </span>
                          <span
                            className={`font-mono text-xs shrink-0 ${
                              isSelected ? 'text-[#F2D98C]' : 'text-[#5C635A]'
                            }`}
                          >
                            {opt.priceDelta > 0
                              ? `+${formatCurrency(opt.priceDelta, currency)}`
                              : isSelected
                              ? '✓'
                              : 'Free'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Special Instructions */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C635A] mb-2">
                Special Kitchen Instructions
              </label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="E.g., Less ice, extra crispy fries, allergy note..."
                className="w-full rounded-2xl border border-[#203D32]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm text-[#252824] placeholder:text-[#5C635A]/60 focus:outline-none focus:border-[#203D32]"
              />
            </div>

            {/* Smart Combo Package */}
            {featuredCombo && (
              <div className="rounded-2xl bg-[#FAF1D2] border border-[#F2D98C] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#203D32]">
                    <Layers className="h-4 w-4 text-[#F47745]" />
                    <span>VALUE COMBINATION PACKAGE</span>
                  </div>
                  <span className="rounded-full bg-[#203D32] text-[#F2D98C] px-2.5 py-0.5 text-[11px] font-semibold">
                    Save{' '}
                    {formatCurrency(
                      comboIndividualTotal - featuredCombo.comboPrice,
                      currency
                    )}
                  </span>
                </div>
                <h4 className="font-editorial text-lg font-semibold text-[#203D32] mt-1.5">
                  {featuredCombo.name}
                </h4>
                <p className="text-xs text-[#5C635A] mt-0.5">
                  {featuredCombo.tagline}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-base font-bold text-[#203D32]">
                      {formatCurrency(featuredCombo.comboPrice, currency)}
                    </span>
                    <span className="font-mono text-xs line-through text-[#5C635A]">
                      {formatCurrency(comboIndividualTotal, currency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addComboToCart(featuredCombo, 1);
                      onClose();
                    }}
                    className="rounded-xl bg-[#203D32] text-[#FFFDF8] px-4 py-2 text-xs font-semibold hover:bg-[#2D5244] transition-colors"
                  >
                    Order Combo Instead
                  </button>
                </div>
              </div>
            )}

            {/* Complete Your Meal: Contextual Recommendations */}
            {recommendations.length > 0 && (
              <div className="rounded-2xl bg-[#E5ECE0]/55 border border-[#B8C6A4]/70 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="h-4 w-4 text-[#F47745]" />
                  <h3 className="font-editorial text-base font-semibold text-[#203D32]">
                    Complete Your Meal
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {recommendations.map(({ dish: recDish, label }) => {
                    const added = quickAddedRecIds.includes(recDish.id);
                    return (
                      <div
                        key={recDish.id}
                        className="flex items-center gap-3 rounded-xl bg-[#FFFDF8] border border-[#203D32]/10 p-2.5"
                      >
                        <img
                          src={recDish.image}
                          alt={recDish.name}
                          className="h-12 w-14 rounded-lg object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="inline-block text-[10px] font-semibold text-[#DC5D2B] bg-[#F47745]/10 px-2 py-0.5 rounded-full">
                            {label}
                          </span>
                          <p className="text-sm font-medium text-[#203D32] truncate mt-0.5">
                            {recDish.name}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#203D32] shrink-0">
                          +{formatCurrency(recDish.price, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickAddRec(recDish)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                            added
                              ? 'bg-[#203D32] text-[#F2D98C]'
                              : 'bg-[#F47745] text-[#FFFDF8] hover:bg-[#DC5D2B]'
                          }`}
                        >
                          {added ? (
                            <span className="inline-flex items-center gap-1">
                              <Check className="h-3 w-3" /> Added
                            </span>
                          ) : (
                            '+ Add'
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer Action Bar */}
          <div className="shrink-0 border-t border-[#203D32]/12 bg-[#FFFDF8] px-5 py-4 flex items-center justify-between gap-4">
            <div className="inline-flex items-center rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-[#203D32] hover:bg-[#FFFDF8]"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-mono text-sm font-semibold text-[#203D32] w-8 text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-[#203D32] hover:bg-[#FFFDF8]"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddMain}
              disabled={!dish.available}
              className="flex-1 rounded-xl bg-[#203D32] text-[#F8F6F0] py-3 px-5 text-sm font-semibold hover:bg-[#2D5244] disabled:opacity-50 transition-colors flex items-center justify-between"
            >
              <span>Add to Order</span>
              <span className="font-mono text-[#F2D98C]">
                {formatCurrency(totalPrice, currency)}
              </span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
