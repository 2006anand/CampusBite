"use client";

import React from "react";
import { Printer, Download } from "lucide-react";
import type { OrderDTO } from "@/types";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { ORDER_STATUS_META } from "@/lib/utils/order-status";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

export function OrderReceiptModal({
  order,
  open,
  onClose,
}: {
  order: OrderDTO | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!order) return null;

  const handleDownloadTxt = () => {
    const lines = [
      "====================================",
      "         CAMPUSBITE RECEIPT         ",
      "         Tap. Order. Eat.           ",
      "====================================",
      `Order Number : ${order.orderNumber}`,
      `Date         : ${formatDateTime(order.createdAt)}`,
      `Student      : ${order.user?.name ?? "Student"}`,
      `Pickup Slot  : ${order.pickupTime}`,
      `Status       : ${ORDER_STATUS_META[order.orderStatus].label}`,
      `Payment      : ${order.paymentMethod} (${order.paymentStatus})`,
      "------------------------------------",
      "ITEMS:",
      ...order.items.map(
        (it) =>
          `${it.quantity}x ${it.itemName} (${formatCurrency(it.unitPrice)}) = ${formatCurrency(it.totalPrice)}`
      ),
      "------------------------------------",
      `Subtotal      : ${formatCurrency(order.subtotal)}`,
      `Tax           : ${formatCurrency(order.tax)}`,
      `Platform Fee  : ${formatCurrency(order.serviceCharge)}`,
      `TOTAL         : ${formatCurrency(order.totalAmount)}`,
      "====================================",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CampusBite-${order.orderNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Receipt — ${order.orderNumber}`}
      description={formatDateTime(order.createdAt)}
    >
      <div className="space-y-4">
        <div className="p-5 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[#777777]">Order Number</span>
            <span className="font-mono font-bold text-[#171717]">
              {order.orderNumber}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#777777]">Pickup Slot</span>
            <span className="font-semibold text-[#171717]">
              {order.pickupTime}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#777777]">Payment</span>
            <span className="font-semibold text-[#171717]">
              {order.paymentMethod} • {order.paymentStatus}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#777777]">Order Status</span>
            <span className="font-semibold text-[#171717]">
              {ORDER_STATUS_META[order.orderStatus].label}
            </span>
          </div>
          {order.specialInstructions && (
            <div className="pt-2 border-t border-[#E5E5DC]">
              <p className="text-xs text-[#777777]">Special Instructions</p>
              <p className="text-xs font-medium text-[#171717] mt-0.5">
                {order.specialInstructions}
              </p>
            </div>
          )}
        </div>

        <div className="border border-[#ECECE6] rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#FAFAF7] text-xs text-[#777777] uppercase">
              <tr>
                <th className="text-left px-4 py-2.5">Item</th>
                <th className="text-center px-2 py-2.5">Qty</th>
                <th className="text-right px-4 py-2.5">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0E8]">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-medium text-[#171717]">
                    {item.itemName}
                    <span className="block text-xs text-[#777777]">
                      {formatCurrency(item.unitPrice)} each
                    </span>
                  </td>
                  <td className="px-2 py-3 text-center font-semibold">
                    {item.quantity}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {formatCurrency(item.totalPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5 text-sm px-1">
          <div className="flex justify-between text-[#777777]">
            <span>Subtotal</span>
            <span>{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#777777]">
            <span>Tax</span>
            <span>{formatCurrency(order.tax)}</span>
          </div>
          <div className="flex justify-between text-[#777777]">
            <span>Platform Fee</span>
            <span>{formatCurrency(order.serviceCharge)}</span>
          </div>
          <div className="flex justify-between font-extrabold text-base text-[#171717] pt-2 border-t border-[#ECECE6]">
            <span>Total Paid / Payable</span>
            <span>{formatCurrency(order.totalAmount)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2 no-print">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => window.print()}
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            onClick={handleDownloadTxt}
          >
            <Download className="w-4 h-4" />
            Download
          </Button>
        </div>
      </div>
    </Modal>
  );
}
