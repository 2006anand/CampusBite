import { prisma } from "@/lib/db/prisma";
import type { CanteenSettingsDTO } from "@/types";

const DEFAULT_SLOTS = [
  "ASAP (10–15 mins)",
  "12:30 PM – 12:45 PM",
  "01:00 PM – 01:15 PM",
  "01:30 PM – 01:45 PM",
  "04:00 PM – 04:15 PM",
  "05:30 PM – 05:45 PM",
];

export async function getCanteenSettings(): Promise<CanteenSettingsDTO> {
  let settings = await prisma.canteenSettings.findUnique({
    where: { id: "default" },
  });

  if (!settings) {
    settings = await prisma.canteenSettings.create({
      data: {
        id: "default",
        pickupSlots: DEFAULT_SLOTS,
      },
    });
  }

  const slots = Array.isArray(settings.pickupSlots)
    ? settings.pickupSlots.map(String)
    : DEFAULT_SLOTS;

  return {
    canteenName: settings.canteenName,
    isOpen: settings.isOpen,
    openingTime: settings.openingTime,
    closingTime: settings.closingTime,
    taxRatePercent: Number(settings.taxRatePercent),
    serviceChargeFlat: Number(settings.serviceChargeFlat),
    allowCashPayment: settings.allowCashPayment,
    pickupSlots: slots,
    announcementText: settings.announcementText,
    isAnnouncementActive: settings.isAnnouncementActive,
  };
}

export async function updateCanteenSettings(
  actorId: string,
  input: CanteenSettingsDTO
): Promise<CanteenSettingsDTO> {
  const updated = await prisma.canteenSettings.upsert({
    where: { id: "default" },
    update: {
      canteenName: input.canteenName,
      isOpen: input.isOpen,
      openingTime: input.openingTime,
      closingTime: input.closingTime,
      taxRatePercent: input.taxRatePercent,
      serviceChargeFlat: input.serviceChargeFlat,
      allowCashPayment: input.allowCashPayment,
      pickupSlots: input.pickupSlots,
      announcementText: input.announcementText || null,
      isAnnouncementActive: input.isAnnouncementActive,
    },
    create: {
      id: "default",
      canteenName: input.canteenName,
      isOpen: input.isOpen,
      openingTime: input.openingTime,
      closingTime: input.closingTime,
      taxRatePercent: input.taxRatePercent,
      serviceChargeFlat: input.serviceChargeFlat,
      allowCashPayment: input.allowCashPayment,
      pickupSlots: input.pickupSlots,
      announcementText: input.announcementText || null,
      isAnnouncementActive: input.isAnnouncementActive,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId,
      action: "SETTINGS_UPDATED",
      entityType: "CanteenSettings",
      entityId: "default",
      metadata: {
        isOpen: updated.isOpen,
        taxRatePercent: Number(updated.taxRatePercent),
        serviceChargeFlat: Number(updated.serviceChargeFlat),
        allowCashPayment: updated.allowCashPayment,
      },
    },
  });

  return getCanteenSettings();
}
