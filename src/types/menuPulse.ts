export type DietaryType = 'veg' | 'non-veg';

export type RecommendationLabel =
  | 'Frequently ordered together'
  | 'Perfect pairing'
  | 'Customers also enjoy';

export type StaffRole = 'owner' | 'manager' | 'cashier' | 'kitchen';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active?: boolean;
}

export interface DiningTable {
  id: string;
  tableNumber: number;
  label: string;
  capacity: number;
}

export interface CustomisationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface CustomisationGroup {
  id: string;
  title: string;
  type: 'single' | 'multiple' | 'removal';
  required?: boolean;
  options: CustomisationOption[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  visible: boolean;
}

export interface Dish {
  id: string;
  name: string;
  description: string;
  price: number;
  categoryId: string;
  dietary: DietaryType;
  image: string;
  available: boolean;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  prepTimeMins: number;
  tags: string[];
  featured?: boolean;
  ordersCount: number;
  customisationGroups: CustomisationGroup[];
}

export interface RecommendationRule {
  dishId: string;
  recommendedDishId: string;
  label: RecommendationLabel;
  priority: number;
}

export interface ComboPackage {
  id: string;
  name: string;
  tagline: string;
  dishIds: string[];
  comboPrice: number;
  active: boolean;
  ordersCount: number;
  badgeText?: string;
}

export interface SelectedCustomisation {
  groupId: string;
  groupTitle: string;
  optionId: string;
  optionLabel: string;
  priceDelta: number;
}

export interface CartItem {
  cartItemId: string;
  type: 'dish' | 'combo';
  dishId?: string;
  comboId?: string;
  name: string;
  image: string;
  basePrice: number;
  quantity: number;
  selectedCustomisations: SelectedCustomisation[];
  specialInstructions?: string;
  dietary?: DietaryType;
  comboDishNames?: string[];
}

export type OrderType = 'dine_in' | 'takeaway' | 'delivery';

export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type PaymentMethod = 'upi' | 'cash' | 'card' | 'counter' | 'whatsapp';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'refunded';

export type KotStatus = 'queued' | 'preparing' | 'ready' | 'served';

export interface OrderItemSnapshot {
  id?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  customisationsSummary: string[];
  specialInstructions?: string;
  type: 'dish' | 'combo';
  dishId?: string;
  comboId?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  tableNumber: string;
  orderType: OrderType;
  customerName: string;
  customerPhone: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  discountReason?: string;
  taxRatePercent: number;
  taxAmount: number;
  packagingOrServiceFee: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  transactionRef?: string;
  kotNumber?: string;
  kotStatus?: KotStatus;
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

export interface KitchenTicket {
  id: string;
  kotNumber: string;
  orderId: string;
  orderNumber: string;
  tableNumber: string;
  orderType: OrderType;
  status: KotStatus;
  customerName: string;
  notes?: string;
  items: Array<{
    name: string;
    quantity: number;
    customisationsSummary: string[];
    specialInstructions?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export type ReservationStatus = 'confirmed' | 'seated' | 'completed' | 'cancelled';

export interface Reservation {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  date: string;
  timeSlot: string;
  partySize: number;
  tablePreference: string;
  specialRequest?: string;
  status: ReservationStatus;
  createdAt: string;
}

export interface CustomerReview {
  id: string;
  customerName: string;
  dishName?: string;
  rating: number;
  comment: string;
  tags: string[];
  createdAt: string;
  ownerReply?: string;
  featured?: boolean;
}

export interface RestaurantSettings {
  id?: string;
  name: string;
  tagline: string;
  location: string;
  openingHours: string;
  phone: string;
  whatsappNumber: string;
  upiVpa: string;
  currencySymbol: string;
  taxRatePercent: number;
  serviceChargePercent: number;
  coverImage: string;
  tableCount: number;
  acceptingOrders: boolean;
}

export interface AnalyticsSnapshot {
  dateLabel: string;
  revenue: number;
  orders: number;
  avgOrderValue: number;
}

export interface DashboardMetrics {
  totalOrders: number;
  activeOrders: number;
  pendingOrders: number;
  completedOrders: number;
  todayRevenue: number;
  totalRevenue: number;
  paidRevenue: number;
  averageOrderValue: number;
  dailySeries: AnalyticsSnapshot[];
}

export interface MenuPulseState {
  restaurant: RestaurantSettings;
  networkOrigin?: string;
  tables: DiningTable[];
  categories: Category[];
  dishes: Dish[];
  combos: ComboPackage[];
  recommendations: RecommendationRule[];
  orders: Order[];
  kitchenTickets: KitchenTicket[];
  reservations: Reservation[];
  reviews: CustomerReview[];
  metrics: DashboardMetrics;
  staff: StaffUser[];
}
