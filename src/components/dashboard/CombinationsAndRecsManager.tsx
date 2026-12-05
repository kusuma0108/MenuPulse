import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
  Check,
  ArrowRight,
} from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency } from '../../utils/formatters';
import { ComboPackage, RecommendationLabel } from '../../types/menuPulse';
import { ConfirmDialog } from '../shared/ConfirmDialog';

export function FoodCombinationsPanel() {
  const { state, upsertCombo, toggleComboActive, deleteCombo } = useMenuPulse();
  const [modalOpen, setModalOpen] = useState(false);
  const [comboName, setComboName] = useState('');
  const [selectedDishIds, setSelectedDishIds] = useState<string[]>([
    'dish-chicken-burger',
    'dish-french-fries',
    'dish-iced-lemon-tea',
  ]);
  const [comboPrice, setComboPrice] = useState(520);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [comboToDelete, setComboToDelete] = useState<ComboPackage | null>(null);

  const currency = state.restaurant.currencySymbol;

  const selectedDishesSum = selectedDishIds.reduce((sum, id) => {
    const d = state.dishes.find((x) => x.id === id);
    return sum + (d?.price || 0);
  }, 0);

  const openNewCombo = () => {
    setEditingId(undefined);
    setComboName('');
    setSelectedDishIds(['dish-chicken-burger', 'dish-iced-lemon-tea']);
    setComboPrice(420);
    setModalOpen(true);
  };

  const openEditCombo = (combo: ComboPackage) => {
    setEditingId(combo.id);
    setComboName(combo.name);
    setSelectedDishIds(combo.dishIds);
    setComboPrice(combo.comboPrice);
    setModalOpen(true);
  };

  const toggleDishSelection = (id: string) => {
    setSelectedDishIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveCombo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comboName.trim() || selectedDishIds.length < 2) return;
    const names = selectedDishIds
      .map((id) => state.dishes.find((d) => d.id === id)?.name)
      .filter(Boolean);
    const savings = Math.max(0, selectedDishesSum - comboPrice);
    upsertCombo({
      id: editingId,
      name: comboName.trim(),
      tagline: names.join(' + '),
      dishIds: selectedDishIds,
      comboPrice: Number(comboPrice) || selectedDishesSum,
      active: true,
      badgeText: savings > 0 ? `Save ${formatCurrency(savings, currency)}` : 'Curated Bundle',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
            Food Combination Manager
          </h1>
          <p className="text-sm text-[#5C635A]">
            Pair mains with sides and beverages into high-converting smart meal
            packages.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewCombo}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F47745] text-[#FFFDF8] px-4 py-2.5 text-sm font-semibold hover:bg-[#DC5D2B] self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Create Combination
        </button>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.combos.map((combo) => {
          const dishes = combo.dishIds
            .map((id) => state.dishes.find((d) => d.id === id))
            .filter(Boolean);
          const individualTotal = dishes.reduce(
            (sum, d) => sum + (d?.price || 0),
            0
          );
          const savings = Math.max(0, individualTotal - combo.comboPrice);

          return (
            <div
              key={combo.id}
              className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF1D2] px-2.5 py-0.5 text-[11px] font-semibold text-[#203D32]">
                    <Layers className="h-3 w-3 text-[#F47745]" />
                    {combo.ordersCount} ordered
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleComboActive(combo.id)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      combo.active
                        ? 'bg-[#E5ECE0] text-[#203D32]'
                        : 'bg-[#F1EDE2] text-[#5C635A]'
                    }`}
                  >
                    {combo.active ? 'Active' : 'Paused'}
                  </button>
                </div>

                <h3 className="font-editorial text-xl font-semibold text-[#203D32] mt-3">
                  {combo.name}
                </h3>
                <p className="text-xs text-[#5C635A] mt-1">{combo.tagline}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {dishes.map(
                    (d) =>
                      d && (
                        <span
                          key={d.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F8F6F0] border border-[#203D32]/10 px-2 py-1 text-[11px] text-[#203D32]"
                        >
                          <img
                            src={d.image}
                            alt={d.name}
                            className="h-4 w-4 rounded object-cover"
                          />
                          {d.name}
                        </span>
                      )
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#203D32]/10 flex items-center justify-between">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-lg font-bold text-[#203D32]">
                      {formatCurrency(combo.comboPrice, currency)}
                    </span>
                    <span className="font-mono text-xs line-through text-[#5C635A]">
                      {formatCurrency(individualTotal, currency)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#203D32] font-medium">
                    Guest saves {formatCurrency(savings, currency)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditCombo(combo)}
                    className="rounded-xl border border-[#203D32]/15 px-3 py-1.5 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setComboToDelete(combo)}
                    className="h-8 w-8 rounded-xl border border-[#203D32]/15 flex items-center justify-center text-[#5C635A] hover:text-[#DC5D2B]"
                    aria-label={`Delete ${combo.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create/Edit Combo Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#252824]/45 backdrop-blur-[2px]">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#FFFDF8] border border-[#203D32]/15 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-editorial text-xl font-semibold text-[#203D32]">
                {editingId ? 'Edit Combination' : 'Create Food Combination'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-full bg-[#F8F6F0] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCombo} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#203D32] mb-1">
                  Combination Name *
                </label>
                <input
                  type="text"
                  required
                  value={comboName}
                  onChange={(e) => setComboName(e.target.value)}
                  placeholder="e.g., Afternoon Bistro Duo"
                  className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#203D32] mb-2">
                  Select Dishes to Pair (Minimum 2)
                </label>
                <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {state.dishes.map((dish) => {
                    const selected = selectedDishIds.includes(dish.id);
                    return (
                      <button
                        key={dish.id}
                        type="button"
                        onClick={() => toggleDishSelection(dish.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-left text-xs transition-colors ${
                          selected
                            ? 'bg-[#203D32] text-[#F8F6F0] border-[#203D32]'
                            : 'bg-[#F8F6F0] text-[#252824] border-[#203D32]/12'
                        }`}
                      >
                        <span className="truncate font-medium">
                          {dish.name}
                        </span>
                        <span className="font-mono shrink-0 flex items-center gap-1">
                          {formatCurrency(dish.price, currency)}
                          {selected && <Check className="h-3.5 w-3.5 text-[#F2D98C]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-center rounded-2xl bg-[#F8F6F0] p-4 border border-[#203D32]/10">
                <div>
                  <p className="text-xs text-[#5C635A]">Individual Sum</p>
                  <p className="font-mono text-lg font-semibold text-[#203D32]">
                    {formatCurrency(selectedDishesSum, currency)}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#203D32] mb-1">
                    Combo Price ({currency})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={comboPrice}
                    onChange={(e) => setComboPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#203D32]/15 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedDishIds.length < 2}
                  className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-5 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  Save Combination
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(comboToDelete)}
        destructive
        title={`Delete "${comboToDelete?.name}"?`}
        description="Guests will no longer see this combination package on the menu."
        confirmLabel="Delete Combo"
        onCancel={() => setComboToDelete(null)}
        onConfirm={() => {
          if (comboToDelete) deleteCombo(comboToDelete.id);
          setComboToDelete(null);
        }}
      />
    </div>
  );
}

const REC_LABELS: RecommendationLabel[] = [
  'Frequently ordered together',
  'Perfect pairing',
  'Customers also enjoy',
];

export function RecommendationsManagerPanel() {
  const {
    state,
    addRecommendationRule,
    removeRecommendationRule,
    getRecommendationsForDish,
  } = useMenuPulse();

  const [selectedDishId, setSelectedDishId] = useState(
    'dish-chicken-burger'
  );
  const [targetDishId, setTargetDishId] = useState('dish-cold-brew');
  const [label, setLabel] = useState<RecommendationLabel>('Perfect pairing');

  const currency = state.restaurant.currencySymbol;
  const activeRules = state.recommendations.filter(
    (r) => r.dishId === selectedDishId
  );
  const selectedDish = state.dishes.find((d) => d.id === selectedDishId);
  const livePreview = getRecommendationsForDish(selectedDishId);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDishId === targetDishId) return;
    addRecommendationRule({
      dishId: selectedDishId,
      recommendedDishId: targetDishId,
      label,
      priority: activeRules.length + 1,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Smart Recommendations Engine
        </h1>
        <p className="text-sm text-[#5C635A]">
          Take full control over which sides, beverages, and desserts MenuPulse
          suggests when a guest picks each dish.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Rule Configurator */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
            <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#5C635A] mb-2">
              1. When Customer Selects Dish
            </label>
            <select
              value={selectedDishId}
              onChange={(e) => setSelectedDishId(e.target.value)}
              className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm font-semibold text-[#203D32]"
            >
              {state.dishes.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({formatCurrency(d.price, currency)})
                </option>
              ))}
            </select>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5C635A] mb-2.5">
                Configured Pairing Rules ({activeRules.length})
              </p>
              {activeRules.length === 0 ? (
                <p className="text-xs text-[#5C635A] bg-[#F8F6F0] rounded-2xl p-4">
                  No custom rules set for this dish yet—smart category fallbacks
                  are shown automatically. Add a rule below to customise!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeRules.map((rule) => {
                    const recDish = state.dishes.find(
                      (d) => d.id === rule.recommendedDishId
                    );
                    if (!recDish) return null;
                    return (
                      <div
                        key={rule.recommendedDishId}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={recDish.image}
                            alt={recDish.name}
                            className="h-10 w-10 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="inline-block rounded-full bg-[#FAF1D2] px-2 py-0.5 text-[10px] font-semibold text-[#203D32]">
                              {rule.label}
                            </span>
                            <p className="text-sm font-semibold text-[#203D32] truncate mt-0.5">
                              {recDish.name}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            removeRecommendationRule(
                              rule.dishId,
                              rule.recommendedDishId
                            )
                          }
                          className="h-8 w-8 rounded-xl border border-[#203D32]/15 flex items-center justify-center text-[#5C635A] hover:text-[#DC5D2B]"
                          aria-label="Remove pairing"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <form
              onSubmit={handleAddRule}
              className="mt-5 pt-5 border-t border-[#203D32]/10 space-y-3"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#203D32]">
                2. Add / Update Recommended Pairing
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <select
                  value={targetDishId}
                  onChange={(e) => setTargetDishId(e.target.value)}
                  className="rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
                >
                  {state.dishes
                    .filter((d) => d.id !== selectedDishId)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        Recommend: {d.name}
                      </option>
                    ))}
                </select>
                <select
                  value={label}
                  onChange={(e) =>
                    setLabel(e.target.value as RecommendationLabel)
                  }
                  className="rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
                >
                  {REC_LABELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#203D32] text-[#F8F6F0] px-4 py-2 text-xs font-semibold hover:bg-[#2D5244]"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Pairing Rule
              </button>
            </form>
          </div>
        </div>

        {/* Right: Live Customer Preview */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl bg-[#203D32] text-[#F8F6F0] p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F2D98C]">
              <Sparkles className="h-4 w-4" />
              <span>LIVE CUSTOMER PREVIEW</span>
            </div>
            <p className="text-sm text-[#B8C6A4] mt-1">
              What guests see in “Complete Your Meal” for{' '}
              <strong className="text-[#FFFDF8]">{selectedDish?.name}</strong>:
            </p>

            <div className="mt-4 space-y-2.5">
              {livePreview.map(({ dish, label: recLabel }) => (
                <div
                  key={dish.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#FFFDF8] text-[#252824] p-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      className="h-11 w-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold text-[#DC5D2B]">
                        {recLabel}
                      </span>
                      <p className="text-sm font-semibold text-[#203D32] truncate">
                        {dish.name}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#203D32] shrink-0 flex items-center gap-1">
                    +{formatCurrency(dish.price, currency)}
                    <ArrowRight className="h-3 w-3 text-[#F47745]" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
