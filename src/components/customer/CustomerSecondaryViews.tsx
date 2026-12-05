import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  Star,
  ChefHat,
  UtensilsCrossed,
  Receipt,
} from 'lucide-react';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency, formatRelativeTime } from '../../utils/formatters';
import { Order, OrderStatus, Reservation } from '../../types/menuPulse';
import { BillReceiptModal } from '../shared/BillReceiptModal';

const TIME_SLOTS = [
  '12:30 PM',
  '1:15 PM',
  '2:00 PM',
  '7:00 PM',
  '7:30 PM',
  '8:15 PM',
  '9:00 PM',
];

const TABLE_PREFS = [
  'Garden Courtyard',
  'Window Table',
  'Chef Banquette',
  'Quiet Corner',
];

export function CustomerReservationsView() {
  const { state, createReservation } = useMenuPulse();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [timeSlot, setTimeSlot] = useState('7:30 PM');
  const [partySize, setPartySize] = useState(4);
  const [tablePreference, setTablePreference] = useState('Garden Courtyard');
  const [specialRequest, setSpecialRequest] = useState('');
  const [error, setError] = useState('');
  const [latestRes, setLatestRes] = useState<Reservation | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError('Please provide your name and phone number to confirm.');
      return;
    }
    setError('');
    const created = await createReservation({
      customerName: name,
      customerPhone: phone,
      date,
      timeSlot,
      partySize,
      tablePreference,
      specialRequest,
    });
    setLatestRes(created);
    setName('');
    setPhone('');
    setSpecialRequest('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {latestRes && (
        <div className="rounded-3xl bg-[#203D32] text-[#F8F6F0] p-6 border border-[#B8C6A4]/30">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5 text-[#F2D98C]">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-xs font-semibold uppercase tracking-[0.14em]">
                Reservation Confirmed
              </span>
            </div>
            <span className="font-mono text-sm font-bold bg-[#F8F6F0]/15 px-3 py-1 rounded-full">
              {latestRes.code}
            </span>
          </div>
          <h3 className="font-editorial text-2xl font-semibold mt-3">
            We look forward to hosting you, {latestRes.customerName}.
          </h3>
          <p className="text-sm text-[#B8C6A4] mt-1.5">
            {latestRes.partySize} guests · {latestRes.date} at{' '}
            {latestRes.timeSlot} · {latestRes.tablePreference}
          </p>
        </div>
      )}

      <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 sm:p-7">
        <h2 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Reserve a Table at {state.restaurant.name}
        </h2>
        <p className="text-sm text-[#5C635A] mt-1">
          Instant table confirmation with seating preferences.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Date
              </label>
              <div className="relative">
                <Calendar className="h-4 w-4 text-[#5C635A] absolute left-3.5 top-3" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Party Size
              </label>
              <div className="relative">
                <Users className="h-4 w-4 text-[#5C635A] absolute left-3.5 top-3" />
                <select
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#203D32] mb-2">
              Select Time Slot
            </label>
            <div className="flex flex-wrap gap-2">
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setTimeSlot(slot)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    timeSlot === slot
                      ? 'bg-[#203D32] text-[#F8F6F0]'
                      : 'bg-[#F8F6F0] text-[#203D32] border border-[#203D32]/15 hover:bg-[#F1EDE2]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {slot}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#203D32] mb-2">
              Seating Preference
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TABLE_PREFS.map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => setTablePreference(pref)}
                  className={`rounded-xl px-3 py-2 text-xs font-medium border transition-colors ${
                    tablePreference === pref
                      ? 'bg-[#E5ECE0] border-[#203D32] text-[#203D32] font-semibold'
                      : 'bg-[#F8F6F0] border-[#203D32]/12 text-[#5C635A]'
                  }`}
                >
                  {pref}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Guest Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Mobile Number *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXX XXXXX"
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
              Special Requests (Optional)
            </label>
            <input
              type="text"
              value={specialRequest}
              onChange={(e) => setSpecialRequest(e.target.value)}
              placeholder="High chair, birthday celebration, dietary notes..."
              className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#DC5D2B]">{error}</p>}

          <button
            type="submit"
            className="w-full sm:w-auto rounded-xl bg-[#F47745] text-[#FFFDF8] px-7 py-3 text-sm font-semibold hover:bg-[#DC5D2B] transition-colors"
          >
            Confirm Table Reservation
          </button>
        </form>
      </div>
    </div>
  );
}

