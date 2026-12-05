import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { TrendingUp, Layers, Sparkles, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency } from '../../utils/formatters';

const PREVIEW_SERIES = [
  { dateLabel: 'Mon', revenue: 18400 },
  { dateLabel: 'Tue', revenue: 21200 },
  { dateLabel: 'Wed', revenue: 19800 },
  { dateLabel: 'Thu', revenue: 25600 },
  { dateLabel: 'Fri', revenue: 34200 },
  { dateLabel: 'Sat', revenue: 42800 },
  { dateLabel: 'Sun', revenue: 38900 },
];

export function LandingAnalyticsPreview() {
  const { state } = useMenuPulse();
  const topDishes = state.dishes.slice(0, 4);

  return (
    <section id="for-restaurants" className="py-20 lg:py-28 bg-[#F1EDE2]/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#203D32]">
              Built for Restaurant Owners
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#203D32] mt-2 leading-tight">
              Menu Intelligence That Pays for Itself.
            </h2>
            <p className="mt-3 text-[#5C635A] text-base leading-relaxed">
              Spot your highest-margin dishes, track daily revenue pulses, see
              which food combinations guests love most, and adjust availability
              in seconds.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-full bg-[#203D32] text-[#F8F6F0] px-6 py-3 text-sm font-semibold hover:bg-[#2D5244] transition-colors self-start lg:self-auto"
          >
            Staff & Owner Sign In
            <ArrowUpRight className="h-4 w-4 text-[#F2D98C]" />
          </Link>
        </div>

        <div className="rounded-[2rem] bg-[#FFFDF8] border border-[#203D32]/12 p-5 sm:p-8 shadow-sm">
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs font-medium text-[#5C635A]">
                    Sample Weekly Revenue Trajectory
                  </p>
                  <div className="flex items-baseline gap-2.5 mt-0.5">
                    <span className="font-mono text-2xl font-semibold text-[#203D32]">
                      {formatCurrency(200900, state.restaurant.currencySymbol)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#203D32] bg-[#E5ECE0] px-2 py-0.5 rounded-full">
                      <TrendingUp className="h-3 w-3" /> Illustrative Preview
                    </span>
                  </div>
                </div>
                <span className="text-xs text-[#5C635A] font-mono">
                  POS + QR Orders
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={PREVIEW_SERIES}>
                    <defs>
                      <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#203D32" stopOpacity={0.22} />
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
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value: number) => [
                        formatCurrency(value, state.restaurant.currencySymbol),
                        'Revenue',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#203D32"
                      strokeWidth={2.5}
                      fill="url(#revFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5C635A] mb-3.5">
                  Featured Signature Dishes
                </p>
                <div className="space-y-3">
                  {topDishes.map((dish, idx) => (
                    <div
                      key={dish.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-xs text-[#5C635A] w-4">
                          0{idx + 1}
                        </span>
                        <img
                          src={dish.image}
                          alt={dish.name}
                          className="h-9 w-9 rounded-lg object-cover shrink-0"
                        />
                        <span className="text-sm font-medium text-[#252824] truncate">
                          {dish.name}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#203D32] bg-[#FFFDF8] border border-[#203D32]/10 px-2.5 py-1 rounded-full shrink-0">
                        {formatCurrency(
                          dish.price,
                          state.restaurant.currencySymbol
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#E5ECE0]/70 border border-[#B8C6A4]/60 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#203D32]">
                    <Layers className="h-3.5 w-3.5 text-[#F47745]" />
                    <span>KOT & Kitchen Sync</span>
                  </div>
                  <p className="font-editorial text-base font-semibold text-[#203D32] mt-2">
                    Instant KOT Tickets
                  </p>
                  <p className="text-xs text-[#5C635A] mt-1">
                    POS acceptance routes orders straight to Kitchen Display
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF1D2]/80 border border-[#F2D98C] p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#203D32]">
                    <Sparkles className="h-3.5 w-3.5 text-[#F47745]" />
                    <span>Clean SQLite DB</span>
                  </div>
                  <p className="font-editorial text-base font-semibold text-[#203D32] mt-2">
                    Zero Dummy Stats
                  </p>
                  <p className="text-xs text-[#5C635A] mt-1">
                    Dashboard starts at ₹0 & updates with every real order
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
