import { MenuPulseState } from '../types/menuPulse';

/**
 * Clean fallback state structure prior to API hydration.
 * Contains zero orders, zero transactions, zero fake customers, and ₹0 revenue.
 */
export const EMPTY_MENUPULSE_STATE: MenuPulseState = {
  restaurant: {
    id: 'rest-green-table',
    name: 'The Green Table',
    tagline: 'Botanical Kitchen, Wood-Fired Bakery & All-Day Cafe',
    location: '14 Lavelle Road, Indiranagar · Bengaluru',
    openingHours: '8:30 AM – 11:00 PM Daily',
    phone: '+91 80 4123 9876',
    whatsappNumber: '919845012345',
    upiVpa: 'thegreentable@okaxis',
    currencySymbol: '₹',
    taxRatePercent: 5,
    serviceChargePercent: 0,
    coverImage: '/images/restaurant-cover.jpg',
    tableCount: 15,
    acceptingOrders: true,
  },
  tables: Array.from({ length: 15 }, (_, i) => ({
    id: `table-${i + 1}`,
    tableNumber: i + 1,
    label: `Table ${String(i + 1).padStart(2, '0')}`,
    capacity: i + 1 >= 12 ? 6 : 4,
  })),
  categories: [],
  dishes: [],
  combos: [],
  recommendations: [],
  orders: [],
  kitchenTickets: [],
  reservations: [],
  reviews: [],
  metrics: {
    totalOrders: 0,
    activeOrders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    todayRevenue: 0,
    totalRevenue: 0,
    paidRevenue: 0,
    averageOrderValue: 0,
    dailySeries: [],
  },
  staff: [],
};
