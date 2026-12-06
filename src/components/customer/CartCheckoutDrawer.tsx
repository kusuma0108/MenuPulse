import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Minus,
  Plus,
  Trash2,
  Sparkles,
  QrCode,
  Store,
  MessageCircle,
  CheckCircle2,
  Loader2,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency } from '../../utils/formatters';
import { PaymentMethod } from '../../types/menuPulse';
import {
  createSimulatedUpiIntent,
  simulatePaymentVerification,
} from '../../services/paymentService';
import { generateQrDataUrl } from '../../services/qrService';
import {
  buildWhatsAppDeepLink,
  formatWhatsAppOrderMessage,
} from '../../services/whatsappService';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  onOrderSuccess: (orderId: string) => void;
}

export function CartCheckoutDrawer({
  open,
  onClose,
  onOrderSuccess,
}: CartCheckoutDrawerProps) {
  const {
    state,
    cart,
    activeTable,
    setActiveTable,
    cartTotals,
    updateCartQuantity,
    removeFromCart,
    addDishToCart,
    getRecommendationsForDish,
    placeOrder,
  } = useMenuPulse();

  const [step, setStep] = useState<'cart' | 'checkout' | 'upi_qr'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [formError, setFormError] = useState('');

  // Simulated UPI QR state
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [verifyingUpi, setVerifyingUpi] = useState(false);

  const currency = state.restaurant.currencySymbol;

  useEffect(() => {
    if (!open) {
      setStep('cart');
      setFormError('');
      setVerifyingUpi(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Context-sensitive cart suggestions based on items currently in cart
  const cartRecommendations = useMemo(() => {
    const inCartDishIds = new Set(
      cart.map((c) => c.dishId).filter((id): id is string => Boolean(id))
    );
    const firstDishId = cart.find((c) => c.dishId)?.dishId;
    if (!firstDishId) return [];
    return getRecommendationsForDish(firstDishId).filter(
      (r) => !inCartDishIds.has(r.dish.id)
    );
  }, [cart, getRecommendationsForDish]);

  const whatsappPreviewText = useMemo(() => {
    return formatWhatsAppOrderMessage({
      restaurantName: state.restaurant.name,
      whatsappNumber: state.restaurant.whatsappNumber,
      tableNumber: activeTable,
      customerName: customerName || 'Guest Diner',
      items: cart,
      subtotal: cartTotals.subtotal,
      taxAmount: cartTotals.taxAmount,
      totalAmount: cartTotals.totalAmount,
      currencySymbol: currency,
      notes: orderNotes,
    });
  }, [
    state.restaurant,
    activeTable,
    customerName,
    cart,
    cartTotals,
    currency,
    orderNotes,
  ]);

  const handleProceedToCheckout = () => {
    if (cart.length === 0) return;
    setStep('checkout');
  };

  const handleSubmitCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setFormError('Please enter your name so our team can call your order.');
      return;
    }
    setFormError('');

    if (paymentMethod === 'upi') {
      const intent = createSimulatedUpiIntent({
        vpa: state.restaurant.upiVpa,
        merchantName: state.restaurant.name,
        amount: cartTotals.totalAmount,
        orderNumber: `MP-${1001 + state.orders.length}`,
      });
      setUpiRef(intent.referenceId);
      const qr = await generateQrDataUrl(intent.upiUri);
      setUpiQrUrl(qr);
      setStep('upi_qr');
      return;
    }

    try {
      const order = await placeOrder({
        customerName,
        customerPhone,
        tableNumber: activeTable,
        orderType: activeTable === 'Takeaway' ? 'takeaway' : 'dine_in',
        paymentMethod,
        paymentStatus: paymentMethod === 'whatsapp' ? 'pending' : 'unpaid',
        notes: orderNotes,
      });
      onClose();
      onOrderSuccess(order.id);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit order.'
      );
    }
  };

  const handleConfirmSimulatedUpi = async () => {
    setVerifyingUpi(true);
    try {
      const res = await simulatePaymentVerification(upiRef);
      const order = await placeOrder({
        customerName,
        customerPhone,
        tableNumber: activeTable,
        orderType: activeTable === 'Takeaway' ? 'takeaway' : 'dine_in',
        paymentMethod: 'upi',
        paymentStatus: 'paid',
        transactionRef: res.referenceId,
        notes: orderNotes,
      });
      setVerifyingUpi(false);
      onClose();
      onOrderSuccess(order.id);
    } catch (err) {
      setVerifyingUpi(false);
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit order.'
      );
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[85] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#252824]/45 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-md bg-[#FFFDF8] h-full shadow-2xl border-l border-[#203D32]/15 flex flex-col"
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-[#203D32]/12 flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#203D32]">
                  {step === 'cart'
                    ? 'Your Table Order'
                    : step === 'checkout'
                    ? 'Checkout Details'
                    : 'UPI Payment (Test Mode)'}
                </h2>
                <p className="text-xs text-[#5C635A] mt-0.5">
                  {state.restaurant.name} ·{' '}
                  {activeTable === 'Takeaway'
                    ? 'Takeaway Pickup'
                    : `Table ${activeTable}`}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-9 w-9 rounded-full bg-[#F8F6F0] flex items-center justify-center text-[#203D32] hover:bg-[#F1EDE2]"
                aria-label="Close cart"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {cart.length === 0 ? (
                <div className="text-center py-16 px-4">
                  <div className="h-14 w-14 rounded-2xl bg-[#F1EDE2] text-[#203D32] flex items-center justify-center mx-auto mb-4">
                    <Sparkles className="h-6 w-6 text-[#F47745]" />
                  </div>
                  <h3 className="font-editorial text-lg font-semibold text-[#203D32]">
                    Your plate is empty
                  </h3>
                  <p className="text-sm text-[#5C635A] mt-1.5">
                    Explore our sourdough pizzas, signature Chicken Burger, or
                    smart meal combinations to start an order.
                  </p>
                </div>
              ) : step === 'cart' ? (
                <>
                  {/* Table Switcher */}
                  <div className="flex items-center justify-between rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 px-3.5 py-2.5">
                    <span className="text-xs font-medium text-[#5C635A]">
                      Dining Location
                    </span>
                    <select
                      value={activeTable}
                      onChange={(e) => setActiveTable(e.target.value)}
                      className="text-xs font-semibold text-[#203D32] bg-transparent focus:outline-none cursor-pointer"
                    >
                      {Array.from(
                        { length: state.restaurant.tableCount },
                        (_, i) => String(i + 1)
                      ).map((num) => (
                        <option key={num} value={num}>
                          Table {num.padStart(2, '0')}
                        </option>
                      ))}
                      <option value="Takeaway">Takeaway Counter</option>
                    </select>
                  </div>

                  {/* Cart Items */}
                  <div className="space-y-3">
                    {cart.map((item) => {
                      const unitExtras = item.selectedCustomisations.reduce(
                        (s, c) => s + c.priceDelta,
                        0
                      );
                      const lineTotal =
                        (item.basePrice + unitExtras) * item.quantity;

                      return (
                        <div
                          key={item.cartItemId}
                          className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-3.5 flex gap-3"
                        >
                          <img
                            src={item.image}
                            alt={item.name}
                            className="h-16 w-16 rounded-xl object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-semibold text-[#203D32] leading-snug">
                                  {item.name}
                                </h4>
                                {item.type === 'combo' && (
                                  <span className="inline-block text-[10px] font-semibold bg-[#FAF1D2] text-[#203D32] px-2 py-0.5 rounded-full mt-0.5">
                                    Combo Bundle
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.cartItemId)}
                                className="text-[#5C635A] hover:text-[#DC5D2B] p-1"
                                aria-label={`Remove ${item.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {item.selectedCustomisations.length > 0 && (
                              <p className="text-[11px] text-[#5C635A] mt-1">
                                {item.selectedCustomisations
                                  .map((c) => c.optionLabel)
                                  .join(' · ')}
                              </p>
                            )}
                            {item.comboDishNames && (
                              <p className="text-[11px] text-[#5C635A] mt-1">
                                {item.comboDishNames.join(' + ')}
                              </p>
                            )}
                            {item.specialInstructions && (
                              <p className="text-[11px] italic text-[#203D32] mt-1">
                                “{item.specialInstructions}”
                              </p>
                            )}

                            <div className="mt-2.5 flex items-center justify-between">
                              <div className="inline-flex items-center rounded-lg border border-[#203D32]/15 bg-[#FFFDF8]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQuantity(item.cartItemId, -1)
                                  }
                                  className="h-7 w-7 flex items-center justify-center text-[#203D32]"
                                  aria-label="Decrease"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="font-mono text-xs font-semibold px-2">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQuantity(item.cartItemId, 1)
                                  }
                                  className="h-7 w-7 flex items-center justify-center text-[#203D32]"
                                  aria-label="Increase"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                              <span className="font-mono text-sm font-semibold text-[#203D32]">
                                {formatCurrency(lineTotal, currency)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Smart Cart Add-Ons */}
                  {cartRecommendations.length > 0 && (
                    <div className="rounded-2xl bg-[#E5ECE0]/60 border border-[#B8C6A4]/70 p-3.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#203D32] mb-2.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#F47745]" />
                        <span>Complete Your Meal</span>
                      </div>
                      <div className="space-y-2">
                        {cartRecommendations.slice(0, 2).map(({ dish, label }) => (
                          <div
                            key={dish.id}
                            className="flex items-center justify-between gap-2.5 rounded-xl bg-[#FFFDF8] p-2 border border-[#203D32]/10"
                          >
                            <img
                              src={dish.image}
                              alt={dish.name}
                              className="h-10 w-10 rounded-lg object-cover shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-[#203D32] truncate">
                                {dish.name}
                              </p>
                              <p className="text-[10px] text-[#5C635A]">
                                {label} · {formatCurrency(dish.price, currency)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                addDishToCart({
                                  dish,
                                  quantity: 1,
                                  selectedCustomisations: [],
                                })
                              }
                              className="rounded-lg bg-[#F47745] text-[#FFFDF8] px-2.5 py-1.5 text-xs font-semibold hover:bg-[#DC5D2B]"
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bill Breakdown */}
                  <div className="rounded-2xl bg-[#F8F6F0] border border-[#203D32]/10 p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-[#5C635A]">
                      <span>Item Subtotal</span>
                      <span className="font-mono">
                        {formatCurrency(cartTotals.subtotal, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#5C635A]">
                      <span>
                        GST & Restaurant Taxes ({state.restaurant.taxRatePercent}%)
                      </span>
                      <span className="font-mono">
                        {formatCurrency(cartTotals.taxAmount, currency)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-[#203D32]/12 flex justify-between font-semibold text-[#203D32] text-base">
                      <span>Grand Total</span>
                      <span className="font-mono">
                        {formatCurrency(cartTotals.totalAmount, currency)}
                      </span>
                    </div>
                  </div>
                </>
              ) : step === 'checkout' ? (
                <form
                  id="checkout-form"
                  onSubmit={handleSubmitCheckout}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g., Priya Nair"
                      className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                      Phone Number (for order updates)
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98XXX XXXXX"
                      className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                      Kitchen Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Send cutlery, serve starters first..."
                      className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
                    />
                  </div>

                  {/* Payment Options */}
                  <div>
                    <label className="block text-xs font-semibold text-[#203D32] mb-2">
                      Choose Payment / Order Method
                    </label>
                    <div className="space-y-2.5">
                      {[
                        {
                          id: 'upi' as PaymentMethod,
                          title: 'UPI QR Payment',
                          sub: 'Instant QR scan · Simulated test flow',
                          icon: QrCode,
                        },
                        {
                          id: 'counter' as PaymentMethod,
                          title: 'Pay at Counter',
                          sub: 'Send order to kitchen & settle at cashier',
                          icon: Store,
                        },
                        {
                          id: 'whatsapp' as PaymentMethod,
                          title: 'WhatsApp Ordering',
                          sub: 'Send formatted order ticket via WhatsApp',
                          icon: MessageCircle,
                        },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const active = paymentMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPaymentMethod(opt.id)}
                            className={`w-full flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                              active
                                ? 'border-[#203D32] bg-[#E5ECE0]/50'
                                : 'border-[#203D32]/12 bg-[#F8F6F0]'
                            }`}
                          >
                            <div
                              className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                                active
                                  ? 'bg-[#203D32] text-[#F2D98C]'
                                  : 'bg-[#FFFDF8] text-[#203D32]'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-[#203D32]">
                                {opt.title}
                              </p>
                              <p className="text-xs text-[#5C635A]">
                                {opt.sub}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {paymentMethod === 'whatsapp' && (
                    <div className="rounded-2xl bg-[#203D32] text-[#F8F6F0] p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-[#B8C6A4]">
                        <span>WhatsApp Order Message Preview</span>
                        <a
                          href={buildWhatsAppDeepLink(
                            state.restaurant.whatsappNumber,
                            whatsappPreviewText
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#F2D98C] hover:underline"
                        >
                          Open WhatsApp <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      <pre className="text-[11px] font-mono whitespace-pre-wrap text-[#F8F6F0]/90 bg-[#182E26] p-3 rounded-xl max-h-36 overflow-y-auto">
                        {whatsappPreviewText}
                      </pre>
                    </div>
                  )}

                  {formError && (
                    <p className="text-xs font-medium text-[#DC5D2B]">
                      {formError}
                    </p>
                  )}
                </form>
              ) : (
                /* Simulated UPI QR Payment Step */
                <div className="space-y-4 text-center">
                  <div className="rounded-2xl bg-[#FAF1D2] border border-[#F2D98C] p-3 text-left flex items-start gap-2.5">
                    <ShieldAlert className="h-4 w-4 text-[#203D32] shrink-0 mt-0.5" />
                    <p className="text-xs text-[#203D32] leading-relaxed">
                      <strong>Simulated Test Payment:</strong> No live payment
                      gateway is connected. Scanning or clicking confirm below
                      records a test transaction for demonstration.
                    </p>
                  </div>

                  <div className="rounded-3xl bg-[#F8F6F0] border border-[#203D32]/12 p-6">
                    <p className="text-xs font-medium text-[#5C635A]">
                      Amount Payable
                    </p>
                    <p className="font-mono text-3xl font-bold text-[#203D32] mt-1">
                      {formatCurrency(cartTotals.totalAmount, currency)}
                    </p>
                    <p className="text-xs text-[#5C635A] mt-1">
                      VPA: <span className="font-mono">{state.restaurant.upiVpa}</span>
                    </p>

                    <div className="my-5 inline-block rounded-2xl bg-[#FFFDF8] p-3 border border-[#203D32]/12 shadow-sm">
                      {upiQrUrl ? (
                        <img
                          src={upiQrUrl}
                          alt="Simulated UPI Payment QR"
                          className="w-44 h-44"
                        />
                      ) : (
                        <div className="w-44 h-44 bg-[#F1EDE2] animate-pulse rounded-xl" />
                      )}
                    </div>

                    <p className="font-mono text-[11px] text-[#5C635A]">
                      Ref: {upiRef}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmSimulatedUpi}
                    disabled={verifyingUpi}
                    className="w-full rounded-xl bg-[#203D32] text-[#F8F6F0] py-3.5 text-sm font-semibold hover:bg-[#2D5244] disabled:opacity-70 flex items-center justify-center gap-2"
                  >
                    {verifyingUpi ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Simulating UPI Verification...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-[#F2D98C]" />
                        Simulate Successful UPI Payment
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('checkout')}
                    className="text-xs font-medium text-[#5C635A] hover:text-[#203D32]"
                  >
                    ← Back to payment options
                  </button>
                </div>
              )}
            </div>

            {/* Footer */}
            {cart.length > 0 && step !== 'upi_qr' && (
              <div className="p-5 border-t border-[#203D32]/12 bg-[#FFFDF8]">
                {step === 'cart' ? (
                  <button
                    type="button"
                    onClick={handleProceedToCheckout}
                    className="w-full rounded-xl bg-[#F47745] text-[#FFFDF8] py-3.5 px-5 text-sm font-semibold hover:bg-[#DC5D2B] transition-colors flex items-center justify-between"
                  >
                    <span>Proceed to Checkout</span>
                    <span className="font-mono">
                      {formatCurrency(cartTotals.totalAmount, currency)}
                    </span>
                  </button>
                ) : (
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setStep('cart')}
                      className="rounded-xl border border-[#203D32]/15 px-4 py-3 text-sm font-medium text-[#203D32]"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      form="checkout-form"
                      className="flex-1 rounded-xl bg-[#203D32] text-[#F8F6F0] py-3 px-5 text-sm font-semibold hover:bg-[#2D5244] transition-colors"
                    >
                      {paymentMethod === 'upi'
                        ? 'Generate UPI QR'
                        : paymentMethod === 'whatsapp'
                        ? 'Send Order & Confirm'
                        : 'Place Order (Pay at Counter)'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
