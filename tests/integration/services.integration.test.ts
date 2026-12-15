import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth/session";
import {
  addToUserCart,
  getUserCartSummary,
  updateCartItemQty,
} from "@/services/cart.service";
import {
  createOrderFromCart,
  getOrderByIdForActor,
  updateOrderStatus,
} from "@/services/order.service";
import {
  createFoodItem,
  deleteFoodItem,
  listFoodItems,
  updateFoodItem,
} from "@/services/food.service";
import { getAdminAnalytics } from "@/services/analytics.service";

describe("CampusBite MySQL Integration Tests", () => {
  let studentAId = "";
  let studentBId = "";
  let adminId = "";
  let categoryId = "";
  let testFoodId = "";
  let createdOrderId = "";

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.startsWith("mysql://")) {
      throw new Error(
        "DATABASE_URL must be configured as a mysql:// connection string for integration tests"
      );
    }

    const admin = await prisma.user.findUnique({
      where: { email: "admin@campusbite.edu" },
    });
    if (!admin) throw new Error("Seeded admin missing — run db:seed first");
    adminId = admin.id;

    const category = await prisma.category.findFirst({
      where: { isActive: true },
    });
    if (!category) throw new Error("Seeded category missing");
    categoryId = category.id;

    const passHash = await hashPassword("Integration@123");
    const sA = await prisma.user.create({
      data: {
        name: "Integration Student A",
        email: `int-a-${Date.now()}@campusbite.edu`,
        passwordHash: passHash,
        role: "STUDENT",
      },
    });
    const sB = await prisma.user.create({
      data: {
        name: "Integration Student B",
        email: `int-b-${Date.now()}@campusbite.edu`,
        passwordHash: passHash,
        role: "STUDENT",
      },
    });
    studentAId = sA.id;
    studentBId = sB.id;
  });

  afterAll(async () => {
    if (createdOrderId) {
      await prisma.order.deleteMany({ where: { id: createdOrderId } });
    }
    if (testFoodId) {
      await prisma.foodItem.deleteMany({ where: { id: testFoodId } });
    }
    await prisma.user.deleteMany({
      where: { id: { in: [studentAId, studentBId].filter(Boolean) } },
    });
    await prisma.$disconnect();
  });

  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("MyCampusPass#99");
    expect(await verifyPassword("MyCampusPass#99", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("creates, updates, and preserves order price snapshot when menu price changes", async () => {
    const food = await createFoodItem(adminId, {
      name: "Integration Test Sandwich",
      description: "Toasted multigrain sandwich for integration verification",
      price: 100,
      image: "/images/food/paneer-burger.jpg",
      categoryId,
      isVeg: true,
      isAvailable: true,
      isFeatured: false,
      preparationTime: 8,
    });
    testFoodId = food.id;

    // Add 2 units to Student A cart
    const cart = await addToUserCart(studentAId, testFoodId, 2);
    expect(cart.itemCount).toBe(2);
    expect(cart.subtotal).toBe(200);

    // Update qty to 3
    const updatedCart = await updateCartItemQty(studentAId, cart.items[0].id, 3);
    expect(updatedCart.subtotal).toBe(300);

    // Create Cash order from DB cart
    const order = await createOrderFromCart(studentAId, {
      pickupTime: "ASAP (10–15 mins)",
      specialInstructions: "No mayo",
      paymentMethod: "CASH",
    });
    createdOrderId = order.id;

    expect(order.subtotal).toBe(300);
    expect(order.items[0].unitPrice).toBe(100);
    expect(order.orderStatus).toBe("PENDING");

    // Cart should be cleared after checkout
    const postCart = await getUserCartSummary(studentAId);
    expect(postCart.items).toHaveLength(0);

    // Admin raises menu price to 150 -> historical order item must remain 100!
    await updateFoodItem(adminId, testFoodId, { price: 150 });
    const fetchedOrder = await getOrderByIdForActor(createdOrderId, {
      id: studentAId,
      role: "STUDENT",
    });
    expect(fetchedOrder.items[0].unitPrice).toBe(100);
    expect(fetchedOrder.subtotal).toBe(300);
  });

  it("blocks empty cart checkout", async () => {
    await expect(
      createOrderFromCart(studentBId, {
        pickupTime: "ASAP",
        paymentMethod: "CASH",
      })
    ).rejects.toThrow("Your cart is empty");
  });

  it("enforces IDOR protection and role-based status transition rules", async () => {
    // Student B cannot view Student A's order
    await expect(
      getOrderByIdForActor(createdOrderId, {
        id: studentBId,
        role: "STUDENT",
      })
    ).rejects.toThrow("Forbidden");

    // Student A cannot mark their own order CONFIRMED or COMPLETED
    await expect(
      updateOrderStatus(createdOrderId, { id: studentAId, role: "STUDENT" }, "CONFIRMED")
    ).rejects.toThrow("Invalid status transition");

    // Kitchen can start preparing -> ready -> completed
    const prep = await updateOrderStatus(
      createdOrderId,
      { id: adminId, role: "KITCHEN" },
      "PREPARING"
    );
    expect(prep.orderStatus).toBe("PREPARING");

    const ready = await updateOrderStatus(
      createdOrderId,
      { id: adminId, role: "KITCHEN" },
      "READY_FOR_PICKUP"
    );
    expect(ready.orderStatus).toBe("READY_FOR_PICKUP");

    const done = await updateOrderStatus(
      createdOrderId,
      { id: adminId, role: "KITCHEN" },
      "COMPLETED"
    );
    expect(done.orderStatus).toBe("COMPLETED");
    expect(done.paymentStatus).toBe("PAID");
  });

  it("rejects adding unavailable food items to cart", async () => {
    await updateFoodItem(adminId, testFoodId, { isAvailable: false });
    await expect(addToUserCart(studentBId, testFoodId, 1)).rejects.toThrow(
      "sold out"
    );

    await deleteFoodItem(adminId, testFoodId);
    testFoodId = "";
  });

  it("computes real database analytics for admin dashboard", async () => {
    const analytics = await getAdminAnalytics(14);
    expect(analytics.summary.totalOrders).toBeGreaterThan(0);
    expect(analytics.summary.activeMenuItems).toBeGreaterThan(0);
    expect(analytics.revenueSeries.length).toBe(14);
  });

  it("performs case-insensitive search via MySQL collation", async () => {
    const lower = await listFoodItems({ search: "dosa" });
    const upper = await listFoodItems({ search: "DOSA" });
    expect(lower.items.some((item) => item.name.includes("Dosa"))).toBe(true);
    expect(upper.items.map((item) => item.id)).toEqual(
      lower.items.map((item) => item.id)
    );
  });
});
