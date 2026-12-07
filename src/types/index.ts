import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  UserRole,
} from "@prisma/client";

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  _count?: { foodItems: number };
}

export interface FoodItemDTO {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  isVeg: boolean;
  allergens: string | null;
  ingredients: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  preparationTime: number;
}

export interface CartItemDTO {
  id: string;
  foodItemId: string;
  quantity: number;
  lineTotal: number;
  foodItem: FoodItemDTO;
}

export interface CartSummaryDTO {
  items: CartItemDTO[];
  itemCount: number;
  subtotal: number;
  tax: number;
  serviceCharge: number;
  totalAmount: number;
  taxRatePercent: number;
  allowCashPayment: boolean;
  razorpayConfigured: boolean;
  isCanteenOpen: boolean;
  pickupSlots: string[];
}

export interface OrderItemDTO {
  id: string;
  foodItemId: string | null;
  itemName: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  subtotal: number;
  tax: number;
  serviceCharge: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  rejectionReason: string | null;
  pickupTime: string;
  specialInstructions: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
}

export interface NotificationDTO {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface SessionUserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  image: string | null;
}

export interface CanteenSettingsDTO {
  canteenName: string;
  isOpen: boolean;
  openingTime: string;
  closingTime: string;
  taxRatePercent: number;
  serviceChargeFlat: number;
  allowCashPayment: boolean;
  pickupSlots: string[];
  announcementText: string | null;
  isAnnouncementActive: boolean;
}
