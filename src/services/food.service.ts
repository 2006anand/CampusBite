import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils/format";
import type { CategoryDTO, FoodItemDTO } from "@/types";

export interface FoodQueryFilters {
  search?: string;
  category?: string;
  vegOnly?: boolean;
  nonVegOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  featuredOnly?: boolean;
  includeUnavailable?: boolean;
  sort?: "featured" | "price_asc" | "price_desc" | "newest";
  page?: number;
  limit?: number;
}

function mapFoodItem(item: {
  id: string;
  name: string;
  description: string;
  price: Prisma.Decimal;
  image: string;
  categoryId: string;
  isVeg: boolean;
  allergens: string | null;
  ingredients: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  preparationTime: number;
  category?: { id: string; name: string; slug: string };
}): FoodItemDTO {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    price: Number(item.price),
    image: item.image,
    categoryId: item.categoryId,
    category: item.category,
    isVeg: item.isVeg,
    allergens: item.allergens,
    ingredients: item.ingredients,
    isAvailable: item.isAvailable,
    isFeatured: item.isFeatured,
    preparationTime: item.preparationTime,
  };
}

export async function listCategories(includeInactive = false): Promise<CategoryDTO[]> {
  const categories = await prisma.category.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: { foodItems: true },
      },
    },
  });

  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    image: cat.image,
    isActive: cat.isActive,
    sortOrder: cat.sortOrder,
    _count: cat._count,
  }));
}

export async function listFoodItems(filters: FoodQueryFilters = {}): Promise<{
  items: FoodItemDTO[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(50, Math.max(1, filters.limit ?? 24));
  const skip = (page - 1) * limit;

  const where: Prisma.FoodItemWhereInput = {};

  if (!filters.includeUnavailable) {
    where.category = { isActive: true };
  }

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { ingredients: { contains: q, mode: "insensitive" } },
    ];
  }

  if (filters.category && filters.category !== "all") {
    where.category = {
      OR: [{ id: filters.category }, { slug: filters.category }],
    };
  }

  if (filters.vegOnly && !filters.nonVegOnly) {
    where.isVeg = true;
  } else if (filters.nonVegOnly && !filters.vegOnly) {
    where.isVeg = false;
  }

  if (filters.featuredOnly) {
    where.isFeatured = true;
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.price = {};
    if (filters.minPrice !== undefined) where.price.gte = filters.minPrice;
    if (filters.maxPrice !== undefined) where.price.lte = filters.maxPrice;
  }

  let orderBy: Prisma.FoodItemOrderByWithRelationInput[] = [
    { isAvailable: "desc" },
    { isFeatured: "desc" },
    { createdAt: "desc" },
  ];

  if (filters.sort === "price_asc") {
    orderBy = [{ isAvailable: "desc" }, { price: "asc" }];
  } else if (filters.sort === "price_desc") {
    orderBy = [{ isAvailable: "desc" }, { price: "desc" }];
  } else if (filters.sort === "newest") {
    orderBy = [{ createdAt: "desc" }];
  }

  const [rows, total] = await Promise.all([
    prisma.foodItem.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
    prisma.foodItem.count({ where }),
  ]);

  return {
    items: rows.map(mapFoodItem),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getFoodItemById(id: string): Promise<FoodItemDTO | null> {
  const item = await prisma.foodItem.findUnique({
    where: { id },
    include: {
      category: {
        select: { id: true, name: true, slug: true },
      },
    },
  });
  return item ? mapFoodItem(item) : null;
}

export async function createFoodItem(
  actorId: string,
  data: {
    name: string;
    description: string;
    price: number;
    image: string;
    categoryId: string;
    isVeg: boolean;
    allergens?: string;
    ingredients?: string;
    isAvailable: boolean;
    isFeatured: boolean;
    preparationTime: number;
  }
): Promise<FoodItemDTO> {
  const created = await prisma.foodItem.create({
    data: {
      name: data.name,
      description: data.description,
      price: data.price,
      image: data.image,
      categoryId: data.categoryId,
      isVeg: data.isVeg,
      allergens: data.allergens || null,
      ingredients: data.ingredients || null,
      isAvailable: data.isAvailable,
      isFeatured: data.isFeatured,
      preparationTime: data.preparationTime,
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: "FOOD_CREATED",
      entityType: "FoodItem",
      entityId: created.id,
      metadata: { name: created.name, price: Number(created.price) },
    },
  });

  return mapFoodItem(created);
}

export async function updateFoodItem(
  actorId: string,
  id: string,
  data: Partial<{
    name: string;
    description: string;
    price: number;
    image: string;
    categoryId: string;
    isVeg: boolean;
    allergens: string;
    ingredients: string;
    isAvailable: boolean;
    isFeatured: boolean;
    preparationTime: number;
  }>
): Promise<FoodItemDTO> {
  const updated = await prisma.foodItem.update({
    where: { id },
    data: {
      ...data,
      allergens: data.allergens === "" ? null : data.allergens,
      ingredients: data.ingredients === "" ? null : data.ingredients,
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: "FOOD_UPDATED",
      entityType: "FoodItem",
      entityId: updated.id,
      metadata: { name: updated.name, price: Number(updated.price), isAvailable: updated.isAvailable },
    },
  });

  return mapFoodItem(updated);
}

export async function deleteFoodItem(actorId: string, id: string): Promise<void> {
  const existing = await prisma.foodItem.findUnique({ where: { id } });
  if (!existing) throw new Error("Food item not found");

  await prisma.foodItem.delete({ where: { id } });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: "FOOD_DELETED",
      entityType: "FoodItem",
      entityId: id,
      metadata: { name: existing.name },
    },
  });
}

export async function createCategory(
  actorId: string,
  data: {
    name: string;
    description?: string;
    image?: string;
    isActive?: boolean;
    sortOrder?: number;
  }
): Promise<CategoryDTO> {
  const slug = slugify(data.name);
  const created = await prisma.category.create({
    data: {
      name: data.name,
      slug,
      description: data.description || null,
      image: data.image || null,
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 0,
    },
    include: { _count: { select: { foodItems: true } } },
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: created.id,
      metadata: { name: created.name },
    },
  });

  return created;
}

export async function updateCategory(
  actorId: string,
  id: string,
  data: Partial<{
    name: string;
    description: string;
    image: string;
    isActive: boolean;
    sortOrder: number;
  }>
): Promise<CategoryDTO> {
  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...data,
      slug: data.name ? slugify(data.name) : undefined,
      description: data.description === "" ? null : data.description,
      image: data.image === "" ? null : data.image,
    },
    include: { _count: { select: { foodItems: true } } },
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: updated.id,
      metadata: { name: updated.name, isActive: updated.isActive },
    },
  });

  return updated;
}

export async function deleteCategory(actorId: string, id: string): Promise<void> {
  const count = await prisma.foodItem.count({ where: { categoryId: id } });
  if (count > 0) {
    throw new Error(
      `Cannot delete category while ${count} food item(s) belong to it. Reassign or remove them first.`
    );
  }
  await prisma.category.delete({ where: { id } });
  await prisma.auditLog.create({
    data: {
      actorId,
      action: "CATEGORY_DELETED",
      entityType: "Category",
      entityId: id,
    },
  });
}
