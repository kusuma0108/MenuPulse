import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { EMPTY_MENUPULSE_STATE } from '../data/seedData';
import { apiClient } from '../services/apiClient';
import { ownerAuth } from '../services/ownerAuth';
import {
  CartItem,
  Category,
  ComboPackage,
  CustomerReview,
  Dish,
  MenuPulseState,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  RecommendationLabel,
  RecommendationRule,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  SelectedCustomisation,
} from '../types/menuPulse';

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'success' | 'info' | 'warning';
}

interface MenuPulseContextValue {
  state: MenuPulseState;
  loading: boolean;
  cart: CartItem[];
  activeTable: string;
  setActiveTable: (table: string) => void;
  refreshState: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Cart actions
  addDishToCart: (params: {
    dish: Dish;
    quantity: number;
    selectedCustomisations: SelectedCustomisation[];
    specialInstructions?: string;
  }) => void;
  addComboToCart: (combo: ComboPackage, quantity?: number) => void;
  updateCartQuantity: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
  cartTotals: {
    itemCount: number;
    subtotal: number;
    taxAmount: number;
    serviceFee: number;
    totalAmount: number;
  };

  // Customer flows (persisted in SQLite)
  placeOrder: (params: {
    customerName: string;
    customerPhone: string;
    tableNumber: string;
    orderType?: OrderType;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    transactionRef?: string;
    notes?: string;
  }) => Promise<Order>;
  createReservation: (params: {
    customerName: string;
    customerPhone: string;
    date: string;
    timeSlot: string;
    partySize: number;
    tablePreference: string;
    specialRequest?: string;
  }) => Promise<Reservation>;
  submitReview: (params: {
    customerName: string;
    dishName?: string;
    rating: number;
    comment: string;
    tags: string[];
  }) => Promise<CustomerReview>;

  // Recommendation lookup helper
  getRecommendationsForDish: (
    dishId: string
  ) => Array<{ dish: Dish; label: RecommendationLabel }>;
  getCombosContainingDish: (dishId: string) => ComboPackage[];

  // POS & Owner/Staff operations (persisted in SQLite + RBAC)
  createPosOrder: (params: {
    tableNumber: string;
    orderType: OrderType;
    customerName: string;
    customerPhone?: string;
    items: CartItem[];
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    notes?: string;
    autoAccept?: boolean;
  }) => Promise<Order>;
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    reason?: string
  ) => Promise<void>;
  applyOrderDiscount: (
    orderId: string,
    discountAmount: number,
    discountReason: string
  ) => Promise<void>;
  recordOrderPayment: (params: {
    orderId: string;
    method: PaymentMethod;
    paymentStatus: PaymentStatus;
    referenceId?: string;
  }) => Promise<void>;
  toggleDishAvailability: (dishId: string) => Promise<void>;
  updateDishStockStatus: (
    dishId: string,
    stockStatus: Dish['stockStatus']
  ) => Promise<void>;
  upsertDish: (
    dish: Omit<Dish, 'id' | 'ordersCount'> & { id?: string }
  ) => Promise<void>;
  deleteDish: (dishId: string) => Promise<void>;

  upsertCategory: (
    cat: Omit<Category, 'id'> & { id?: string }
  ) => Promise<void>;
  toggleCategoryVisibility: (catId: string) => Promise<void>;

  upsertCombo: (
    combo: Omit<ComboPackage, 'id' | 'ordersCount'> & { id?: string }
  ) => Promise<void>;
  toggleComboActive: (comboId: string) => Promise<void>;
  deleteCombo: (comboId: string) => Promise<void>;

  addRecommendationRule: (rule: RecommendationRule) => Promise<void>;
  removeRecommendationRule: (
    dishId: string,
    recommendedDishId: string
  ) => Promise<void>;

  updateReservationStatus: (
    resId: string,
    status: ReservationStatus
  ) => Promise<void>;
  replyToReview: (reviewId: string, reply: string) => Promise<void>;
  toggleFeatureReview: (reviewId: string) => Promise<void>;
  updateRestaurantSettings: (
    settings: Partial<RestaurantSettings>
  ) => Promise<void>;
  resetTransactions: () => Promise<void>;
}

