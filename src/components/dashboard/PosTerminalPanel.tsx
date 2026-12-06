import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Receipt,
  Plus,
  Minus,
  Percent,
  CreditCard,
  Banknote,
  QrCode,
  ChefHat,
  Utensils,
} from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import {
  CartItem,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from '../../types/menuPulse';
import { formatCurrency, formatRelativeTime } from '../../utils/formatters';
import { BillReceiptModal } from '../shared/BillReceiptModal';

const ORDER_STATUS_PILL: Record<OrderStatus, string> = {
  new: 'bg-[#F47745] text-[#FFFDF8]',
  accepted: 'bg-[#FAF1D2] text-[#203D32]',
  preparing: 'bg-[#F2D98C] text-[#203D32]',
  ready: 'bg-[#E5ECE0] text-[#203D32]',
  served: 'bg-[#B8C6A4]/50 text-[#203D32]',
  completed: 'bg-[#203D32] text-[#F8F6F0]',
  rejected: 'bg-[#F1EDE2] text-[#DC5D2B]',
  cancelled: 'bg-[#F1EDE2] text-[#5C635A]',
};

const PAYMENT_STATUS_PILL: Record<PaymentStatus, string> = {
  unpaid: 'bg-[#F47745]/15 text-[#DC5D2B]',
  pending: 'bg-[#FAF1D2] text-[#203D32]',
  paid: 'bg-[#E5ECE0] text-[#203D32]',
  refunded: 'bg-[#F1EDE2] text-[#5C635A]',
};

export function PosTerminalPanel() {
  const {
    state,
    createPosOrder,
    updateOrderStatus,
    applyOrderDiscount,
    recordOrderPayment,
  } = useMenuPulse();

  const [viewMode, setViewMode] = useState<'tables' | 'new_order'>('tables');
  const [selectedTableFilter, setSelectedTableFilter] = useState<string>('all');
  const [billOrder, setBillOrder] = useState<Order | null>(null);

  // Reject / Cancel modal state
  const [rejectTarget, setRejectTarget] = useState<{
    order: Order;
    action: 'rejected' | 'cancelled';
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Discount modal state
  const [discountTarget, setDiscountTarget] = useState<Order | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountReason, setDiscountReason] = useState('Loyalty / Courtesy');

  // New POS Order Builder state
  const [posTable, setPosTable] = useState('1');
  const [posOrderType, setPosOrderType] = useState<OrderType>('dine_in');
  const [posGuestName, setPosGuestName] = useState('');
  const [posItems, setPosItems] = useState<CartItem[]>([]);
  const [posNotes, setPosNotes] = useState('');

  const currency = state.restaurant.currencySymbol;

  const activeTableOrders = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of state.orders) {
      if (['completed', 'rejected', 'cancelled'].includes(o.status)) continue;
      const key = String(o.tableNumber);
      map.set(key, [...(map.get(key) || []), o]);
    }
    return map;
  }, [state.orders]);

  const filteredOrders = useMemo(() => {
    return state.orders.filter((o) => {
      if (selectedTableFilter === 'all') return true;
      return String(o.tableNumber) === selectedTableFilter;
    });
  }, [state.orders, selectedTableFilter]);

  const addDishToPos = (dishId: string) => {
    const dish = state.dishes.find((d) => d.id === dishId);
    if (!dish || !dish.available) return;
    setPosItems((prev) => {
      const existing = prev.find((i) => i.dishId === dish.id);
      if (existing) {
        return prev.map((i) =>
          i.dishId === dish.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          cartItemId: `pos-${dish.id}`,
          type: 'dish',
          dishId: dish.id,
          name: dish.name,
          image: dish.image,
          basePrice: dish.price,
          quantity: 1,
          selectedCustomisations: [],
        },
      ];
    });
  };

  const posSubtotal = posItems.reduce(
    (s, i) => s + i.basePrice * i.quantity,
    0
  );
  const posTax = Math.round(
    (posSubtotal * state.restaurant.taxRatePercent) / 100
  );
  const posTotal = posSubtotal + posTax;

  const handleSubmitPosOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (posItems.length === 0) return;
    await createPosOrder({
      tableNumber: posOrderType === 'dine_in' ? posTable : posOrderType,
      orderType: posOrderType,
      customerName: posGuestName || 'Walk-in Guest',
      items: posItems,
      paymentMethod: 'counter',
      paymentStatus: 'unpaid',
      notes: posNotes,
      autoAccept: true,
    });
    setPosItems([]);
    setPosGuestName('');
    setPosNotes('');
    setViewMode('tables');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
            Restaurant POS Terminal
          </h1>
          <p className="text-sm text-[#5C635A]">
            Accept incoming QR orders, generate KOTs, manage table bills,
            discounts & settlements.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('tables')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              viewMode === 'tables'
                ? 'bg-[#203D32] text-[#F8F6F0]'
                : 'text-[#5C635A] hover:text-[#203D32]'
            }`}
          >
            Tables & Live Queue ({state.orders.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('new_order')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              viewMode === 'new_order'
                ? 'bg-[#F47745] text-[#FFFDF8]'
                : 'text-[#5C635A] hover:text-[#203D32]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            New POS Order
          </button>
        </div>
      </div>

      {viewMode === 'new_order' ? (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Dish Selector */}
          <div className="lg:col-span-7 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 space-y-4">
            <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
              Select Menu Items
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {state.dishes.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  disabled={!d.available}
                  onClick={() => addDishToPos(d.id)}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#203D32]/12 bg-[#F8F6F0] p-3 text-left hover:border-[#203D32] disabled:opacity-50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={d.image}
                      alt={d.name}
                      className="h-11 w-11 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#203D32] leading-snug line-clamp-2">
                        {d.name}
                      </p>
                      <p className="font-mono text-xs text-[#5C635A] mt-0.5">
                        {formatCurrency(d.price, currency)}
                      </p>
                    </div>
                  </div>
                  <span className="h-7 w-7 rounded-lg bg-[#203D32] text-[#F2D98C] flex items-center justify-center shrink-0">
                    <Plus className="h-4 w-4" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* POS Ticket Builder */}
          <form
            onSubmit={handleSubmitPosOrder}
            className="lg:col-span-5 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-4">
              <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
                POS Order Ticket
              </h2>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'dine_in', label: 'Dine-In' },
                    { id: 'takeaway', label: 'Takeaway' },
                    { id: 'delivery', label: 'Delivery' },
                  ] as Array<{ id: OrderType; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPosOrderType(t.id)}
                    className={`rounded-xl py-2 text-xs font-semibold border ${
                      posOrderType === t.id
                        ? 'bg-[#203D32] text-[#F8F6F0] border-[#203D32]'
                        : 'bg-[#F8F6F0] text-[#5C635A] border-[#203D32]/12'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {posOrderType === 'dine_in' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#203D32] mb-1">
                      Table
                    </label>
                    <select
                      value={posTable}
                      onChange={(e) => setPosTable(e.target.value)}
                      className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
                    >
                      {state.tables.map((t) => (
                        <option key={t.id} value={String(t.tableNumber)}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className={posOrderType === 'dine_in' ? '' : 'col-span-2'}>
                  <label className="block text-xs font-semibold text-[#203D32] mb-1">
                    Guest Name
                  </label>
                  <input
                    type="text"
                    value={posGuestName}
                    onChange={(e) => setPosGuestName(e.target.value)}
                    placeholder="Walk-in Guest"
                    className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {posItems.length === 0 ? (
                <div className="rounded-2xl bg-[#F8F6F0] p-6 text-center text-xs text-[#5C635A]">
                  Select items from the left to build a POS order.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {posItems.map((it) => (
                    <div
                      key={it.cartItemId}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F6F0] px-3 py-2 text-sm"
                    >
                      <span className="font-medium text-[#203D32] truncate">
                        {it.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPosItems((prev) =>
                              prev
                                .map((p) =>
                                  p.cartItemId === it.cartItemId
                                    ? { ...p, quantity: p.quantity - 1 }
                                    : p
                                )
                                .filter((p) => p.quantity > 0)
                            )
                          }
                          className="h-6 w-6 rounded bg-[#FFFDF8] border border-[#203D32]/15 flex items-center justify-center"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="font-mono text-xs font-semibold">
                          {it.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPosItems((prev) =>
                              prev.map((p) =>
                                p.cartItemId === it.cartItemId
                                  ? { ...p, quantity: p.quantity + 1 }
                                  : p
                              )
                            )
                          }
                          className="h-6 w-6 rounded bg-[#FFFDF8] border border-[#203D32]/15 flex items-center justify-center"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={posNotes}
                onChange={(e) => setPosNotes(e.target.value)}
                placeholder="Kitchen instructions..."
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-xs"
              />
            </div>

            <div className="pt-3 border-t border-[#203D32]/10 space-y-2 text-sm">
              <div className="flex justify-between text-[#5C635A]">
                <span>Subtotal</span>
                <span className="font-mono">
                  {formatCurrency(posSubtotal, currency)}
                </span>
              </div>
              <div className="flex justify-between text-[#5C635A]">
                <span>GST ({state.restaurant.taxRatePercent}%)</span>
                <span className="font-mono">{formatCurrency(posTax, currency)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#203D32] text-base">
                <span>Total</span>
                <span className="font-mono">
                  {formatCurrency(posTotal, currency)}
                </span>
              </div>
              <button
                type="submit"
                disabled={posItems.length === 0}
                className="w-full mt-2 rounded-xl bg-[#203D32] text-[#F8F6F0] py-3 text-sm font-semibold hover:bg-[#2D5244] disabled:opacity-50"
              >
                Create Order & Send KOT to Kitchen
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* Table-Wise Status Map (Tables 1..15) */}
          <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
                Table-Wise Orders (Tables 01–{state.restaurant.tableCount})
              </h2>
              <button
                type="button"
                onClick={() => setSelectedTableFilter('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  selectedTableFilter === 'all'
                    ? 'bg-[#203D32] text-[#F8F6F0]'
                    : 'bg-[#F8F6F0] text-[#5C635A]'
                }`}
              >
                Show All Tables
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-8 gap-2.5">
              {state.tables.map((t) => {
                const key = String(t.tableNumber);
                const ordersOnTable = activeTableOrders.get(key) || [];
                const hasNew = ordersOnTable.some((o) => o.status === 'new');
                const active = selectedTableFilter === key;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setSelectedTableFilter(active ? 'all' : key)
                    }
                    className={`rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#203D32] bg-[#203D32] text-[#F8F6F0]'
                        : hasNew
                        ? 'border-[#F47745] bg-[#F47745]/10 text-[#203D32]'
                        : ordersOnTable.length > 0
                        ? 'border-[#203D32]/30 bg-[#E5ECE0]/70 text-[#203D32]'
                        : 'border-[#203D32]/10 bg-[#F8F6F0] text-[#5C635A]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold">
                        T{String(t.tableNumber).padStart(2, '0')}
                      </span>
                      {ordersOnTable.length > 0 && (
                        <span className="h-5 min-w-5 px-1 rounded-full bg-[#F47745] text-[#FFFDF8] font-mono text-[10px] font-bold flex items-center justify-center">
                          {ordersOnTable.length}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] mt-1 truncate">
                      {ordersOnTable.length > 0
                        ? formatCurrency(
                            ordersOnTable.reduce((s, o) => s + o.totalAmount, 0),
                            currency
                          )
                        : 'Free'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Incoming & Active Orders Queue */}
          {filteredOrders.length === 0 ? (
            <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-12 text-center">
              <Utensils className="h-10 w-10 text-[#B8C6A4] mx-auto mb-3" />
              <h3 className="font-editorial text-xl font-semibold text-[#203D32]">
                No orders yet
              </h3>
              <p className="text-sm text-[#5C635A] mt-1 max-w-md mx-auto">
                New customer QR orders and walk-in POS tickets will appear here
                in real time as soon as they are placed.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#203D32]/10">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-base font-bold text-[#203D32]">
                            {ord.orderNumber}
                          </span>
                          <span className="rounded-full bg-[#FAF1D2] px-2.5 py-0.5 text-xs font-semibold text-[#203D32]">
                            {ord.orderType === 'dine_in'
                              ? `Table ${ord.tableNumber}`
                              : ord.orderType.toUpperCase()}
                          </span>
                          {ord.kotNumber && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E5ECE0] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#203D32]">
                              <ChefHat className="h-3 w-3" />
                              {ord.kotNumber}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C635A] mt-1">
                          {ord.customerName} · {formatRelativeTime(ord.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${ORDER_STATUS_PILL[ord.status]}`}
                        >
                          {ord.status}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${PAYMENT_STATUS_PILL[ord.paymentStatus]}`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-sm">
                      {ord.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between gap-2">
                          <div>
                            <p className="font-medium text-[#252824]">
                              {item.quantity} × {item.name}
                            </p>
                            {item.customisationsSummary.length > 0 && (
                              <p className="text-[11px] text-[#5C635A]">
                                {item.customisationsSummary.join(' · ')}
                              </p>
                            )}
                            {item.specialInstructions && (
                              <p className="text-[11px] italic text-[#DC5D2B]">
                                Note: {item.specialInstructions}
                              </p>
                            )}
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#203D32]">
                            {formatCurrency(item.totalPrice, currency)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {ord.discountAmount > 0 && (
                      <p className="text-xs text-[#203D32] mt-2 font-medium">
                        Discount: -{formatCurrency(ord.discountAmount, currency)}{' '}
                        ({ord.discountReason || 'Applied'})
                      </p>
                    )}
                    {ord.cancellationReason && (
                      <p className="text-xs text-[#DC5D2B] mt-2">
                        Reason: {ord.cancellationReason}
                      </p>
                    )}
                  </div>

                  {/* POS Controls */}
                  <div className="pt-3 border-t border-[#203D32]/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-base font-bold text-[#203D32]">
                        {formatCurrency(ord.totalAmount, currency)}
                        <span className="ml-1.5 text-[10px] font-sans font-normal text-[#5C635A]">
                          (incl. {ord.taxRatePercent}% GST)
                        </span>
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDiscountTarget(ord);
                            setDiscountAmount(ord.discountAmount || 0);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#203D32]/15 px-2.5 py-1 text-xs font-medium text-[#203D32] hover:bg-[#F1EDE2]"
                        >
                          <Percent className="h-3 w-3" />
                          Discount
                        </button>
                        <button
                          type="button"
                          onClick={() => setBillOrder(ord)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#203D32]/15 bg-[#F8F6F0] px-2.5 py-1 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
                        >
                          <Receipt className="h-3 w-3 text-[#F47745]" />
                          Bill
                        </button>
                      </div>
                    </div>

                    {/* Workflow Status & Payment Settlement Buttons */}
                    <div className="flex flex-wrap gap-1.5">
                      {ord.status === 'new' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(ord.id, 'accepted')}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#203D32] text-[#F8F6F0] px-3 py-1.5 text-xs font-semibold hover:bg-[#2D5244]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#F2D98C]" />
                            Accept & Generate KOT
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget({ order: ord, action: 'rejected' });
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#DC5D2B]/30 px-3 py-1.5 text-xs font-semibold text-[#DC5D2B]"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </>
                      )}

                      {ord.status === 'ready' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'served')}
                          className="rounded-xl bg-[#E5ECE0] text-[#203D32] px-3 py-1.5 text-xs font-semibold"
                        >
                          Mark Served
                        </button>
                      )}

                      {(ord.status === 'served' || ord.status === 'ready') &&
                        ord.paymentStatus === 'paid' && (
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(ord.id, 'completed')}
                            className="rounded-xl bg-[#203D32] text-[#F2D98C] px-3 py-1.5 text-xs font-semibold"
                          >
                            Complete Order
                          </button>
                        )}

                      {ord.paymentStatus !== 'paid' &&
                        !['rejected', 'cancelled'].includes(ord.status) && (
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                { method: 'cash', label: 'Cash Paid', icon: Banknote },
                                { method: 'upi', label: 'UPI Paid', icon: QrCode },
                                { method: 'card', label: 'Card Paid', icon: CreditCard },
                              ] as Array<{
                                method: PaymentMethod;
                                label: string;
                                icon: React.ComponentType<{ className?: string }>;
                              }>
                            ).map((p) => {
                              const Icon = p.icon;
                              return (
                                <button
                                  key={p.method}
                                  type="button"
                                  onClick={() =>
                                    recordOrderPayment({
                                      orderId: ord.id,
                                      method: p.method,
                                      paymentStatus: 'paid',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-xl bg-[#F47745] text-[#FFFDF8] px-2.5 py-1.5 text-xs font-semibold hover:bg-[#DC5D2B]"
                                >
                                  <Icon className="h-3 w-3" />
                                  {p.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                      {ord.paymentStatus === 'paid' && (
                        <button
                          type="button"
                          onClick={() =>
                            recordOrderPayment({
                              orderId: ord.id,
                              method: ord.paymentMethod,
                              paymentStatus: 'refunded',
                            })
                          }
                          className="rounded-xl border border-[#203D32]/15 px-2.5 py-1.5 text-xs text-[#5C635A]"
                        >
                          Refund
                        </button>
                      )}

                      {!['completed', 'rejected', 'cancelled'].includes(
                        ord.status
                      ) &&
                        ord.status !== 'new' && (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget({ order: ord, action: 'cancelled' });
                              setRejectReason('');
                            }}
                            className="rounded-xl border border-[#203D32]/15 px-2.5 py-1.5 text-xs text-[#5C635A] hover:text-[#DC5D2B]"
                          >
                            Cancel
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Reject / Cancel Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#252824]/45">
          <div className="w-full max-w-md rounded-3xl bg-[#FFFDF8] border border-[#203D32]/15 p-6 shadow-xl space-y-4">
            <h3 className="font-editorial text-lg font-semibold text-[#203D32]">
              {rejectTarget.action === 'rejected'
                ? `Reject ${rejectTarget.order.orderNumber}`
                : `Cancel ${rejectTarget.order.orderNumber}`}
            </h3>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reason (e.g., Out of ingredient, Guest requested)..."
              className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-[#203D32]/15 px-4 py-2 text-xs font-semibold"
              >
                Back
              </button>
              <button
                type="button"
                onClick={async () => {
                  await updateOrderStatus(
                    rejectTarget.order.id,
                    rejectTarget.action,
                    rejectReason || 'Staff cancelled'
                  );
                  setRejectTarget(null);
                }}
                className="rounded-xl bg-[#DC5D2B] text-[#FFFDF8] px-4 py-2 text-xs font-semibold"
              >
                Confirm {rejectTarget.action === 'rejected' ? 'Reject' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discount Modal */}
      {discountTarget && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#252824]/45">
          <div className="w-full max-w-md rounded-3xl bg-[#FFFDF8] border border-[#203D32]/15 p-6 shadow-xl space-y-4">
            <h3 className="font-editorial text-lg font-semibold text-[#203D32]">
              Apply Discount — {discountTarget.orderNumber}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1">
                Discount Amount ({currency})
              </label>
              <input
                type="number"
                min={0}
                max={discountTarget.subtotal}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1">
                Reason
              </label>
              <input
                type="text"
                value={discountReason}
                onChange={(e) => setDiscountReason(e.target.value)}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDiscountTarget(null)}
                className="rounded-xl border border-[#203D32]/15 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await applyOrderDiscount(
                    discountTarget.id,
                    discountAmount,
                    discountReason
                  );
                  setDiscountTarget(null);
                }}
                className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-4 py-2 text-xs font-semibold"
              >
                Apply & Recalculate
              </button>
            </div>
          </div>
        </div>
      )}

      <BillReceiptModal
        order={billOrder}
        mode="owner"
        onClose={() => setBillOrder(null)}
      />
    </div>
  );
}
