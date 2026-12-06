import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Upload,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { DietaryType, Dish } from '../../types/menuPulse';
import { formatCurrency } from '../../utils/formatters';
import { DietaryBadge } from '../shared/PulseLogo';
import { ConfirmDialog } from '../shared/ConfirmDialog';

const PRESET_IMAGES = [
  '/images/chicken-burger.jpg',
  '/images/truffle-pizza.jpg',
  '/images/harvest-bowl.jpg',
  '/images/pasta-pesto.jpg',
  '/images/paneer-skewers.jpg',
  '/images/french-fries.jpg',
  '/images/iced-lemon-tea.jpg',
  '/images/cold-brew.jpg',
  '/images/chocolate-brownie.jpg',
];

export function MenuManagerPanel() {
  const {
    state,
    toggleDishAvailability,
    updateDishStockStatus,
    upsertDish,
    deleteDish,
  } = useMenuPulse();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editingDish, setEditingDish] = useState<Partial<Dish> | null>(null);
  const [dishToDelete, setDishToDelete] = useState<Dish | null>(null);
  const [uploadError, setUploadError] = useState('');

  const currency = state.restaurant.currencySymbol;

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.dishes.filter((d) => {
      if (categoryFilter !== 'all' && d.categoryId !== categoryFilter)
        return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.dishes, search, categoryFilter]);

  const openCreateModal = () => {
    setEditingDish({
      name: '',
      description: '',
      price: 250,
      categoryId: state.categories[0]?.id || 'cat-starters',
      dietary: 'veg',
      image: PRESET_IMAGES[0],
      available: true,
      stockStatus: 'in_stock',
      prepTimeMins: 12,
      tags: ['Freshly Prepared'],
      customisationGroups: [],
    });
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingDish) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setUploadError('Only PNG, JPEG, or WebP images are allowed.');
      return;
    }
    if (file.size > 1_500_000) {
      setUploadError('Image must be smaller than 1.5 MB.');
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditingDish({ ...editingDish, image: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDish || !editingDish.name?.trim()) return;
    upsertDish({
      id: editingDish.id,
      name: editingDish.name.trim(),
      description:
        editingDish.description?.trim() || 'Prepared fresh to order.',
      price: Number(editingDish.price) || 0,
      categoryId: editingDish.categoryId || 'cat-starters',
      dietary: (editingDish.dietary as DietaryType) || 'veg',
      image: editingDish.image || PRESET_IMAGES[0],
      available: editingDish.available ?? true,
      stockStatus: editingDish.stockStatus || 'in_stock',
      prepTimeMins: Number(editingDish.prepTimeMins) || 10,
      tags: editingDish.tags || [],
      featured: editingDish.featured,
      customisationGroups: editingDish.customisationGroups || [],
    });
    setEditingDish(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
            Menu Management
          </h1>
          <p className="text-sm text-[#5C635A]">
            Toggle dish availability or stock status—changes reflect on the
            customer menu immediately.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F47745] text-[#FFFDF8] px-4 py-2.5 text-sm font-semibold hover:bg-[#DC5D2B] self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add New Dish
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#5C635A] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes..."
            className="w-full rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#203D32] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {state.categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* Dishes Table / List */}
      {filteredDishes.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-10 text-center text-sm text-[#5C635A]">
          No menu items match your search or category filter.
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredDishes.map((dish) => {
          const catName =
            state.categories.find((c) => c.id === dish.categoryId)?.name ||
            'Uncategorised';
          return (
            <div
              key={dish.id}
              className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/12 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <img
                  src={dish.image}
                  alt={dish.name}
                  className="h-16 w-20 rounded-xl object-cover shrink-0 bg-[#F1EDE2]"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <DietaryBadge dietary={dish.dietary} />
                    <h3 className="font-editorial text-lg font-semibold text-[#203D32] truncate">
                      {dish.name}
                    </h3>
                    <span className="text-[11px] rounded-full bg-[#F1EDE2] text-[#5C635A] px-2.5 py-0.5">
                      {catName}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C635A] line-clamp-1 mt-0.5">
                    {dish.description}
                  </p>
                  <p className="font-mono text-sm font-semibold text-[#203D32] mt-1">
                    {formatCurrency(dish.price, currency)}
                    <span className="ml-2 text-[11px] font-sans font-normal text-[#5C635A]">
                      · {dish.ordersCount} orders
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {/* Stock Status Selector */}
                <select
                  value={dish.stockStatus}
                  onChange={(e) =>
                    updateDishStockStatus(
                      dish.id,
                      e.target.value as Dish['stockStatus']
                    )
                  }
                  className="rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-1.5 text-xs font-medium text-[#203D32]"
                >
                  <option value="in_stock">In Stock</option>
                  <option value="low_stock">Low Stock</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>

                {/* Live Availability Toggle */}
                <button
                  type="button"
                  onClick={() => toggleDishAvailability(dish.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    dish.available
                      ? 'bg-[#E5ECE0] text-[#203D32]'
                      : 'bg-[#F1EDE2] text-[#DC5D2B]'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      dish.available ? 'bg-[#203D32]' : 'bg-[#DC5D2B]'
                    }`}
                  />
                  {dish.available ? 'Available' : 'Unavailable'}
                </button>

                <button
                  type="button"
                  onClick={() => setEditingDish(dish)}
                  className="h-8 w-8 rounded-xl border border-[#203D32]/15 flex items-center justify-center text-[#203D32] hover:bg-[#F1EDE2]"
                  aria-label={`Edit ${dish.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDishToDelete(dish)}
                  className="h-8 w-8 rounded-xl border border-[#203D32]/15 flex items-center justify-center text-[#5C635A] hover:text-[#DC5D2B]"
                  aria-label={`Delete ${dish.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
        </div>
      )}

      {/* Add / Edit Dish Modal */}
      {editingDish && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#252824]/45 backdrop-blur-[2px]">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#FFFDF8] border border-[#203D32]/15 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-editorial text-xl font-semibold text-[#203D32]">
                {editingDish.id ? 'Edit Dish' : 'Add New Dish'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                className="h-8 w-8 rounded-full bg-[#F8F6F0] flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDish} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#203D32] mb-1">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingDish.name || ''}
                    onChange={(e) =>
                      setEditingDish({ ...editingDish, name: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#203D32] mb-1">
                    Price ({currency}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editingDish.price || 0}
                    onChange={(e) =>
                      setEditingDish({
                        ...editingDish,
                        price: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#203D32] mb-1">
                    Category
                  </label>
                  <select
                    value={editingDish.categoryId}
                    onChange={(e) =>
                      setEditingDish({
                        ...editingDish,
                        categoryId: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
                  >
                    {state.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#203D32] mb-1">
                    Dietary Preference
                  </label>
                  <div className="flex gap-2">
                    {(['veg', 'non-veg'] as DietaryType[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setEditingDish({ ...editingDish, dietary: d })
                        }
                        className={`flex-1 rounded-xl border py-2 text-xs font-semibold capitalize ${
                          editingDish.dietary === d
                            ? 'bg-[#203D32] text-[#F8F6F0] border-[#203D32]'
                            : 'bg-[#F8F6F0] text-[#5C635A] border-[#203D32]/15'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#203D32] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingDish.description || ''}
                  onChange={(e) =>
                    setEditingDish({
                      ...editingDish,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
                />
              </div>

              {/* Food Image Picker & File Upload */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#203D32]">
                    Dish Photography
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F47745] cursor-pointer hover:underline">
                    <Upload className="h-3.5 w-3.5" />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {uploadError && (
                  <p className="text-xs font-medium text-[#DC5D2B] mb-1.5">
                    {uploadError}
                  </p>
                )}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {PRESET_IMAGES.map((img) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() =>
                        setEditingDish({ ...editingDish, image: img })
                      }
                      className={`h-12 w-14 rounded-xl overflow-hidden shrink-0 border-2 ${
                        editingDish.image === img
                          ? 'border-[#F47745]'
                          : 'border-transparent opacity-70'
                      }`}
                    >
                      <img
                        src={img}
                        alt="Preset"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDish(null)}
                  className="rounded-xl border border-[#203D32]/15 px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-5 py-2 text-sm font-semibold"
                >
                  Save Dish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(dishToDelete)}
        destructive
        title={`Remove "${dishToDelete?.name}"?`}
        description="This dish will be removed from the menu and any active recommendation rules."
        confirmLabel="Remove Dish"
        onCancel={() => setDishToDelete(null)}
        onConfirm={() => {
          if (dishToDelete) deleteDish(dishToDelete.id);
          setDishToDelete(null);
        }}
      />
    </div>
  );
}

export function CategoriesManagerPanel() {
  const { state, upsertCategory, toggleCategoryVisibility } = useMenuPulse();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    upsertCategory({
      name: name.trim(),
      slug: name.trim().toLowerCase().replace(/\s+/g, '-'),
      description: desc.trim() || 'Chef curated section',
      sortOrder: state.categories.length + 1,
      visible: true,
    });
    setName('');
    setDesc('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Menu Categories
        </h1>
        <p className="text-sm text-[#5C635A]">
          Organise how dishes are grouped on the customer digital menu.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 grid sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-[#203D32] mb-1">
            New Category Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Wood-Fired Sides"
            className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-6">
          <label className="block text-xs font-semibold text-[#203D32] mb-1">
            Short Description
          </label>
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Served warm from our stone oven"
            className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full rounded-xl bg-[#203D32] text-[#F8F6F0] py-2.5 text-sm font-semibold hover:bg-[#2D5244]"
          >
            Add
          </button>
        </div>
      </form>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...state.categories]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((cat) => {
            const count = state.dishes.filter(
              (d) => d.categoryId === cat.id
            ).length;
            return (
              <div
                key={cat.id}
                className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/12 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-editorial text-lg font-semibold text-[#203D32]">
                      {cat.name}
                    </h3>
                    <span className="font-mono text-xs text-[#5C635A]">
                      {count} items
                    </span>
                  </div>
                  <p className="text-xs text-[#5C635A] mt-1">
                    {cat.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#203D32]/10">
                  <span className="text-xs text-[#5C635A]">
                    Order #{cat.sortOrder}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCategoryVisibility(cat.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      cat.visible
                        ? 'bg-[#E5ECE0] text-[#203D32]'
                        : 'bg-[#F1EDE2] text-[#5C635A]'
                    }`}
                  >
                    {cat.visible ? (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Visible
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Hidden
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
