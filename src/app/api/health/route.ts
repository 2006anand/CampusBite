import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isRazorpayConfigured } from "@/lib/payments/razorpay";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [categories, foodItems, settings] = await Promise.all([
      prisma.category.count({ where: { isActive: true } }),
      prisma.foodItem.count({ where: { isAvailable: true } }),
      prisma.canteenSettings.findUnique({
        where: { id: "default" },
        select: { isOpen: true, canteenName: true },
      }),
    ]);

    return NextResponse.json({
      status: "ok",
      database: "connected",
      canteen: settings?.canteenName ?? "CampusBite",
      isOpen: settings?.isOpen ?? true,
      activeCategories: categories,
      availableDishes: foodItems,
      integrations: {
        razorpay: isRazorpayConfigured(),
        googleOAuth: Boolean(
          process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ),
        cloudinary: Boolean(
          process.env.CLOUDINARY_CLOUD_NAME &&
            process.env.CLOUDINARY_API_KEY &&
            process.env.CLOUDINARY_API_SECRET
        ),
      },
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
