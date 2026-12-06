import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Star,
  Download,
  ExternalLink,
  RotateCcw,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMenuPulse } from '../../store/MenuPulseContext';
import { formatCurrency, formatRelativeTime } from '../../utils/formatters';
import { Reservation, ReservationStatus } from '../../types/menuPulse';
import { buildTableMenuUrl, generateQrDataUrl } from '../../services/qrService';
import { ConfirmDialog } from '../shared/ConfirmDialog';

export function ReservationsManagerPanel() {
  const { state, updateReservationStatus } = useMenuPulse();
  const [confirmCancel, setConfirmCancel] = useState<Reservation | null>(null);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Table Reservations
        </h1>
        <p className="text-sm text-[#5C635A]">
          Manage upcoming table bookings synced with the customer booking flow.
        </p>
      </div>

      {state.reservations.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-10 text-center text-sm text-[#5C635A]">
          No table reservations yet. Bookings from the customer menu appear here.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {state.reservations.map((res) => (
          <div
            key={res.id}
            className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold bg-[#FAF1D2] text-[#203D32] px-2.5 py-1 rounded-full">
                  {res.code}
                </span>
                <span className="text-xs font-semibold capitalize px-2.5 py-0.5 rounded-full bg-[#E5ECE0] text-[#203D32]">
                  {res.status}
                </span>
              </div>
              <h3 className="font-editorial text-lg font-semibold text-[#203D32] mt-3">
                {res.customerName} · {res.partySize} Guests
              </h3>
              <p className="text-xs text-[#5C635A] mt-1 flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-[#F47745]" />
                {res.date} at {res.timeSlot} · {res.tablePreference}
              </p>
              <p className="text-xs text-[#5C635A] mt-1">
                Phone: {res.customerPhone}
              </p>
              {res.specialRequest && (
                <p className="mt-2 text-xs italic text-[#203D32] bg-[#F8F6F0] rounded-xl px-3 py-2">
                  “{res.specialRequest}”
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-[#203D32]/10 flex flex-wrap gap-2">
              {(['confirmed', 'seated', 'completed'] as ReservationStatus[]).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateReservationStatus(res.id, st)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize ${
                      res.status === st
                        ? 'bg-[#203D32] text-[#F8F6F0]'
                        : 'bg-[#F8F6F0] text-[#203D32] border border-[#203D32]/12'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
              {res.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(res)}
                  className="rounded-xl border border-[#203D32]/15 px-3 py-1.5 text-xs font-medium text-[#DC5D2B] ml-auto"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        destructive
        title={`Cancel reservation ${confirmCancel?.code}?`}
        description={`This releases the ${confirmCancel?.partySize}-guest booking for ${confirmCancel?.customerName}.`}
        confirmLabel="Cancel Booking"
        onCancel={() => setConfirmCancel(null)}
        onConfirm={() => {
          if (confirmCancel) {
            updateReservationStatus(confirmCancel.id, 'cancelled');
          }
          setConfirmCancel(null);
        }}
      />
    </div>
  );
}

export function CustomersDirectoryPanel() {
  const { state } = useMenuPulse();
  const currency = state.restaurant.currencySymbol;

  const customers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string; orders: number; totalSpend: number; lastSeen: string }
    >();
    state.orders.forEach((o) => {
      const key = o.customerName.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.orders += 1;
        existing.totalSpend += o.totalAmount;
      } else {
        map.set(key, {
          name: o.customerName,
          phone: o.customerPhone,
          orders: 1,
          totalSpend: o.totalAmount,
          lastSeen: o.createdAt,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.totalSpend - a.totalSpend);
  }, [state.orders]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
          Customers
        </h1>
        <p className="text-sm text-[#5C635A]">
          Guest profiles automatically built from QR orders & reservations.
        </p>
      </div>

      {customers.length === 0 ? (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-10 text-center text-sm text-[#5C635A]">
          No customer records yet. Profiles are created automatically from real orders.
        </div>
      ) : (
        <div className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8F6F0] border-b border-[#203D32]/10 text-xs text-[#5C635A]">
                <tr>
                  <th className="py-3.5 px-5 font-medium">Guest</th>
                  <th className="py-3.5 px-4 font-medium">Contact</th>
                  <th className="py-3.5 px-4 font-medium">Orders</th>
                  <th className="py-3.5 px-4 font-medium">Lifetime Spend</th>
                  <th className="py-3.5 px-5 font-medium text-right">Last Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#203D32]/8">
                {customers.map((c) => (
                  <tr key={c.name}>
                    <td className="py-3.5 px-5 font-semibold text-[#203D32] flex items-center gap-2.5">
                      <span className="h-8 w-8 rounded-full bg-[#E5ECE0] text-[#203D32] flex items-center justify-center text-xs font-bold">
                        <Users className="h-3.5 w-3.5" />
                      </span>
                      {c.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5C635A]">
                      {c.phone || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold">
                      {c.orders}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#203D32]">
                      {formatCurrency(c.totalSpend, currency)}
                    </td>
                    <td className="py-3.5 px-5 text-right text-xs text-[#5C635A]">
                      {formatRelativeTime(c.lastSeen)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReviewsManagerPanel() {
  const { state, replyToReview, toggleFeatureReview } = useMenuPulse();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const avgRating = (
    state.reviews.reduce((s, r) => s + r.rating, 0) /
    Math.max(1, state.reviews.length)
  ).toFixed(1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
            Customer Reviews
          </h1>
          <p className="text-sm text-[#5C635A]">
            Respond directly to guest feedback submitted from the digital menu.
          </p>
        </div>
        <div className="rounded-2xl bg-[#FAF1D2] border border-[#F2D98C] px-4 py-2 flex items-center gap-2">
          <Star className="h-4 w-4 text-[#F47745] fill-current" />
          <span className="font-mono text-base font-bold text-[#203D32]">
            {avgRating}
          </span>
          <span className="text-xs text-[#5C635A]">
            ({state.reviews.length} reviews)
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {state.reviews.map((rev) => (
          <div
            key={rev.id}
            className="rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-sm text-[#203D32]">
                  {rev.customerName}
                </span>
                {rev.dishName && (
                  <span className="ml-2 text-xs bg-[#E5ECE0] text-[#203D32] px-2.5 py-0.5 rounded-full">
                    {rev.dishName}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-0.5 text-[#F47745]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => toggleFeatureReview(rev.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    rev.featured
                      ? 'bg-[#203D32] text-[#F2D98C]'
                      : 'bg-[#F8F6F0] text-[#5C635A] border border-[#203D32]/12'
                  }`}
                >
                  {rev.featured ? 'Featured' : 'Feature'}
                </button>
              </div>
            </div>

            <p className="text-sm text-[#252824]">{rev.comment}</p>

            {rev.ownerReply ? (
              <div className="rounded-2xl bg-[#F8F6F0] p-3 text-xs text-[#5C635A] border-l-2 border-[#203D32]">
                <strong className="text-[#203D32]">Owner Reply:</strong>{' '}
                {rev.ownerReply}
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyDrafts[rev.id] || ''}
                  onChange={(e) =>
                    setReplyDrafts({ ...replyDrafts, [rev.id]: e.target.value })
                  }
                  placeholder="Write a warm hospitality reply..."
                  className="flex-1 rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const txt = (replyDrafts[rev.id] || '').trim();
                    if (txt) replyToReview(rev.id, txt);
                  }}
                  className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-4 py-2 text-xs font-semibold"
                >
                  Reply
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsAndQrPanel() {
  const { state, updateRestaurantSettings, resetTransactions } = useMenuPulse();
  const [name, setName] = useState(state.restaurant.name);
  const [location, setLocation] = useState(state.restaurant.location);
  const [openingHours, setOpeningHours] = useState(
    state.restaurant.openingHours
  );
  const [upiVpa, setUpiVpa] = useState(state.restaurant.upiVpa);
  const [whatsappNumber, setWhatsappNumber] = useState(
    state.restaurant.whatsappNumber
  );
  const [tableCount, setTableCount] = useState(state.restaurant.tableCount);
  const [selectedTable, setSelectedTable] = useState(12);
  const [qrBaseUrl, setQrBaseUrl] = useState(state.networkOrigin || '');
  const [qrUrl, setQrUrl] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!qrBaseUrl && state.networkOrigin) {
      setQrBaseUrl(state.networkOrigin);
    }
  }, [state.networkOrigin, qrBaseUrl]);

  const activeQrTarget = buildTableMenuUrl(
    selectedTable,
    qrBaseUrl || state.networkOrigin
  );

  useEffect(() => {
    let active = true;
    generateQrDataUrl(activeQrTarget).then((url) => {
      if (active) setQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [activeQrTarget]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateRestaurantSettings({
      name,
      location,
      openingHours,
      upiVpa,
      whatsappNumber,
      tableCount,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-[#203D32]">
            Restaurant Settings & Table QR Generator
          </h1>
          <p className="text-sm text-[#5C635A]">
            Configure restaurant details, payment IDs, and print-ready table QR
            codes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#203D32]/20 bg-[#FFFDF8] px-3.5 py-2 text-xs font-semibold text-[#203D32] hover:bg-[#F1EDE2]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Clear All Transactions (₹0)
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-6 space-y-4"
        >
          <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
            Profile & Integrations
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1">
                Restaurant Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1">
                Opening Hours
              </label>
              <input
                type="text"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#203D32] mb-1">
              Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1">
                UPI VPA (Simulated Test Flow)
              </label>
              <input
                type="text"
                value={upiVpa}
                onChange={(e) => setUpiVpa(e.target.value)}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#203D32] mb-1">
                WhatsApp Order Number
              </label>
              <input
                type="text"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#203D32] mb-1">
                Active Dining Tables (12–15)
              </label>
              <select
                value={tableCount}
                onChange={(e) => setTableCount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#F8F6F0] px-3 py-2 text-sm font-mono font-semibold text-[#203D32]"
              >
                {[12, 13, 14, 15].map((n) => (
                  <option key={n} value={n}>
                    {n} Tables (Table 01 – Table {n})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#203D32] text-[#F8F6F0] px-5 py-2.5 text-sm font-semibold hover:bg-[#2D5244]"
          >
            Save Restaurant Settings
          </button>
        </form>

        {/* Table QR Generator */}
        <div className="lg:col-span-5 rounded-3xl bg-[#FFFDF8] border border-[#203D32]/12 p-6 text-center flex flex-col items-center justify-between">
          <div className="w-full">
            <h2 className="font-editorial text-lg font-semibold text-[#203D32]">
              Table QR Codes (1–{state.restaurant.tableCount})
            </h2>
            <p className="text-xs text-[#5C635A] mt-1">
              Select a table (including Tables 12–{state.restaurant.tableCount}) to generate its QR code.
            </p>
            <div className="mt-4 grid grid-cols-5 gap-1.5">
              {Array.from(
                { length: state.restaurant.tableCount },
                (_, i) => i + 1
              ).map((num) => {
                const active = selectedTable === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setSelectedTable(num)}
                    className={`rounded-xl py-1.5 font-mono text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#203D32] text-[#F2D98C]'
                        : 'bg-[#F8F6F0] text-[#203D32] border border-[#203D32]/12 hover:bg-[#F1EDE2]'
                    }`}
                  >
                    T{String(num).padStart(2, '0')}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="my-4 rounded-2xl bg-[#F8F6F0] p-4 border border-[#203D32]/10 w-full">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`Table ${selectedTable} QR`}
                className="w-40 h-40 mx-auto rounded-lg"
              />
            ) : (
              <div className="w-40 h-40 bg-[#F1EDE2] animate-pulse rounded-lg mx-auto" />
            )}
            <p className="font-mono text-[11px] text-[#203D32] mt-2 break-all">
              {activeQrTarget}
            </p>
            <div className="mt-3 text-left">
              <label className="block text-[11px] font-semibold text-[#5C635A] mb-1">
                Mobile QR Base URL (LAN IP or Public URL)
              </label>
              <input
                type="text"
                value={qrBaseUrl}
                onChange={(e) => setQrBaseUrl(e.target.value)}
                placeholder={state.networkOrigin || 'http://10.x.x.x:5173'}
                className="w-full rounded-xl border border-[#203D32]/15 bg-[#FFFDF8] px-3 py-1.5 font-mono text-xs text-[#203D32]"
              />
              <p className="text-[10px] text-[#5C635A] mt-1">
                Auto-uses your PC’s Wi-Fi IP instead of localhost. Keep your
                phone on the same Wi-Fi (or paste a public tunnel/domain URL).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 justify-center w-full">
            {qrUrl && (
              <a
                href={qrUrl}
                download={`table-${selectedTable}-menupulse-qr.png`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#203D32] text-[#F8F6F0] px-4 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </a>
            )}
            <Link
              to={`/menu?table=${selectedTable}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F47745] text-[#FFFDF8] px-4 py-2 text-xs font-semibold"
            >
              Open Table Menu
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        destructive
        title="Clear all orders & transactions?"
        description="This deletes all orders, kitchen tickets, payments, reservations, and reviews from SQLite so the dashboard resets to 0 orders and ₹0 revenue."
        confirmLabel="Clear Transactions"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          await resetTransactions();
          setConfirmReset(false);
        }}
      />
    </div>
  );
}
