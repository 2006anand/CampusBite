import crypto from "node:crypto";
import { PrismaClient, OrderStatus, PaymentMethod, PaymentStatus, PaymentRecordStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function resolveSeedPassword(
  envKey: string,
  devFallback: string,
  email: string
): string {
  const configured = process.env[envKey]?.trim();
  if (configured) {
    return configured;
  }

  const isProdRuntime =
    process.env.NODE_ENV === "production" ||
    Boolean(process.env.RAILWAY_ENVIRONMENT) ||
    Boolean(process.env.VERCEL);

  if (isProdRuntime) {
    console.warn(
      `[CampusBite Seed] ${envKey} is not set in production; generating a random initial password for ${email}.`
    );
    return crypto.randomBytes(18).toString("base64url");
  }

  return devFallback;
}

async function main() {
  console.log("Seeding CampusBite MySQL database...");

  const adminPassword = resolveSeedPassword(
    "SEED_ADMIN_PASSWORD",
    "Admin@123",
    "admin@campusbite.edu"
  );
  const kitchenPassword = resolveSeedPassword(
    "SEED_KITCHEN_PASSWORD",
    "Kitchen@123",
    "kitchen@campusbite.edu"
  );
  const studentPassword = resolveSeedPassword(
    "SEED_STUDENT_PASSWORD",
    "Student@123",
    "aarav@campusbite.edu"
  );

  const adminHash = await bcrypt.hash(adminPassword, 12);
  const kitchenHash = await bcrypt.hash(kitchenPassword, 12);
  const studentHash = await bcrypt.hash(studentPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@campusbite.edu" },
    update: {},
    create: {
      name: "Canteen Manager",
      email: "admin@campusbite.edu",
      passwordHash: adminHash,
      role: "ADMIN",
      phone: "+91 98765 00001",
    },
  });

  const singleAdminOnly = process.env.SEED_SINGLE_ADMIN === "true";

  const kitchen = singleAdminOnly
    ? null
    : await prisma.user.upsert({
        where: { email: "kitchen@campusbite.edu" },
        update: {},
        create: {
          name: "Chef Vikram",
          email: "kitchen@campusbite.edu",
          passwordHash: kitchenHash,
          role: "KITCHEN",
          phone: "+91 98765 00002",
        },
      });

  const aarav = await prisma.user.upsert({
    where: { email: "aarav@campusbite.edu" },
    update: {},
    create: {
      name: "Aarav Sharma",
      email: "aarav@campusbite.edu",
      passwordHash: studentHash,
      role: "STUDENT",
      phone: "+91 98765 43210",
    },
  });

  const priya = await prisma.user.upsert({
    where: { email: "priya@campusbite.edu" },
    update: {},
    create: {
      name: "Priya Nair",
      email: "priya@campusbite.edu",
      passwordHash: studentHash,
      role: "STUDENT",
      phone: "+91 98765 43211",
    },
  });

  const rohan = await prisma.user.upsert({
    where: { email: "rohan@campusbite.edu" },
    update: {},
    create: {
      name: "Rohan Verma",
      email: "rohan@campusbite.edu",
      passwordHash: studentHash,
      role: "STUDENT",
      phone: "+91 98765 43212",
    },
  });

  await prisma.canteenSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      canteenName: "Bengal College Of Engineering And Technology, Durgapur",
      isOpen: true,
      openingTime: "08:00",
      closingTime: "21:00",
      taxRatePercent: 5.0,
      serviceChargeFlat: 5.0,
      allowCashPayment: true,
      pickupSlots: [
        "ASAP (10–15 mins)",
        "12:30 PM – 12:45 PM",
        "01:00 PM – 01:15 PM",
        "01:30 PM – 01:45 PM",
        "04:00 PM – 04:15 PM",
        "05:30 PM – 05:45 PM",
      ],
      announcementText: null,
      isAnnouncementActive: false,
    },
  });

  const categoriesData = [
    {
      name: "South Indian",
      slug: "south-indian",
      description: "Crispy dosas, steamed idlis, and piping hot sambar",
      image: "/images/food/masala-dosa.jpg",
      sortOrder: 1,
    },
    {
      name: "Burgers & Wraps",
      slug: "burgers-wraps",
      description: "Toasted brioche burgers, kathi rolls, and stone-baked pizzas",
      image: "/images/food/paneer-burger.jpg",
      sortOrder: 2,
    },
    {
      name: "North Indian & Meals",
      slug: "north-indian-meals",
      description: "Hearty campus thalis, chole bhature, and aromatic biryani",
      image: "/images/food/chole-bhature.jpg",
      sortOrder: 3,
    },
    {
      name: "Chinese & Noodles",
      slug: "chinese-noodles",
      description: "Wok-tossed noodles and Indo-Chinese campus favourites",
      image: "/images/food/hakka-noodles.jpg",
      sortOrder: 4,
    },
    {
      name: "Snacks & Chaat",
      slug: "snacks-chaat",
      description: "Crunchy evening snacks, samosa chaat, and quick bites",
      image: "/images/food/samosa-chaat.jpg",
      sortOrder: 5,
    },
    {
      name: "Beverages & Desserts",
      slug: "beverages-desserts",
      description: "Chilled cold coffee, mango lassi, and warm brownies",
      image: "/images/food/cold-coffee.jpg",
      sortOrder: 6,
    },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of categoriesData) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        image: cat.image,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: cat,
    });
    categoryMap.set(cat.slug, record.id);
  }

  const foodItemsData = [
    {
      id: "cb-masala-dosa",
      name: "Crispy Ghee Masala Dosa",
      description:
        "Golden fermented rice crepe roasted with pure ghee, filled with spiced potato masala, served with coconut chutney and hot lentil sambar.",
      price: 80.0,
      image: "/images/food/masala-dosa.jpg",
      categorySlug: "south-indian",
      isVeg: true,
      allergens: "Dairy (Ghee)",
      ingredients: "Rice batter, urad dal, potato, mustard seeds, curry leaves, ghee, coconut",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 10,
    },
    {
      id: "cb-paneer-burger",
      name: "Crispy Paneer Makhani Burger",
      description:
        "Panko-crusted spiced cottage cheese patty with melted cheddar, crisp iceberg lettuce, red onions, and smoky herb sauce in a toasted brioche bun.",
      price: 115.0,
      image: "/images/food/paneer-burger.jpg",
      categorySlug: "burgers-wraps",
      isVeg: true,
      allergens: "Gluten, Dairy, Soy",
      ingredients: "Brioche bun, paneer, cheddar cheese, lettuce, tomato, herb mayo",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 12,
    },
    {
      id: "cb-cold-coffee",
      name: "Iced Caramel Cold Coffee",
      description:
        "Double-shot espresso blended with chilled milk, vanilla ice cream, and roasted caramel drizzle. The ultimate library study companion.",
      price: 75.0,
      image: "/images/food/cold-coffee.jpg",
      categorySlug: "beverages-desserts",
      isVeg: true,
      allergens: "Dairy",
      ingredients: "Arabica espresso, chilled milk, caramel syrup, cream foam",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 5,
    },
    {
      id: "cb-hakka-noodles",
      name: "Street-Style Veg Hakka Noodles",
      description:
        "Wok-tossed noodles stir-fried on high flame with crunchy bell peppers, cabbage, spring onions, garlic, and light soy.",
      price: 105.0,
      image: "/images/food/hakka-noodles.jpg",
      categorySlug: "chinese-noodles",
      isVeg: true,
      allergens: "Gluten, Soy, Sesame",
      ingredients: "Wheat noodles, red & yellow bell peppers, carrot, cabbage, soy sauce, garlic",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 12,
    },
    {
      id: "cb-chole-bhature",
      name: "Old Delhi Chole Bhature",
      description:
        "Two fluffy golden bhature paired with slow-simmered Amritsari chickpea curry, tangy pickled onions, and fresh mint chutney.",
      price: 60.0,
      image: "/images/food/chole-bhature.jpg",
      categorySlug: "north-indian-meals",
      isVeg: true,
      allergens: "Gluten, Dairy",
      ingredients: "Chickpeas, refined flour, whole spices, ginger, coriander, mint",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 14,
    },
    {
      id: "cb-chicken-biryani",
      name: "Hyderabadi Chicken Dum Biryani",
      description:
        "Fragrant aged basmati rice layered with spiced marinated chicken, saffron milk, crispy fried onions, and cool cucumber raita.",
      price: 165.0,
      image: "/images/food/chicken-biryani.jpg",
      categorySlug: "north-indian-meals",
      isVeg: false,
      allergens: "Dairy (Ghee, Yogurt)",
      ingredients: "Basmati rice, chicken, saffron, yogurt, caramelized onions, mint, garam masala",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 15,
    },
    {
      id: "cb-samosa-chaat",
      name: "Tangy Samosa Chaat Bowl",
      description:
        "Crushed crisp Punjabi samosas layered with spiced chickpeas, whipped yogurt, sweet tamarind glaze, green chutney, and crunchy sev.",
      price: 60.0,
      image: "/images/food/samosa-chaat.jpg",
      categorySlug: "snacks-chaat",
      isVeg: true,
      allergens: "Gluten, Dairy",
      ingredients: "Potato samosa, chickpeas, yogurt, tamarind, mint, pomegranate, sev",
      isAvailable: true,
      isFeatured: false,
      preparationTime: 7,
    },
    {
      id: "cb-margherita-pizza",
      name: "Personal Margherita Pizza",
      description:
        "8-inch hand-stretched crust topped with San Marzano style tomato sauce, fresh mozzarella, extra-virgin olive oil, and basil leaves.",
      price: 145.0,
      image: "/images/food/margherita-pizza.jpg",
      categorySlug: "burgers-wraps",
      isVeg: true,
      allergens: "Gluten, Dairy",
      ingredients: "Pizza dough, tomato sauce, mozzarella cheese, fresh basil, olive oil",
      isAvailable: true,
      isFeatured: false,
      preparationTime: 15,
    },
    {
      id: "cb-paneer-roll",
      name: "Charred Paneer Tikka Kathi Roll",
      description:
        "Smoky tandoori paneer cubes wrapped in a flaky paratha with crunchy onions, chaat masala, and house mint-yogurt dip.",
      price: 95.0,
      image: "/images/food/paneer-roll.jpg",
      categorySlug: "burgers-wraps",
      isVeg: true,
      allergens: "Gluten, Dairy",
      ingredients: "Paratha, paneer tikka, capsicum, red onion, mint chutney",
      isAvailable: true,
      isFeatured: false,
      preparationTime: 10,
    },
    {
      id: "cb-mango-lassi",
      name: "Alphonso Mango Lassi",
      description:
        "Thick creamy yogurt smoothie blended with sweet Alphonso mango pulp, a pinch of cardamom, and crushed pistachios.",
      price: 70.0,
      image: "/images/food/mango-lassi.jpg",
      categorySlug: "beverages-desserts",
      isVeg: true,
      allergens: "Dairy, Tree Nuts (Pistachio)",
      ingredients: "Fresh curd, Alphonso mango pulp, sugar, green cardamom, pistachios",
      isAvailable: true,
      isFeatured: false,
      preparationTime: 4,
    },
    {
      id: "cb-chocolate-brownie",
      name: "Warm Belgian Fudge Brownie",
      description:
        "Rich, gooey dark chocolate brownie served warm with a light cocoa dust and dark chocolate drizzle.",
      price: 65.0,
      image: "/images/food/chocolate-brownie.jpg",
      categorySlug: "beverages-desserts",
      isVeg: true,
      allergens: "Gluten, Dairy, Soy",
      ingredients: "Dark chocolate, butter, flour, cocoa powder, cane sugar",
      isAvailable: true,
      isFeatured: false,
      preparationTime: 5,
    },
    {
      id: "cb-combo-feast",
      name: "CampusBite Study Break Combo",
      description:
        "Complete student value meal: Crispy Paneer Burger, salted fries, spiced rice bowl sampler, and chilled Cold Coffee.",
      price: 185.0,
      image: "/images/food/hero-feast.jpg",
      categorySlug: "north-indian-meals",
      isVeg: true,
      allergens: "Gluten, Dairy, Soy",
      ingredients: "Paneer burger, potato fries, rice bowl, iced coffee",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 15,
    },
    {
      id: "cb-veg-momos",
      name: "Steamed Veg Momos (8 pcs)",
      description:
        "Delicate steamed dumplings stuffed with seasoned cabbage, carrot, paneer, and spring onions, served with fiery red garlic chutney.",
      price: 100.0,
      image: "/images/food/momos.jpg",
      categorySlug: "chinese-noodles",
      isVeg: true,
      allergens: "Gluten, Soy",
      ingredients: "Refined flour, cabbage, carrot, paneer, ginger, garlic, red chilli chutney",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 10,
    },
    {
      id: "cb-pav-bhaji",
      name: "Mumbai Butter Pav Bhaji",
      description:
        "Rich spiced mashed vegetable bhaji topped with melting butter, served with two toasted golden pav buns, chopped onions, and lemon.",
      price: 100.0,
      image: "/images/food/pav-bhaji.jpg",
      categorySlug: "snacks-chaat",
      isVeg: true,
      allergens: "Gluten, Dairy",
      ingredients: "Potato, cauliflower, green peas, tomato, pav bhaji masala, butter, pav buns",
      isAvailable: true,
      isFeatured: true,
      preparationTime: 12,
    },
    {
      id: "cb-sattu-paratha",
      name: "Bihari Sattu Paratha (2 pcs)",
      description:
        "Whole-wheat parathas stuffed with roasted spiced gram flour (sattu), mustard oil, ajwain, and herbs, served with fresh curd and pickle.",
      price: 60.0,
      image: "/images/food/sattu-paratha.jpg",
      categorySlug: "north-indian-meals",
      isVeg: true,
      allergens: "Gluten, Dairy (Curd)",
      ingredients: "Whole wheat flour, roasted sattu, onion, green chilli, ajwain, pickle, curd",
      isAvailable: true,
      isFeatured: false,
      preparationTime: 10,
    },
    {
      id: "cb-bread-omelette",
      name: "Masala Bread Omelette",
      description:
        "Fluffy two-egg masala omelette toasted with buttered bread slices, onions, coriander, and black pepper.",
      price: 50.0,
      image: "/images/food/bread-omelette.jpg",
      categorySlug: "snacks-chaat",
      isVeg: false,
      allergens: "Egg, Gluten, Dairy",
      ingredients: "Eggs, bread slices, butter, onion, green chilli, coriander, pepper",
      isAvailable: true,
      isFeatured: false,
      preparationTime: 6,
    },
  ];

  for (const item of foodItemsData) {
    const categoryId = categoryMap.get(item.categorySlug)!;
    await prisma.foodItem.upsert({
      where: { id: item.id },
      update: {
        name: item.name,
        description: item.description,
        price: item.price,
        image: item.image,
        categoryId,
        isVeg: item.isVeg,
        allergens: item.allergens,
        ingredients: item.ingredients,
        isAvailable: item.isAvailable,
        isFeatured: item.isFeatured,
        preparationTime: item.preparationTime,
      },
      create: {
        id: item.id,
        name: item.name,
        description: item.description,
        price: item.price,
        image: item.image,
        categoryId,
        isVeg: item.isVeg,
        allergens: item.allergens,
        ingredients: item.ingredients,
        isAvailable: item.isAvailable,
        isFeatured: item.isFeatured,
        preparationTime: item.preparationTime,
      },
    });
  }

  const existingOrders = await prisma.order.count();
  if (existingOrders === 0) {
    const now = Date.now();
    const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);
    const daysAgo = (d: number) => new Date(now - d * 24 * 60 * 60 * 1000);

    const sampleOrders: Array<{
      orderNumber: string;
      userId: string;
      status: OrderStatus;
      paymentMethod: PaymentMethod;
      paymentStatus: PaymentStatus;
      pickupTime: string;
      specialInstructions?: string;
      createdAt: Date;
      items: Array<{ id: string; name: string; price: number; qty: number }>;
    }> = [
      {
        orderNumber: "CB-1201-1001",
        userId: aarav.id,
        status: "COMPLETED",
        paymentMethod: "RAZORPAY",
        paymentStatus: "PAID",
        pickupTime: "12:30 PM – 12:45 PM",
        specialInstructions: "Extra coconut chutney please",
        createdAt: daysAgo(6),
        items: [
          { id: "cb-masala-dosa", name: "Crispy Ghee Masala Dosa", price: 85, qty: 2 },
          { id: "cb-cold-coffee", name: "Iced Caramel Cold Coffee", price: 75, qty: 1 },
        ],
      },
      {
        orderNumber: "CB-1202-1002",
        userId: priya.id,
        status: "COMPLETED",
        paymentMethod: "RAZORPAY",
        paymentStatus: "PAID",
        pickupTime: "01:00 PM – 01:15 PM",
        createdAt: daysAgo(5),
        items: [
          { id: "cb-chicken-biryani", name: "Hyderabadi Chicken Dum Biryani", price: 165, qty: 1 },
          { id: "cb-mango-lassi", name: "Alphonso Mango Lassi", price: 70, qty: 1 },
        ],
      },
      {
        orderNumber: "CB-1203-1003",
        userId: rohan.id,
        status: "COMPLETED",
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        pickupTime: "04:00 PM – 04:15 PM",
        createdAt: daysAgo(3),
        items: [
          { id: "cb-samosa-chaat", name: "Tangy Samosa Chaat Bowl", price: 60, qty: 2 },
          { id: "cb-chocolate-brownie", name: "Warm Belgian Fudge Brownie", price: 65, qty: 1 },
        ],
      },
      {
        orderNumber: "CB-1204-1004",
        userId: aarav.id,
        status: "COMPLETED",
        paymentMethod: "RAZORPAY",
        paymentStatus: "PAID",
        pickupTime: "01:30 PM – 01:45 PM",
        createdAt: daysAgo(1),
        items: [
          { id: "cb-paneer-burger", name: "Crispy Paneer Makhani Burger", price: 115, qty: 2 },
          { id: "cb-hakka-noodles", name: "Street-Style Veg Hakka Noodles", price: 105, qty: 1 },
        ],
      },
      {
        orderNumber: "CB-1205-2001",
        userId: priya.id,
        status: "READY_FOR_PICKUP",
        paymentMethod: "RAZORPAY",
        paymentStatus: "PAID",
        pickupTime: "ASAP (10–15 mins)",
        specialInstructions: "Less spicy",
        createdAt: hoursAgo(1),
        items: [
          { id: "cb-margherita-pizza", name: "Personal Margherita Pizza", price: 145, qty: 1 },
          { id: "cb-cold-coffee", name: "Iced Caramel Cold Coffee", price: 75, qty: 1 },
        ],
      },
      {
        orderNumber: "CB-1205-2002",
        userId: aarav.id,
        status: "PREPARING",
        paymentMethod: "RAZORPAY",
        paymentStatus: "PAID",
        pickupTime: "ASAP (10–15 mins)",
        specialInstructions: "Make dosa extra crisp",
        createdAt: hoursAgo(0.4),
        items: [
          { id: "cb-masala-dosa", name: "Crispy Ghee Masala Dosa", price: 85, qty: 1 },
          { id: "cb-paneer-roll", name: "Charred Paneer Tikka Kathi Roll", price: 95, qty: 1 },
        ],
      },
      {
        orderNumber: "CB-1205-2003",
        userId: rohan.id,
        status: "CONFIRMED",
        paymentMethod: "CASH",
        paymentStatus: "PENDING",
        pickupTime: "04:00 PM – 04:15 PM",
        createdAt: hoursAgo(0.2),
        items: [
          { id: "cb-chole-bhature", name: "Old Delhi Chole Bhature", price: 110, qty: 1 },
          { id: "cb-mango-lassi", name: "Alphonso Mango Lassi", price: 70, qty: 1 },
        ],
      },
    ];

    for (const o of sampleOrders) {
      const subtotal = o.items.reduce((s, it) => s + it.price * it.qty, 0);
      const tax = Math.round(subtotal * 0.05 * 100) / 100;
      const serviceCharge = 5;
      const totalAmount = Math.round((subtotal + tax + serviceCharge) * 100) / 100;

      const created = await prisma.order.create({
        data: {
          orderNumber: o.orderNumber,
          userId: o.userId,
          subtotal,
          tax,
          serviceCharge,
          totalAmount,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.paymentStatus,
          orderStatus: o.status,
          pickupTime: o.pickupTime,
          specialInstructions: o.specialInstructions ?? null,
          createdAt: o.createdAt,
          items: {
            create: o.items.map((it) => ({
              foodItemId: it.id,
              itemName: it.name,
              unitPrice: it.price,
              quantity: it.qty,
              totalPrice: it.price * it.qty,
            })),
          },
        },
      });

      if (o.paymentMethod === "RAZORPAY") {
        await prisma.payment.create({
          data: {
            orderId: created.id,
            provider: "RAZORPAY",
            providerOrderId: `order_seed_${created.orderNumber}`,
            providerPaymentId:
              o.paymentStatus === "PAID" ? `pay_seed_${created.orderNumber}` : null,
            amount: totalAmount,
            status:
              o.paymentStatus === "PAID"
                ? PaymentRecordStatus.CAPTURED
                : PaymentRecordStatus.CREATED,
            signatureVerified: o.paymentStatus === "PAID",
            createdAt: o.createdAt,
          },
        });
      }
    }

    await prisma.notification.createMany({
      data: [
        {
          userId: aarav.id,
          title: "Order CB-1205-2002 is being prepared",
          message: "Chef Vikram started preparing your Crispy Ghee Masala Dosa & Paneer Roll.",
          type: "ORDER_UPDATE",
          isRead: false,
        },
        {
          userId: priya.id,
          title: "Order CB-1205-2001 Ready for Pickup!",
          message: "Your Personal Margherita Pizza & Cold Coffee are waiting at Counter 1.",
          type: "ORDER_READY",
          isRead: false,
        },
      ],
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SEED_INITIALIZED",
        entityType: "SYSTEM",
        entityId: "default",
        metadata: {
          seededBy: admin.email,
          kitchenStaff: kitchen?.email ?? null,
          singleAdminOnly,
        },
      },
    });
  }

  console.log("CampusBite seed complete!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
