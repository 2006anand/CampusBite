import { prisma } from "@/lib/db/prisma";
import { calculateOrderPricing, roundMoney } from "@/lib/utils/format";
import { isRazorpayConfigured } from "@/lib/payments/razorpay";
import { getCanteenSettings } from "@/services/settings.service";
import type { CartItemDTO, CartSummaryDTO } from "@/types";

export class CartError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function ensureCart(userId: string) {
  let cart = await prisma.cart.findUnique({ where: { userId } });
  if (!cart) {
    cart = await prisma.cart.create({ data: { userId } });
  }
  return cart;
}

export async function getUserCartSummary(userId: string): Promise<CartSummaryDTO> {
  const [cart, settings] = await Promise.all([
    prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            foodItem: {
              include: {
                category: {
                  select: { id: true, name: true, slug: true },
                },
              },
            },
          },
        },
      },
    }),
    getCanteenSettings(),
  ]);

  const items: CartItemDTO[] = (cart?.items ?? []).map((ci) => {
    const price = Number(ci.foodItem.price);
    return {
      id: ci.id,
      foodItemId: ci.foodItemId,
      quantity: ci.quantity,
      lineTotal: roundMoney(price * ci.quantity),
      foodItem: {
        id: ci.foodItem.id,
        name: ci.foodItem.name,
        description: ci.foodItem.description,
        price,
        image: ci.foodItem.image,
        categoryId: ci.foodItem.categoryId,
        category: ci.foodItem.category,
        isVeg: ci.foodItem.isVeg,
        allergens: ci.foodItem.allergens,
        ingredients: ci.foodItem.ingredients,
        isAvailable: ci.foodItem.isAvailable,
        isFeatured: ci.foodItem.isFeatured,
        preparationTime: ci.foodItem.preparationTime,
      },
    };
  });

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const rawSubtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const pricing = calculateOrderPricing(
    rawSubtotal,
    settings.taxRatePercent,
    settings.serviceChargeFlat
  );

  return {
    items,
    itemCount,
    subtotal: pricing.subtotal,
    tax: pricing.tax,
    serviceCharge: pricing.serviceCharge,
    totalAmount: pricing.totalAmount,
    taxRatePercent: settings.taxRatePercent,
    allowCashPayment: settings.allowCashPayment,
    razorpayConfigured: isRazorpayConfigured(),
    isCanteenOpen: settings.isOpen,
    pickupSlots: settings.pickupSlots,
  };
}

export async function addToUserCart(
  userId: string,
  foodItemId: string,
  quantity: number
): Promise<CartSummaryDTO> {
  const foodItem = await prisma.foodItem.findUnique({
    where: { id: foodItemId },
    include: { category: true },
  });

  if (!foodItem || !foodItem.category.isActive) {
    throw new CartError("Food item not found", 404);
  }

  if (!foodItem.isAvailable) {
    throw new CartError("This item is currently sold out", 400);
  }

  const cart = await ensureCart(userId);
  const existing = await prisma.cartItem.findUnique({
    where: {
      cartId_foodItemId: {
        cartId: cart.id,
        foodItemId,
      },
    },
  });

  const newQty = (existing?.quantity ?? 0) + quantity;
  if (newQty > 20) {
    throw new CartError("Maximum 20 units per item allowed in a single order", 400);
  }

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: newQty },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        foodItemId,
        quantity,
      },
    });
  }

  return getUserCartSummary(userId);
}

export async function updateCartItemQty(
  userId: string,
  cartItemId: string,
  quantity: number
): Promise<CartSummaryDTO> {
  const cartItem = await prisma.cartItem.findUnique({
    where: { id: cartItemId },
    include: { cart: true, foodItem: true },
  });

  if (!cartItem || cartItem.cart.userId !== userId) {
    throw new CartError("Cart item not found", 404);
  }

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: cartItemId } });
  } else {
    if (!cartItem.foodItem.isAvailable) {
      throw new CartError("Item is currently unavailable", 400);
    }
    await prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity },
    });
  }

  return getUserCartSummary(userId);
}

export async function removeCartItem(
  userId: string,
  cartItemId: string
): Promise<CartSummaryDTO> {
  const cartItem = await prisma.cartItem.findUnique({
    where: { id: cartItemId },
    include: { cart: true },
  });

  if (!cartItem || cartItem.cart.userId !== userId) {
    throw new CartError("Cart item not found", 404);
  }

  await prisma.cartItem.delete({ where: { id: cartItemId } });
  return getUserCartSummary(userId);
}
