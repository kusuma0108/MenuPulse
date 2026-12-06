import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Printer, Download, CheckCircle2 } from 'lucide-react';
import { Order } from '../../types/menuPulse';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency } from '../../utils/formatters';

interface BillReceiptModalProps {
  order: Order | null;
  mode: 'customer' | 'owner';
  onClose: () => void;
}

export function BillReceiptModal({
  order,
  mode,
  onClose,
}: BillReceiptModalProps) {
  const { state, recordOrderPayment } = useMenuPulse();

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const liveOrder = state.orders.find((o) => o.id === order.id) || order;
  const currency = state.restaurant.currencySymbol;
  const billNumber = `BILL-${liveOrder.orderNumber}`;
  const isPaid = liveOrder.paymentStatus === 'paid';

  const halfTaxRate = (liveOrder.taxRatePercent / 2).toFixed(1);
  const cgstAmount = Math.floor(liveOrder.taxAmount / 2);
  const sgstAmount = liveOrder.taxAmount - cgstAmount;

  const formattedDateTime = new Date(liveOrder.createdAt).toLocaleString(
    'en-IN',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }
  );

  const handlePrintBill = () => {
    document.body.classList.add('printing-bill');
    const cleanup = () => {
      document.body.classList.remove('printing-bill');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  const handleDownloadBill = () => {
    const lines = [
      `========================================`,
      `        ${state.restaurant.name.toUpperCase()}`,
      `  ${state.restaurant.location}`,
      `         Tel: ${state.restaurant.phone}`,
      `========================================`,
      `              TAX INVOICE`,
      `----------------------------------------`,
      `Bill No  : ${billNumber}`,
      `Order No : ${liveOrder.orderNumber}`,
      `Date     : ${formattedDateTime}`,
      `Table    : ${liveOrder.tableNumber} (${liveOrder.orderType.toUpperCase()})`,
      `Guest    : ${liveOrder.customerName}`,
      `----------------------------------------`,
      `ITEM                 QTY   RATE     AMT`,
      `----------------------------------------`,
      ...liveOrder.items.map((item) => {
        const name = item.name.slice(0, 19).padEnd(20, ' ');
        const qty = String(item.quantity).padStart(3, ' ');
        const rate = String(Math.round(item.unitPrice)).padStart(6, ' ');
        const amt = String(Math.round(item.totalPrice)).padStart(7, ' ');
        return `${name}${qty}${rate}${amt}`;
      }),
      `----------------------------------------`,
      `Sub Total:                ${formatCurrency(liveOrder.subtotal, currency).padStart(12, ' ')}`,
      ...(liveOrder.discountAmount > 0
        ? [
            `Discount:                -${formatCurrency(liveOrder.discountAmount, currency).padStart(11, ' ')}`,
          ]
        : []),
      `CGST (${halfTaxRate}%):              ${formatCurrency(cgstAmount, currency).padStart(12, ' ')}`,
      `SGST (${halfTaxRate}%):              ${formatCurrency(sgstAmount, currency).padStart(12, ' ')}`,
      `========================================`,
      `NET PAYABLE:              ${formatCurrency(liveOrder.totalAmount, currency).padStart(12, ' ')}`,
      `========================================`,
      `Payment  : ${liveOrder.paymentStatus.toUpperCase()} (${liveOrder.paymentMethod.toUpperCase()})`,
      `----------------------------------------`,
      `    *** THANK YOU FOR DINING WITH US ***`,
      `         Visit Again · MenuPulse`,
      `========================================`,
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${billNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#252824]/50 backdrop-blur-[2px]"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-[#F8F6F0] border border-[#203D32]/15 p-4 sm:p-5 shadow-2xl"
        >
          {/* Modal Toolbar (hidden during print) */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5C635A]">
              {mode === 'owner' ? 'POS Classic Bill' : 'Guest Tax Receipt'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-full bg-[#FFFDF8] border border-[#203D32]/15 flex items-center justify-center text-[#5C635A] hover:text-[#203D32]"
              aria-label="Close bill"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Printable Classic Receipt Paper */}
          <div
            id="printable-bill-sheet"
            className="bg-[#FFFFFF] text-[#111111] font-mono text-xs border border-[#252824]/20 rounded-xl p-5 shadow-sm"
          >
            {/* Classic Restaurant Header */}
            <div className="text-center border-b border-dashed border-[#252824]/40 pb-3">
              <h3 className="text-base font-bold tracking-wide uppercase">
                {state.restaurant.name}
              </h3>
              <p className="text-[11px] text-[#333333] mt-0.5 leading-snug">
                {state.restaurant.location}
              </p>
              <p className="text-[11px] text-[#333333]">
                Tel: {state.restaurant.phone}
              </p>
              <p className="mt-2 inline-block border border-[#111111] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.18em] uppercase">
                Tax Invoice
              </p>
            </div>

            {/* Bill Metadata */}
            <div className="py-3 border-b border-dashed border-[#252824]/40 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Bill No: <strong>{billNumber}</strong></span>
                <span>Order: <strong>{liveOrder.orderNumber}</strong></span>
              </div>
              <div className="flex justify-between">
                <span>
                  Table:{' '}
                  <strong>
                    {liveOrder.orderType === 'dine_in'
                      ? `T${String(liveOrder.tableNumber).padStart(2, '0')}`
                      : liveOrder.orderType.toUpperCase()}
                  </strong>
                </span>
                <span>{formattedDateTime}</span>
              </div>
              <div className="flex justify-between">
                <span>Guest: {liveOrder.customerName}</span>
                {liveOrder.kotNumber && <span>KOT: {liveOrder.kotNumber}</span>}
              </div>
            </div>

            {/* Classic Itemized Table */}
            <div className="py-3 border-b border-dashed border-[#252824]/40">
              <div className="grid grid-cols-12 font-bold text-[11px] border-b border-dashed border-[#252824]/30 pb-1.5 mb-2">
                <span className="col-span-6">ITEM</span>
                <span className="col-span-2 text-right">QTY</span>
                <span className="col-span-2 text-right">RATE</span>
                <span className="col-span-2 text-right">AMT</span>
              </div>

              <div className="space-y-2">
                {liveOrder.items.map((item, idx) => (
                  <div key={idx}>
                    <div className="grid grid-cols-12 items-start text-[11px]">
                      <span className="col-span-6 font-semibold pr-1 leading-snug">
                        {item.name}
                      </span>
                      <span className="col-span-2 text-right">
                        {item.quantity}
                      </span>
                      <span className="col-span-2 text-right">
                        {Math.round(item.unitPrice)}
                      </span>
                      <span className="col-span-2 text-right font-semibold">
                        {Math.round(item.totalPrice)}
                      </span>
                    </div>
                    {item.customisationsSummary.length > 0 && (
                      <p className="text-[10px] text-[#555555] pl-2 mt-0.5 leading-tight">
                        + {item.customisationsSummary.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Totals & Tax Breakdown */}
            <div className="py-3 border-b border-dashed border-[#252824]/40 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Sub Total</span>
                <span>{formatCurrency(liveOrder.subtotal, currency)}</span>
              </div>
              {liveOrder.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>
                    Discount ({liveOrder.discountReason || 'Applied'})
                  </span>
                  <span>
                    -{formatCurrency(liveOrder.discountAmount, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>CGST ({halfTaxRate}%)</span>
                <span>{formatCurrency(cgstAmount, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>SGST ({halfTaxRate}%)</span>
                <span>{formatCurrency(sgstAmount, currency)}</span>
              </div>
            </div>

            {/* Net Payable */}
            <div className="py-3 border-b-2 border-double border-[#111111] flex justify-between items-baseline text-sm font-bold">
              <span>NET PAYABLE</span>
              <span>{formatCurrency(liveOrder.totalAmount, currency)}</span>
            </div>

            {/* Payment & Classic Footer */}
            <div className="pt-3 text-center space-y-1.5 text-[11px]">
              <p className="font-semibold uppercase">
                Status: {liveOrder.paymentStatus} ·{' '}
                {liveOrder.paymentMethod.toUpperCase()}
              </p>
              {liveOrder.transactionRef && (
                <p className="text-[10px] text-[#555555]">
                  Ref: {liveOrder.transactionRef}
                </p>
              )}
              <p className="pt-2 border-t border-dashed border-[#252824]/30 font-semibold tracking-wider">
                *** THANK YOU FOR DINING WITH US ***
              </p>
              <p className="text-[10px] text-[#555555]">
                Please visit again · Powered by MenuPulse
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePrintBill}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#203D32] text-[#F8F6F0] py-2.5 px-3 text-xs font-semibold hover:bg-[#2D5244]"
            >
              <Printer className="h-3.5 w-3.5 text-[#F2D98C]" />
              Print Classic Bill
            </button>
            <button
              type="button"
              onClick={handleDownloadBill}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] py-2.5 px-3 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .TXT
            </button>
            {mode === 'owner' && !isPaid && (
              <button
                type="button"
                onClick={() =>
                  recordOrderPayment({
                    orderId: liveOrder.id,
                    method: liveOrder.paymentMethod,
                    paymentStatus: 'paid',
                  })
                }
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F47745] text-[#FFFDF8] py-2.5 px-4 text-xs font-semibold hover:bg-[#DC5D2B]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Bill Paid
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
