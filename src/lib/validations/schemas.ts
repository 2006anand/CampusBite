import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(100),
});

const safeImageUrl = z
  .string()
  .trim()
  .refine(
    (val) =>
      val.startsWith("/") ||
      val.startsWith("https://") ||
      val.startsWith("http://"),
    "Image must be a relative /path or http(s) URL"
  );

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(50),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  image: safeImageUrl.optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

export const foodItemSchema = z.object({
  name: z.string().trim().min(2, "Food name is required").max(100),
  description: z.string().trim().min(8, "Description is required").max(600),
  price: z.coerce.number().positive("Price must be greater than 0").max(50000),
  image: safeImageUrl.refine((v) => v.length > 0, "Image URL or path is required"),
  categoryId: z.string().min(1, "Category is required"),
  isVeg: z.boolean().default(true),
  allergens: z.string().trim().max(250).optional().or(z.literal("")),
  ingredients: z.string().trim().max(500).optional().or(z.literal("")),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  preparationTime: z.coerce.number().int().min(1).max(120).default(10),
});

export const addToCartSchema = z.object({
  foodItemId: z.string().min(1, "Food item is required"),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(20),
});

export const createOrderSchema = z.object({
  pickupTime: z.string().trim().min(2, "Select a pickup time").max(60),
  specialInstructions: z.string().trim().max(300).optional().or(z.literal("")),
  paymentMethod: z.enum(["RAZORPAY", "CASH"]),
});

export const updateOrderStatusSchema = z.object({
  orderStatus: z.enum([
    "PENDING",
    "CONFIRMED",
    "PREPARING",
    "READY_FOR_PICKUP",
    "COMPLETED",
    "CANCELLED",
    "REJECTED",
  ]),
  rejectionReason: z.string().trim().max(250).optional().or(z.literal("")),
});

export const verifyPaymentSchema = z.object({
  orderId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export const createPaymentOrderSchema = z.object({
  orderId: z.string().min(1, "Order ID is required"),
});

export const cancelPaymentSchema = z.object({
  reason: z.string().trim().max(250).optional().or(z.literal("")),
});

export const refundRequestSchema = z.object({
  amount: z.coerce
    .number()
    .positive("Refund amount must be greater than 0")
    .optional(),
  reason: z
    .string()
    .trim()
    .min(3, "Refund reason is required")
    .max(250),
});

export const canteenSettingsSchema = z.object({
  canteenName: z.string().trim().min(2).max(100),
  isOpen: z.boolean(),
  openingTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
  closingTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
  taxRatePercent: z.coerce.number().min(0).max(30),
  serviceChargeFlat: z.coerce.number().min(0).max(200),
  allowCashPayment: z.boolean(),
  pickupSlots: z.array(z.string().trim().min(2).max(40)).min(1),
  announcementText: z.string().trim().max(250).optional().or(z.literal("")),
  isAnnouncementActive: z.boolean(),
});