const MenuPulseContext = createContext<MenuPulseContextValue | null>(null);

export function MenuPulseProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<MenuPulseState>(EMPTY_MENUPULSE_STATE);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTable, setActiveTable] = useState<string>('4');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshState = useCallback(async () => {
    try {
      if (ownerAuth.isAuthenticated()) {
        try {
          const adminData = await apiClient.get<
            Omit<MenuPulseState, 'tables'>
          >('/api/admin/state');
          const tableCount = adminData.restaurant.tableCount || 15;
          setState({
            ...adminData,
            tables: Array.from({ length: tableCount }, (_, i) => ({
              id: `table-${i + 1}`,
              tableNumber: i + 1,
              label: `Table ${String(i + 1).padStart(2, '0')}`,
              capacity: i + 1 >= 12 ? 6 : 4,
            })),
          });
          setLoading(false);
          return;
        } catch {
          // Token expired or invalid: clear stale session and fall back to public fetch
          ownerAuth.logout();
        }
      }

      const pub = await apiClient.get<
        Pick<
          MenuPulseState,
          | 'restaurant'
          | 'networkOrigin'
          | 'tables'
          | 'categories'
          | 'dishes'
          | 'combos'
          | 'recommendations'
          | 'reviews'
        >
      >('/api/public/state');

      let tableOrders: Order[] = [];
      if (activeTable) {
        try {
          const ordRes = await apiClient.get<{ orders: Order[] }>(
            `/api/orders/table/${encodeURIComponent(activeTable)}`
          );
          tableOrders = ordRes.orders;
        } catch {
          tableOrders = [];
        }
      }

      setState((prev) => ({
        ...prev,
        ...pub,
        orders: tableOrders,
      }));
    } catch {
      // Keep current state if transient error
    } finally {
      setLoading(false);
    }
  }, [activeTable]);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  // Real-time Server-Sent Events (SSE) subscription — visibility-aware so hidden tabs don't exhaust HTTP/1.1 connection limits
  useEffect(() => {
    let evtSource: EventSource | null = null;
    let channel: BroadcastChannel | null = null;

    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('menupulse_sync');
      channel.onmessage = () => {
        refreshState();
      };
    }

    const connect = () => {
      if (evtSource || document.visibilityState === 'hidden') return;
      evtSource = new EventSource('/api/events');
      evtSource.addEventListener('sync', () => {
        refreshState();
        channel?.postMessage('sync');
      });
    };

    const disconnect = () => {
      if (evtSource) {
        evtSource.close();
        evtSource = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        disconnect();
      } else {
        refreshState();
        connect();
      }
    };

    connect();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      disconnect();
      channel?.close();
    };
  }, [refreshState]);

  const addDishToCart: MenuPulseContextValue['addDishToCart'] = ({
    dish,
    quantity,
    selectedCustomisations,
    specialInstructions,
  }) => {
    if (!dish.available) {
      pushToast({
        title: `${dish.name} is currently unavailable`,
        tone: 'warning',
      });
      return;
    }

    const customKey = selectedCustomisations
      .map((c) => c.optionId)
      .sort()
      .join('|');
    const cleanNote = (specialInstructions || '').trim();
    const matchKey = `dish:${dish.id}:${customKey}:${cleanNote}`;

    setCart((prev) => {
      const existing = prev.find((item) => item.cartItemId === matchKey);
      if (existing) {
        return prev.map((item) =>
          item.cartItemId === matchKey
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          cartItemId: matchKey,
          type: 'dish',
          dishId: dish.id,
          name: dish.name,
          image: dish.image,
          basePrice: dish.price,
          quantity,
          selectedCustomisations,
          specialInstructions: cleanNote || undefined,
          dietary: dish.dietary,
        },
      ];
    });

    pushToast({
      title: `Added ${quantity} × ${dish.name}`,
      description: 'Review your cart or add smart pairings.',
      tone: 'success',
    });
  };

  const addComboToCart = (combo: ComboPackage, quantity = 1) => {
    const comboDishes = combo.dishIds
      .map((id) => state.dishes.find((d) => d.id === id))
      .filter((d): d is Dish => Boolean(d));

    if (comboDishes.some((d) => !d.available)) {
      pushToast({
        title: `${combo.name} has an unavailable dish right now`,
        tone: 'warning',
      });
      return;
    }

    const primaryImage = comboDishes[0]?.image || '/images/chicken-burger.jpg';
    const matchKey = `combo:${combo.id}`;

    setCart((prev) => {
      const existing = prev.find((item) => item.cartItemId === matchKey);
      if (existing) {
        return prev.map((item) =>
          item.cartItemId === matchKey
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          cartItemId: matchKey,
          type: 'combo',
          comboId: combo.id,
          name: combo.name,
          image: primaryImage,
          basePrice: combo.comboPrice,
          quantity,
          selectedCustomisations: [],
          comboDishNames: comboDishes.map((d) => d.name),
        },
      ];
    });

    pushToast({
      title: `Added ${combo.name}`,
      description: combo.tagline,
      tone: 'success',
    });
  };

  const updateCartQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartItemId === cartItemId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const clearCart = () => setCart([]);

  const cartTotals = useMemo(() => {
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cart.reduce((sum, item) => {
      const extras = item.selectedCustomisations.reduce(
        (s, c) => s + c.priceDelta,
        0
      );
      return sum + (item.basePrice + extras) * item.quantity;
    }, 0);
    const taxAmount = Math.round(
      (subtotal * state.restaurant.taxRatePercent) / 100
    );
    const serviceFee = Math.round(
      (subtotal * state.restaurant.serviceChargePercent) / 100
    );
    const totalAmount = subtotal + taxAmount + serviceFee;
    return { itemCount, subtotal, taxAmount, serviceFee, totalAmount };
  }, [cart, state.restaurant.taxRatePercent, state.restaurant.serviceChargePercent]);

  const placeOrder: MenuPulseContextValue['placeOrder'] = async ({
    customerName,
    customerPhone,
    tableNumber,
    orderType = 'dine_in',
    paymentMethod,
    paymentStatus,
    transactionRef,
    notes,
  }) => {
    const res = await apiClient.post<{ order: Order }>('/api/orders', {
      tableNumber: tableNumber || activeTable || 'Takeaway',
      orderType,
      customerName: customerName.trim() || 'Guest Diner',
      customerPhone: customerPhone.trim(),
      items: cart,
      paymentMethod,
      paymentStatus,
      transactionRef,
      notes,
    });

    setCart([]);
    await refreshState();
    pushToast({
      title: `Order ${res.order.orderNumber} submitted to POS`,
      description: `Table ${res.order.tableNumber} · Waiting for staff confirmation.`,
      tone: 'success',
    });
    return res.order;
  };

  const createPosOrder: MenuPulseContextValue['createPosOrder'] = async ({
    tableNumber,
    orderType,
    customerName,
    customerPhone,
    items,
    paymentMethod,
    paymentStatus,
    notes,
    autoAccept = true,
  }) => {
    const res = await apiClient.post<{ order: Order }>('/api/admin/orders', {
      tableNumber,
      orderType,
      customerName,
      customerPhone,
      items,
      paymentMethod,
      paymentStatus,
      notes,
      autoAccept,
    });
    await refreshState();
    pushToast({
      title: `POS Order ${res.order.orderNumber} created`,
      description: res.order.kotNumber
        ? `Sent to Kitchen (${res.order.kotNumber})`
        : 'Saved in POS queue.',
      tone: 'success',
    });
    return res.order;
  };

  const createReservation: MenuPulseContextValue['createReservation'] = async (
    params
  ) => {
    const res = await apiClient.post<{ reservation: Reservation }>(
      '/api/reservations',
      params
    );
    await refreshState();
    pushToast({
      title: `Table reserved (${res.reservation.code})`,
      description: `${res.reservation.partySize} guests · ${res.reservation.date} at ${res.reservation.timeSlot}`,
      tone: 'success',
    });
    return res.reservation;
  };

  const submitReview: MenuPulseContextValue['submitReview'] = async (params) => {
    const res = await apiClient.post<{ review: CustomerReview }>(
      '/api/reviews',
      params
    );
    await refreshState();
    pushToast({
      title: 'Thank you for your feedback!',
      description: 'Your review has been saved.',
      tone: 'success',
    });
    return res.review;
  };

  const getRecommendationsForDish = (dishId: string) => {
    const rules = state.recommendations
      .filter((r) => r.dishId === dishId)
      .sort((a, b) => a.priority - b.priority);

    const mapped = rules
      .map((rule) => {
        const dish = state.dishes.find((d) => d.id === rule.recommendedDishId);
        return dish ? { dish, label: rule.label } : null;
      })
      .filter((x): x is { dish: Dish; label: RecommendationLabel } =>
        Boolean(x && x.dish.available)
      );

    if (mapped.length > 0) return mapped.slice(0, 3);

    const source = state.dishes.find((d) => d.id === dishId);
    const fallbacks = state.dishes
      .filter(
        (d) =>
          d.id !== dishId &&
          d.available &&
          d.categoryId !== source?.categoryId
      )
      .slice(0, 3);

    const fallbackLabels: RecommendationLabel[] = [
      'Frequently ordered together',
      'Perfect pairing',
      'Customers also enjoy',
    ];
    return fallbacks.map((dish, idx) => ({
      dish,
      label: fallbackLabels[idx % fallbackLabels.length],
    }));
  };

  const getCombosContainingDish = (dishId: string) => {
    return state.combos.filter((combo) => {
      if (!combo.active || !combo.dishIds.includes(dishId)) return false;
      return combo.dishIds.every((id) =>
        state.dishes.some((d) => d.id === id && d.available)
      );
    });
  };

  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    reason?: string
  ) => {
    const res = await apiClient.patch<{ order: Order }>(
      `/api/admin/orders/${orderId}/status`,
      { status, reason }
    );
    await refreshState();
    pushToast({
      title: `Order ${res.order.orderNumber} → ${status.toUpperCase()}`,
      description:
        status === 'accepted' && res.order.kotNumber
          ? `Generated Kitchen Ticket ${res.order.kotNumber}`
          : undefined,
      tone: status === 'rejected' || status === 'cancelled' ? 'warning' : 'success',
    });
  };

  const applyOrderDiscount = async (
    orderId: string,
    discountAmount: number,
    discountReason: string
  ) => {
    await apiClient.patch(`/api/admin/orders/${orderId}/discount`, {
      discountAmount,
      discountReason,
    });
    await refreshState();
    pushToast({ title: 'Discount applied & bill recalculated', tone: 'success' });
  };

  const recordOrderPayment: MenuPulseContextValue['recordOrderPayment'] =
    async ({ orderId, method, paymentStatus, referenceId }) => {
      await apiClient.post(`/api/admin/orders/${orderId}/payment`, {
        method,
        paymentStatus,
        referenceId,
      });
      await refreshState();
      pushToast({
        title: `Payment status updated to ${paymentStatus.toUpperCase()}`,
        tone: 'success',
      });
    };

  const toggleDishAvailability = async (dishId: string) => {
    await apiClient.patch(`/api/admin/dishes/${dishId}/availability`, {});
    await refreshState();
  };

  const updateDishStockStatus = async (
    dishId: string,
    stockStatus: Dish['stockStatus']
  ) => {
    await apiClient.patch(`/api/admin/dishes/${dishId}/availability`, {
      stockStatus,
      available: stockStatus !== 'out_of_stock',
    });
    await refreshState();
  };

  const upsertDish: MenuPulseContextValue['upsertDish'] = async (dishInput) => {
    await apiClient.post('/api/admin/dishes', dishInput);
    await refreshState();
    pushToast({
      title: dishInput.id ? 'Dish updated' : 'New dish added to menu',
      tone: 'success',
    });
  };

  const deleteDish = async (dishId: string) => {
    await apiClient.del(`/api/admin/dishes/${dishId}`);
    await refreshState();
    pushToast({ title: 'Dish removed from menu', tone: 'info' });
  };

  const upsertCategory: MenuPulseContextValue['upsertCategory'] = async (
    catInput
  ) => {
    await apiClient.post('/api/admin/categories', catInput);
    await refreshState();
  };

  const toggleCategoryVisibility = async (catId: string) => {
    await apiClient.patch(`/api/admin/categories/${catId}/visibility`, {});
    await refreshState();
  };

  const upsertCombo: MenuPulseContextValue['upsertCombo'] = async (
    comboInput
  ) => {
    await apiClient.post('/api/admin/combos', comboInput);
    await refreshState();
    pushToast({
      title: comboInput.id ? 'Combo updated' : 'Smart combo created',
      tone: 'success',
    });
  };

  const toggleComboActive = async (comboId: string) => {
    await apiClient.patch(`/api/admin/combos/${comboId}/toggle`, {});
    await refreshState();
  };

  const deleteCombo = async (comboId: string) => {
    await apiClient.del(`/api/admin/combos/${comboId}`);
    await refreshState();
  };

  const addRecommendationRule = async (rule: RecommendationRule) => {
    await apiClient.post('/api/admin/recommendations', rule);
    await refreshState();
    pushToast({ title: 'Recommendation pairing saved', tone: 'success' });
  };

  const removeRecommendationRule = async (
    dishId: string,
    recommendedDishId: string
  ) => {
    await apiClient.del('/api/admin/recommendations', {
      dishId,
      recommendedDishId,
    });
    await refreshState();
  };

  const updateReservationStatus = async (
    resId: string,
    status: ReservationStatus
  ) => {
    await apiClient.patch(`/api/admin/reservations/${resId}`, { status });
    await refreshState();
  };

  const replyToReview = async (reviewId: string, reply: string) => {
    await apiClient.patch(`/api/admin/reviews/${reviewId}`, {
      ownerReply: reply,
    });
    await refreshState();
    pushToast({ title: 'Reply posted', tone: 'success' });
  };

  const toggleFeatureReview = async (reviewId: string) => {
    const rev = state.reviews.find((r) => r.id === reviewId);
    await apiClient.patch(`/api/admin/reviews/${reviewId}`, {
      featured: !rev?.featured,
    });
    await refreshState();
  };

  const updateRestaurantSettings = async (
    settings: Partial<RestaurantSettings>
  ) => {
    await apiClient.patch('/api/admin/settings', settings);
    await refreshState();
    pushToast({ title: 'Restaurant settings saved', tone: 'success' });
  };

  const resetTransactions = async () => {
    await apiClient.post('/api/admin/reset-transactions', {});
    await refreshState();
    pushToast({
      title: 'All transactions cleared to ₹0 / 0 orders',
      tone: 'info',
    });
  };

  return (
    <MenuPulseContext.Provider
      value={{
        state,
        loading,
        cart,
        activeTable,
        setActiveTable,
        refreshState,
        toasts,
        pushToast,
        dismissToast,
        addDishToCart,
        addComboToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartTotals,
        placeOrder,
        createReservation,
        submitReview,
        getRecommendationsForDish,
        getCombosContainingDish,
        createPosOrder,
        updateOrderStatus,
        applyOrderDiscount,
        recordOrderPayment,
        toggleDishAvailability,
        updateDishStockStatus,
        upsertDish,
        deleteDish,
        upsertCategory,
        toggleCategoryVisibility,
        upsertCombo,
        toggleComboActive,
        deleteCombo,
        addRecommendationRule,
        removeRecommendationRule,
        updateReservationStatus,
        replyToReview,
        toggleFeatureReview,
        updateRestaurantSettings,
        resetTransactions,
      }}
    >
      {children}
    </MenuPulseContext.Provider>
  );
}

export function useMenuPulse(): MenuPulseContextValue {
  const ctx = useContext(MenuPulseContext);
  if (!ctx) {
    throw new Error('useMenuPulse must be used within MenuPulseProvider');
  }
  return ctx;
}