const ORDER_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'new', label: 'New' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'served', label: 'Served' },
  { key: 'completed', label: 'Completed' },
];

export function CustomerOrdersView({
  highlightOrderId,
}: {
  highlightOrderId?: string | null;
}) {
  const { state } = useMenuPulse();
  const [billOrder, setBillOrder] = useState<Order | null>(null);
  const currency = state.restaurant.currencySymbol;

  const activeOrders = state.orders.filter(
    (o) => !['completed', 'cancelled', 'rejected'].includes(o.status)
  );
  const pastOrders = state.orders.filter((o) =>
    ['completed', 'cancelled', 'rejected'].includes(o.status)
  );

  const getStepIndex = (status: OrderStatus) => {
    const idx = ORDER_STEPS.findIndex((s) => s.key === status);
    return idx === -1 ? 0 : idx;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Live Order Tracking
        </h2>
        <p className="text-sm text-[#5C635A] mt-1">
          Status updates automatically as the kitchen progresses your order.
        </p>
      </div>

      {activeOrders.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-8 text-center">
          <ChefHat className="h-8 w-8 text-[#5C635A] mx-auto mb-2" />
          <p className="text-sm font-medium text-[#203D32]">
            No active kitchen orders right now.
          </p>
          <p className="text-xs text-[#5C635A] mt-1">
            Place an order from the Menu tab to track live kitchen prep.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeOrders.map((order) => {
            const currentIdx = getStepIndex(order.status);
            const isHighlighted = order.id === highlightOrderId;
            return (
              <div
                key={order.id}
                className={`rounded-3xl bg-[#FFFDF8] border p-5 sm:p-6 ${
                  isHighlighted
                    ? 'border-[#F47745] ring-2 ring-[#F47745]/20'
                    : 'border-[#203D32]/12'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#203D32]/10">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-[#203D32]">
                        {order.orderNumber}
                      </span>
                      <span className="rounded-full bg-[#FAF1D2] px-2.5 py-0.5 text-xs font-semibold text-[#203D32]">
                        Table {order.tableNumber}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C635A] mt-0.5">
                      {order.customerName} · Placed{' '}
                      {formatRelativeTime(order.createdAt)}
                    </p>
                  </div>
                  <span className="font-mono text-base font-semibold text-[#203D32]">
                    {formatCurrency(order.totalAmount, currency)}
                  </span>
                </div>

                {/* Live 6-stage POS & Kitchen Stepper */}
                <div className="py-5 grid grid-cols-6 gap-1.5">
                  {ORDER_STEPS.map((st, idx) => {
                    const done = idx <= currentIdx;
                    return (
                      <div key={st.key} className="text-center">
                        <div
                          className={`h-2 rounded-full mb-2 transition-colors ${
                            done ? 'bg-[#203D32]' : 'bg-[#E5ECE0]'
                          }`}
                        />
                        <span
                          className={`text-[10px] sm:text-[11px] font-medium ${
                            done ? 'text-[#203D32] font-semibold' : 'text-[#5C635A]'
                          }`}
                        >
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Items */}
                <div className="space-y-1.5 text-sm pt-2 border-t border-[#203D32]/10">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span className="text-[#252824]">
                        {item.quantity} × {item.name}
                      </span>
                      <span className="font-mono text-[#5C635A]">
                        {formatCurrency(item.totalPrice, currency)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#203D32]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C635A]">
                  <div className="flex flex-wrap items-center gap-3">
                    <span>
                      Payment:{' '}
                      <strong className="text-[#203D32] uppercase">
                        {order.paymentStatus} ({order.paymentMethod})
                      </strong>
                    </span>
                    {order.kotNumber && (
                      <span className="font-mono bg-[#E5ECE0] text-[#203D32] px-2 py-0.5 rounded-full">
                        {order.kotNumber}
                      </span>
                    )}
                    {order.transactionRef && (
                      <span className="font-mono">{order.transactionRef}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setBillOrder(order)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5ECE0] text-[#203D32] px-3 py-1.5 text-xs font-semibold hover:bg-[#d7e2cf] transition-colors"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    View Bill
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order History */}
      {pastOrders.length > 0 && (
        <div className="pt-4 space-y-3">
          <h3 className="font-editorial text-xl font-semibold text-[#203D32] flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#5C635A]" />
            Recent Order History
          </h3>
          {pastOrders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/10 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-[#203D32]">
                    {order.orderNumber}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#E5ECE0] text-[#203D32] capitalize">
                    {order.status}
                  </span>
                </div>
                <p className="text-xs text-[#5C635A] mt-1">
                  {order.items
                    .map((i) => `${i.quantity}× ${i.name}`)
                    .join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="font-mono text-sm font-semibold text-[#203D32]">
                    {formatCurrency(order.totalAmount, currency)}
                  </p>
                  <p className="text-[11px] text-[#5C635A]">
                    {formatRelativeTime(order.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBillOrder(order)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-2.5 py-1.5 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Bill
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <BillReceiptModal
        order={billOrder}
        mode="customer"
        onClose={() => setBillOrder(null)}
      />
    </div>
  );
}

const FEEDBACK_TAGS = [
  'Smart Combo',
  'Great Taste',
  'Fast Service',
  'Warm Hospitality',
  'Easy QR Ordering',
];

export function CustomerFeedbackView() {
  const { state, submitReview } = useMenuPulse();
  const [name, setName] = useState('');
  const [dishName, setDishName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Great Taste']);
  const [error, setError] = useState('');

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      setError('Please share a few words about your dining experience.');
      return;
    }
    setError('');
    await submitReview({
      customerName: name,
      dishName,
      rating,
      comment,
      tags: selectedTags,
    });
    setName('');
    setDishName('');
    setComment('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 sm:p-7">
        <h2 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Share Your Feedback
        </h2>
        <p className="text-sm text-[#5C635A] mt-1">
          Help our kitchen team at {state.restaurant.name} make every plate
          better.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#203D32] mb-2">
              Overall Experience Rating
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className={`h-10 w-10 rounded-xl flex items-center justify-center border transition-colors ${
                    num <= rating
                      ? 'bg-[#FAF1D2] border-[#F2D98C] text-[#F47745]'
                      : 'bg-[#F8F6F0] border-[#203D32]/10 text-[#B8C6A4]'
                  }`}
                  aria-label={`Rate ${num} stars`}
                >
                  <Star
                    className={`h-5 w-5 ${
                      num <= rating ? 'fill-current' : ''
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-semibold text-[#203D32]">
                {rating} / 5
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Rohan"
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
                Dish Ordered (Optional)
              </label>
              <select
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
              >
                <option value="">General Experience</option>
                {state.dishes.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#203D32] mb-2">
              What stood out?
            </label>
            <div className="flex flex-wrap gap-2">
              {FEEDBACK_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#203D32] text-[#F8F6F0]'
                        : 'bg-[#F8F6F0] text-[#5C635A] border border-[#203D32]/12'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#203D32] mb-1.5">
              Written Review *
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell us about the flavours, pairings, or service..."
              className="w-full rounded-2xl border border-[#203D32]/15 bg-[#F8F6F0] px-4 py-2.5 text-sm focus:outline-none focus:border-[#203D32]"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#DC5D2B]">{error}</p>}

          <button
            type="submit"
            className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-6 py-3 text-sm font-semibold hover:bg-[#2D5244] transition-colors"
          >
            Submit Review
          </button>
        </form>
      </div>

      {/* Recent Reviews */}
      <div className="space-y-3">
        <h3 className="font-editorial text-xl font-semibold text-[#203D32]">
          Recent Guest Reviews ({state.reviews.length})
        </h3>
        {state.reviews.map((rev) => (
          <div
            key={rev.id}
            className="rounded-2xl bg-[#FFFDF8] border border-[#203D32]/10 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-[#203D32]">
                  {rev.customerName}
                </span>
                {rev.dishName && (
                  <span className="inline-flex items-center gap-1 text-[11px] bg-[#E5ECE0] text-[#203D32] px-2 py-0.5 rounded-full">
                    <UtensilsCrossed className="h-3 w-3" /> {rev.dishName}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-0.5 text-[#F47745]">
                {Array.from({ length: rev.rating }).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-current" />
                ))}
              </div>
            </div>
            <p className="text-sm text-[#252824] mt-2 leading-relaxed">
              {rev.comment}
            </p>
            {rev.ownerReply && (
              <div className="mt-2.5 rounded-xl bg-[#F8F6F0] px-3 py-2 text-xs text-[#5C635A] border-l-2 border-[#203D32]">
                <strong className="text-[#203D32]">
                  Reply from {state.restaurant.name}:
                </strong>{' '}
                {rev.ownerReply}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
