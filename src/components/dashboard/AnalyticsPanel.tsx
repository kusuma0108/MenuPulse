import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency } from '../../utils/formatters';

const CHART_COLORS = ['#203D32', '#F47745', '#B8C6A4', '#F2D98C', '#466D5E'];

export function AnalyticsPanel() {
  const { state } = useMenuPulse();
  const currency = state.restaurant.currencySymbol;
  const { metrics } = state;

  const validOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => o.status !== 'cancelled' && o.status !== 'rejected'
      ),
    [state.orders]
  );

  const bestSelling = useMemo(
    () =>
      [...state.dishes]
        .filter((d) => d.ordersCount > 0)
        .sort((a, b) => b.ordersCount - a.ordersCount)
        .slice(0, 5),
    [state.dishes]
  );

  const categoryBreakdown = useMemo(() => {
    return state.categories.map((cat) => {
      const count = state.dishes
        .filter((d) => d.categoryId === cat.id)
        .reduce((s, d) => s + d.ordersCount, 0);
      return { name: cat.name, orders: count };
    });
  }, [state.categories, state.dishes]);

  const paymentBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      paid: 0,
      pending: 0,
      unpaid: 0,
      refunded: 0,
    };
    validOrders.forEach((o) => {
      counts[o.paymentStatus] = (counts[o.paymentStatus] || 0) + 1;
    });
    return Object.entries(counts)
      .filter(([, val]) => val > 0)
      .map(([name, value]) => ({ name: name.toUpperCase(), value }));
  }, [validOrders]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Daily Sales Reports & Analytics
        </h1>
        <p className="text-sm text-[#5C635A]">
          All revenue, order counts, and dish rankings are calculated directly
          from SQLite transactions.
        </p>
      </div>

      {/* Top Real KPI Strip */}
      <div className="grid sm:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
          <p className="text-xs text-[#5C635A]">Total Revenue</p>
          <p className="font-mono text-2xl font-bold text-[#203D32] mt-1">
            {formatCurrency(metrics.totalRevenue, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
          <p className="text-xs text-[#5C635A]">Collected (Paid)</p>
          <p className="font-mono text-2xl font-bold text-[#203D32] mt-1">
            {formatCurrency(metrics.paidRevenue, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
          <p className="text-xs text-[#5C635A]">Valid Orders</p>
          <p className="font-mono text-2xl font-bold text-[#203D32] mt-1">
            {metrics.totalOrders}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
          <p className="text-xs text-[#5C635A]">Average Order Value</p>
          <p className="font-mono text-2xl font-bold text-[#203D32] mt-1">
            {formatCurrency(metrics.averageOrderValue, currency)}
          </p>
        </div>
      </div>

      {validOrders.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-12 text-center">
          <BarChart3 className="h-10 w-10 text-[#B8C6A4] mx-auto mb-3" />
          <h3 className="font-editorial text-xl font-semibold text-[#203D32]">
            No sales data yet
          </h3>
          <p className="text-sm text-[#5C635A] mt-1 max-w-md mx-auto">
            Sales charts, category distributions, and top-selling item reports
            will automatically appear once orders are recorded.
          </p>
        </div>
      ) : (
        <>
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
              <h2 className="font-editorial text-lg font-semibold text-[#203D32] mb-4">
                Daily Revenue
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={metrics.dailySeries}>
                    <defs>
                      <linearGradient id="anaRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#203D32" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#203D32" stopOpacity={0} />
                      </linearGradient>
                    </defs>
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
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#203D32"
                      strokeWidth={2.5}
                      fill="url(#anaRev)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
              <h2 className="font-editorial text-lg font-semibold text-[#203D32] mb-3">
                Payment Status Breakdown
              </h2>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={42}
                      outerRadius={72}
                      paddingAngle={4}
                    >
                      {paymentBreakdown.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-3 text-xs">
                {paymentBreakdown.map((c, idx) => (
                  <span
                    key={c.name}
                    className="inline-flex items-center gap-1.5 text-[#5C635A]"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor:
                          CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                    {c.name} ({c.value})
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
              <h2 className="font-editorial text-lg font-semibold text-[#203D32] mb-3">
                Orders by Category
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryBreakdown} layout="vertical">
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(32,61,50,0.08)"
                      horizontal={false}
                    />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={96}
                      tick={{ fontSize: 11, fill: '#203D32' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="orders"
                      fill="#203D32"
                      radius={[0, 8, 8, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5">
              <h2 className="font-editorial text-lg font-semibold text-[#203D32] mb-3">
                Best-Selling Items
              </h2>
              <div className="space-y-2.5">
                {bestSelling.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between text-sm bg-[#F8F6F0] rounded-xl px-3 py-2.5"
                  >
                    <span className="font-medium text-[#203D32] truncate pr-2">
                      {d.name}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#203D32]">
                      {d.ordersCount} sold
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
