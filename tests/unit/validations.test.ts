import { describe, expect, it } from "vitest";
import {
  addToCartSchema,
  createOrderSchema,
  foodItemSchema,
  registerSchema,
} from "@/lib/validations/schemas";

describe("Zod Validation Schemas", () => {
  it("normalizes and validates student registration", () => {
    const parsed = registerSchema.parse({
      name: "  Riya Patel ",
      email: "RIYA@Campus.EDU ",
      phone: "+91 9876543210",
      password: "Password@123",
    });
    expect(parsed.email).toBe("riya@campus.edu");
    expect(parsed.name).toBe("Riya Patel");
  });

  it("rejects short passwords and invalid emails", () => {
    expect(() =>
      registerSchema.parse({
        name: "Test",
        email: "not-an-email",
        password: "123",
      })
    ).toThrow();
  });

  it("rejects negative prices and empty descriptions on food items", () => {
    expect(() =>
      foodItemSchema.parse({
        name: "Dosa",
        description: "Short",
        price: -10,
        image: "/images/food/masala-dosa.jpg",
        categoryId: "cat1",
      })
    ).toThrow();
  });

  it("rejects invalid cart quantities above 20 or below 1", () => {
    expect(() =>
      addToCartSchema.parse({ foodItemId: "item-1", quantity: 0 })
    ).toThrow();
    expect(() =>
      addToCartSchema.parse({ foodItemId: "item-1", quantity: 25 })
    ).toThrow();
  });

  it("rejects unsupported payment methods at checkout", () => {
    expect(() =>
      createOrderSchema.parse({
        pickupTime: "ASAP",
        paymentMethod: "CRYPTO",
      })
    ).toThrow();
  });

  it("rejects unsafe javascript: URLs in food item image field", () => {
    expect(() =>
      foodItemSchema.parse({
        name: "Masala Dosa",
        description: "Crispy golden rice crepe with potato filling",
        price: 85,
        image: "javascript:alert(1)",
        categoryId: "cat1",
      })
    ).toThrow();
  });
});
