import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  TrendingUp,
  ShoppingBag,
  IndianRupee,
  Clock,
  Layers,
  Sparkles,
  Search,
  Receipt,
  QrCode,
  CheckCircle2,
  ChefHat,
} from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import {
  formatCurrency,
  formatRelativeTime,
  formatTimeShort,
} from '../../utils/formatters';
import { Order, OrderStatus } from '../../types/menuPulse';
import { BillReceiptModal } from '../shared/BillReceiptModal';

const STATUS_BADGE: Record<OrderStatus, string> = {
  new: 'bg-[#F47745] text-[#FFFDF8] border-[#F47745]',
  accepted: 'bg-[#FAF1D2] text-[#203D32] border-[#F2D98C]',
  preparing: 'bg-[#F47745]/15 text-[#DC5D2B] border-[#F47745]/30',
  ready: 'bg-[#E5ECE0] text-[#203D32] border-[#B8C6A4]',
  served: 'bg-[#B8C6A4]/50 text-[#203D32] border-[#B8C6A4]',
  completed: 'bg-[#203D32] text-[#F8F6F0] border-[#203D32]',
  rejected: 'bg-[#F1EDE2] text-[#DC5D2B] border-[#F47745]/30',
  cancelled: 'bg-[#F1EDE2] text-[#5C635A] border-[#203D32]/15',
};

