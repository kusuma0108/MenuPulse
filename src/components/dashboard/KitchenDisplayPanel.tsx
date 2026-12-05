import { ChefHat, Clock, Flame, CheckCircle2, Utensils } from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatRelativeTime, formatTimeShort } from '../../utils/formatters';
import { KotStatus } from '../../types/menuPulse';

const KOT_BADGE: Record<KotStatus, string> = {
  queued: 'bg-[#FAF1D2] text-[#203D32]',
  preparing: 'bg-[#F47745] text-[#FFFDF8]',
  ready: 'bg-[#E5ECE0] text-[#203D32]',
  served: 'bg-[#203D32] text-[#F8F6F0]',
};

export function KitchenDisplayPanel() {
  const { state, updateOrderStatus } = useMenuPulse();

  const activeTickets = state.kitchenTickets.filter(
    (kt) => kt.status !== 'served'
  );
  const servedTickets = state.kitchenTickets
    .filter((kt) => kt.status === 'served')
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
            Kitchen Display System (KDS)
          </h1>
          <p className="text-sm text-[#5C635A]">
            Live Kitchen Order Tickets (KOT) synced immediately when POS accepts
            an order.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-[#203D32] text-[#F2D98C] px-4 py-1.5 text-xs font-semibold self-start sm:self-auto">
          <Flame className="h-3.5 w-3.5 text-[#F47745]" />
          {activeTickets.length} Active KOT
          {activeTickets.length === 1 ? '' : 's'}
        </span>
      </div>

      {activeTickets.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-12 text-center">
          <ChefHat className="h-10 w-10 text-[#B8C6A4] mx-auto mb-3" />
          <h3 className="font-editorial text-xl font-semibold text-[#203D32]">
            No incoming kitchen orders
          </h3>
          <p className="text-sm text-[#5C635A] mt-1 max-w-md mx-auto">
            When staff accept a customer QR order or create a POS ticket, its
            KOT appears here automatically.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeTickets.map((ticket) => (
            <div
              key={ticket.id}
              className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/15 p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#203D32]/10">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-[#203D32]">
                        {ticket.kotNumber}
                      </span>
                      <span className="font-mono text-xs text-[#5C635A]">
                        ({ticket.orderNumber})
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#203D32] mt-1">
                      {ticket.orderType === 'dine_in'
                        ? `Table ${ticket.tableNumber}`
                        : ticket.orderType.toUpperCase()}{' '}
                      · {ticket.customerName}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${KOT_BADGE[ticket.status]}`}
                  >
                    {ticket.status}
                  </span>
                </div>

                <div className="mt-3 space-y-2.5">
                  {ticket.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-[#203D32]">
                          {item.quantity} × {item.name}
                        </span>
                      </div>
                      {item.customisationsSummary.length > 0 && (
                        <p className="text-xs text-[#5C635A] mt-1">
                          {item.customisationsSummary.join(' · ')}
                        </p>
                      )}
                      {item.specialInstructions && (
                        <p className="text-xs font-semibold text-[#DC5D2B] mt-1">
                          Special: {item.specialInstructions}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {ticket.notes && (
                  <p className="mt-3 text-xs italic text-[#DC5D2B] bg-[#F47745]/10 rounded-xl px-3 py-2">
                    Order Note: {ticket.notes}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#203D32]/10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#5C635A]">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTimeShort(ticket.createdAt)} (
                  {formatRelativeTime(ticket.createdAt)})
                </span>

                <div className="flex gap-2">
                  {ticket.status === 'queued' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateOrderStatus(ticket.orderId, 'preparing')
                      }
                      className="rounded-xl bg-[#F47745] text-[#FFFDF8] px-3.5 py-2 text-xs font-semibold hover:bg-[#DC5D2B]"
                    >
                      Start Preparing
                    </button>
                  )}
                  {ticket.status === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => updateOrderStatus(ticket.orderId, 'ready')}
                      className="rounded-xl bg-[#203D32] text-[#F2D98C] px-3.5 py-2 text-xs font-semibold hover:bg-[#2D5244]"
                    >
                      Mark Ready
                    </button>
                  )}
                  {ticket.status === 'ready' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateOrderStatus(ticket.orderId, 'served')
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#E5ECE0] text-[#203D32] px-3.5 py-2 text-xs font-semibold"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Served
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {servedTickets.length > 0 && (
        <div className="pt-4 space-y-3">
          <h2 className="font-editorial text-lg font-semibold text-[#203D32] flex items-center gap-2">
            <Utensils className="h-4 w-4 text-[#5C635A]" />
            Recently Served KOTs
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {servedTickets.map((kt) => (
              <div
                key={kt.id}
                className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/10 p-3.5 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#203D32]">
                    {kt.kotNumber}
                  </span>{' '}
                  · Table {kt.tableNumber}
                  <p className="text-[#5C635A] mt-0.5">
                    {kt.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                </div>
                <span className="rounded-full bg-[#203D32] text-[#F8F6F0] px-2 py-0.5 text-[10px] font-semibold">
                  Served
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