export function DashboardOverview({
  onNavigateTab,
}: {
  onNavigateTab: (tab: string) => void;
}) {
  const { state, updateOrderStatus } = useMenuPulse();
  const [billOrder, setBillOrder] = useState<Order | null>(null);
  const currency = state.restaurant.currencySymbol;
  const { metrics } = state;

  const popularDishes = useMemo(
    () =>
      [...state.dishes]
        .filter((d) => d.ordersCount > 0)
        .sort((a, b) => b.ordersCount - a.ordersCount)
        .slice(0, 5),
    [state.dishes]
  );

  const topCombos = useMemo(
    () =>
      [...state.combos]
        .filter((c) => c.ordersCount > 0)
        .sort((a, b) => b.ordersCount - a.ordersCount)
        .slice(0, 3),
    [state.combos]
  );

  const recentOrders = state.orders.slice(0, 5);
  const vegCount = state.dishes.filter((d) => d.dietary === 'veg').length;
  const vegShare = Math.round(
    (vegCount / Math.max(1, state.dishes.length)) * 100
  );

  return (
    <div className="space-y-6">
      {/* Welcoming Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#203D32]">
            Good Morning! Here’s your restaurant overview.
          </h1>
          <p className="text-sm text-[#5C635A] mt-1">
            Live SQLite metrics for {state.restaurant.name} ·{' '}
            {metrics.activeOrders} active order
            {metrics.activeOrders === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] text-[#203D32] px-4 py-2.5 text-xs font-semibold hover:bg-[#F1EDE2]"
          >
            <QrCode className="h-3.5 w-3.5 text-[#F47745]" />
            Table QRs (1–{state.restaurant.tableCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('pos')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#203D32] text-[#F8F6F0] px-4 py-2.5 text-xs font-semibold hover:bg-[#2D5244]"
          >
            Open POS Terminal
          </button>
        </div>
      </div>

      {/* 5 Core Initial-Zero Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: "Today's Revenue",
            value: formatCurrency(metrics.todayRevenue, currency),
            sub: `${formatCurrency(metrics.paidRevenue, currency)} paid`,
            icon: IndianRupee,
            tone: 'bg-[#E5ECE0] text-[#203D32]',
          },
          {
            label: 'Total Orders',
            value: String(metrics.totalOrders),
            sub: `Avg ${formatCurrency(metrics.averageOrderValue, currency)}`,
            icon: ShoppingBag,
            tone: 'bg-[#FAF1D2] text-[#203D32]',
          },
          {
            label: 'Active Orders',
            value: String(metrics.activeOrders),
            sub: 'In POS / Kitchen',
            icon: TrendingUp,
            tone: 'bg-[#F47745]/15 text-[#DC5D2B]',
          },
          {
            label: 'Pending Orders',
            value: String(metrics.pendingOrders),
            sub: 'Awaiting POS accept',
            icon: Clock,
            tone: 'bg-[#FAF1D2] text-[#203D32]',
          },
          {
            label: 'Completed Orders',
            value: String(metrics.completedOrders),
            sub: 'Served & settled',
            icon: CheckCircle2,
            tone: 'bg-[#E5ECE0] text-[#203D32]',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5C635A]">
                  {kpi.label}
                </span>
                <span
                  className={`h-8 w-8 rounded-xl flex items-center justify-center ${kpi.tone}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="font-mono text-2xl font-bold text-[#203D32] mt-3">
                {kpi.value}
              </p>
              <p className="text-[11px] text-[#5C635A] mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Revenue Overview + Popular Dishes */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 min-w-0 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
                Revenue Overview
              </h2>
              <p className="text-xs text-[#5C635A]">
                Calculated directly from live SQLite orders
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-semibold text-[#F47745] hover:underline"
            >
              Sales Reports →
            </button>
          </div>
          {metrics.dailySeries.length === 0 ? (
            <div className="h-56 rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 flex flex-col items-center justify-center text-center p-6">
              <TrendingUp className="h-8 w-8 text-[#B8C6A4] mb-2" />
              <p className="text-sm font-semibold text-[#203D32]">
                No revenue recorded yet
              </p>
              <p className="text-xs text-[#5C635A] mt-1">
                Revenue trends will populate automatically as real orders arrive.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.dailySeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(32,61,50,0.08)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 12, fill: '#5C635A' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#5C635A' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(v: number) => [
                      formatCurrency(v, currency),
                      'Revenue',
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#203D32"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#F47745', strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 min-w-0 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
              Popular Dishes
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('menu')}
              className="text-xs font-semibold text-[#203D32] hover:underline"
            >
              Manage Menu
            </button>
          </div>
          {popularDishes.length === 0 ? (
            <div className="h-56 rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 flex flex-col items-center justify-center text-center p-6">
              <ShoppingBag className="h-8 w-8 text-[#B8C6A4] mb-2" />
              <p className="text-sm font-semibold text-[#203D32]">
                No dish sales yet
              </p>
              <p className="text-xs text-[#5C635A] mt-1">
                Top-ordered dishes will rank here once guests place orders.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {popularDishes.map((dish, idx) => (
                <div
                  key={dish.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F6F0] px-3 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-[#5C635A] w-4">
                      {idx + 1}
                    </span>
                    <img
                      src={dish.image}
                      alt={dish.name}
                      className="h-10 w-10 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#203D32] truncate">
                        {dish.name}
                      </p>
                      <p className="text-[11px] text-[#5C635A]">
                        {formatCurrency(dish.price, currency)} ·{' '}
                        {dish.available ? 'Live' : 'Paused'}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#203D32] bg-[#FFFDF8] border border-[#203D32]/10 px-2.5 py-1 rounded-full shrink-0">
                    {dish.ordersCount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Frequently Ordered Combinations + Catalog Readiness */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 min-w-0 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#F47745]" />
              <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
                Ordered Combinations
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('combos')}
              className="text-xs font-semibold text-[#F47745] hover:underline"
            >
              Configure Combos
            </button>
          </div>
          {topCombos.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-6 text-center text-xs text-[#5C635A]">
              No combination packages ordered yet. {state.combos.length} active
              combos are ready on your QR menu.
            </div>
          ) : (
            <div className="space-y-3">
              {topCombos.map((combo) => (
                <div
                  key={combo.id}
                  className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#203D32]">
                      {combo.name}
                    </p>
                    <p className="text-xs text-[#5C635A] mt-0.5">
                      {combo.tagline}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-[#203D32]">
                      {formatCurrency(combo.comboPrice, currency)}
                    </span>
                    <span className="rounded-full bg-[#E5ECE0] text-[#203D32] px-2.5 py-1 font-mono text-xs font-semibold">
                      {combo.ordersCount} paired
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 min-w-0 rounded-3xl bg-[#203D32] text-[#F8F6F0] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F2D98C] uppercase tracking-[0.14em]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Menu & Kitchen Readiness</span>
            </div>
            <h2 className="font-editorial text-xl font-semibold mt-2">
              {state.dishes.filter((d) => d.available).length} of{' '}
              {state.dishes.length} Dishes Live
            </h2>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="rounded-2xl bg-[#F8F6F0]/10 p-3">
                <p className="text-xs text-[#B8C6A4]">Catalog Mix</p>
                <p className="font-semibold mt-0.5">
                  {vegShare}% Vegetarian · {state.tables.length} QR Tables Ready
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8F6F0]/10 p-3">
                <p className="text-xs text-[#B8C6A4]">Kitchen Queue</p>
                <p className="font-semibold mt-0.5">
                  {
                    state.kitchenTickets.filter((kt) => kt.status !== 'served')
                      .length
                  }{' '}
                  active KOTs in Kitchen Display
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
            Recent Orders
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="text-xs font-semibold text-[#203D32] hover:underline"
          >
            View All Orders →
          </button>
        </div>

        {recentOrders.length === 0 ? (
          <div className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-10 text-center">
            <ChefHat className="h-8 w-8 text-[#B8C6A4] mx-auto mb-2" />
            <p className="text-sm font-semibold text-[#203D32]">
              No orders yet. New customer orders will appear here.
            </p>
            <p className="text-xs text-[#5C635A] mt-1">
              Scan a table QR code or create a ticket in the POS Terminal to
              test the full order workflow.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Compact Cards (prevents 320px horizontal table overflow) */}
            <div className="sm:hidden space-y-3">
              {recentOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-[#203D32]">
                      {ord.orderNumber} · T{ord.tableNumber}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${STATUS_BADGE[ord.status]}`}
                    >
                      {ord.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#252824]">
                    {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-sm font-bold text-[#203D32]">
                      {formatCurrency(ord.totalAmount, currency)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {ord.status === 'new' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'accepted')}
                          className="rounded-lg bg-[#203D32] text-[#F8F6F0] px-2.5 py-1 text-xs font-semibold"
                        >
                          Accept
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setBillOrder(ord)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#203D32]/15 bg-[#FFFDF8] px-2.5 py-1 text-xs font-semibold text-[#203D32]"
                      >
                        <Receipt className="h-3 w-3" />
                        Bill
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#203D32]/10 text-xs text-[#5C635A]">
                    <th className="pb-3 font-medium">Order ID</th>
                    <th className="pb-3 font-medium">Items</th>
                    <th className="pb-3 font-medium">Amount</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Time</th>
                    <th className="pb-3 font-medium text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#203D32]/8">
                  {recentOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-3.5 pr-3">
                        <span className="font-mono font-semibold text-[#203D32]">
                          {ord.orderNumber}
                        </span>
                        <span className="block text-[11px] text-[#5C635A]">
                          Table {ord.tableNumber} · {ord.customerName}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3 max-w-xs">
                        <p className="text-xs text-[#252824] truncate">
                          {ord.items
                            .map((i) => `${i.quantity}× ${i.name}`)
                            .join(', ')}
                        </p>
                      </td>
                      <td className="py-3.5 pr-3 font-mono font-semibold text-[#203D32]">
                        {formatCurrency(ord.totalAmount, currency)}
                      </td>
                      <td className="py-3.5 pr-3">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[ord.status]}`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3 text-xs text-[#5C635A] whitespace-nowrap">
                        {formatTimeShort(ord.createdAt)} (
                        {formatRelativeTime(ord.createdAt)})
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {ord.status === 'new' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateOrderStatus(ord.id, 'accepted')
                              }
                              className="rounded-lg bg-[#203D32] text-[#F8F6F0] px-2.5 py-1 text-xs font-semibold"
                            >
                              Accept & KOT
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setBillOrder(ord)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#203D32]/15 bg-[#F8F6F0] px-2.5 py-1 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
                          >
                            <Receipt className="h-3 w-3" />
                            Bill
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <BillReceiptModal
        order={billOrder}
        mode="owner"
        onClose={() => setBillOrder(null)}
      />
    </div>
  );
}

export function OrdersManagerPanel() {
  const { state, updateOrderStatus } = useMenuPulse();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [billOrder, setBillOrder] = useState<Order | null>(null);

  const currency = state.restaurant.currencySymbol;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((ord) => {
      if (statusFilter !== 'all' && ord.status !== statusFilter) return false;
      if (
        q &&
        !ord.orderNumber.toLowerCase().includes(q) &&
        !ord.customerName.toLowerCase().includes(q) &&
        !ord.tableNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.orders, statusFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
            All Orders History & Status
          </h1>
          <p className="text-sm text-[#5C635A]">
            Synced in real time across Customer QR Menu, POS, and Kitchen Display.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-[#5C635A] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, table, guest..."
            className="w-full rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] pl-10 pr-3 py-2 text-sm focus:outline-none focus:border-[#203D32]"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          'all',
          'new',
          'accepted',
          'preparing',
          'ready',
          'served',
          'completed',
          'rejected',
          'cancelled',
        ].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
              statusFilter === st
                ? 'bg-[#203D32] text-[#F8F6F0]'
                : 'bg-[#FFFDF8] border border-[#203D32]/12 text-[#5C635A]'
            }`}
          >
            {st} (
            {st === 'all'
              ? state.orders.length
              : state.orders.filter((o) => o.status === st).length}
            )
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-10 text-center text-sm text-[#5C635A]">
          No orders yet. New customer orders will appear here.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((ord) => (
            <div
              key={ord.id}
              className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#203D32]/10">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-[#203D32]">
                        {ord.orderNumber}
                      </span>
                      <span className="rounded-full bg-[#FAF1D2] px-2.5 py-0.5 text-xs font-semibold text-[#203D32]">
                        Table {ord.tableNumber}
                      </span>
                      {ord.kotNumber && (
                        <span className="font-mono text-[11px] bg-[#E5ECE0] text-[#203D32] px-2 py-0.5 rounded-full">
                          {ord.kotNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5C635A] mt-1">
                      {ord.customerName} · {formatRelativeTime(ord.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[ord.status]}`}
                  >
                    {ord.status}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 text-sm">
                  {ord.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span className="text-[#252824]">
                        {item.quantity} × {item.name}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#203D32]">
                        {formatCurrency(item.totalPrice, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#203D32]/10 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-base font-bold text-[#203D32]">
                    {formatCurrency(ord.totalAmount, currency)}
                  </span>
                  <span className="ml-2 text-[11px] uppercase font-semibold text-[#5C635A]">
                    {ord.paymentStatus}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setBillOrder(ord)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-1.5 text-xs font-semibold text-[#203D32]"
                  >
                    <Receipt className="h-3.5 w-3.5 text-[#F47745]" />
                    Generate Bill
                  </button>
                  {ord.status === 'new' && (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(ord.id, 'accepted')}
                      className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-3 py-1.5 text-xs font-semibold"
                    >
                      Accept & KOT
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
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
