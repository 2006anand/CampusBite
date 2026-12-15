"use client";

import React from "react";
import Link from "next/link";
import { Banknote, Printer, QrCode, Receipt } from "lucide-react";
import type { OrderDTO } from "@/types";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";

export function CustomQrBill({
  order,
  allowCashFallback = false,
  switchingToCash = false,
  onSwitchToCash,
  myOrdersHref,
  showHeader = true,
}: {
  order: OrderDTO;
  allowCashFallback?: boolean;
  switchingToCash?: boolean;
  onSwitchToCash?: () => void | Promise<void>;
  myOrdersHref?: string;
  showHeader?: boolean;
}) {
  return (
    <div className="space-y-6">
      {showHeader && (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF3BF] border border-[#FFD43B] flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 text-[#171717]" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#777777]">
                Order {order.orderNumber} Saved
              </span>
              <h1 className="text-2xl font-extrabold text-[#171717] mt-0.5">
                Scan QR &amp; Pay Bill
              </h1>
              <p className="text-sm text-[#555555] mt-1">
                {formatDateTime(order.createdAt)} • Pickup:{" "}
                <strong className="text-[#171717]">{order.pickupTime}</strong>
              </p>
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-2xl bg-[#FFF3BF]/70 border border-[#FFD43B] text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#777777]">
              Total Payable
            </p>
            <p className="text-xl font-extrabold text-[#171717]">
              {formatCurrency(order.totalAmount)}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
        {/* Custom Itemized Bill */}
        <div className="md:col-span-7 flex flex-col justify-between rounded-2xl border border-[#ECECE6] bg-[#FAFAF7] p-5 space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E5DC]">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#171717]" />
                <h2 className="font-bold text-sm uppercase tracking-wider text-[#171717]">
                  CampusBite Custom Bill
                </h2>
              </div>
              <span className="font-mono text-xs font-bold text-[#555555]">
                {order.orderNumber}
              </span>
            </div>

            <div className="rounded-xl border border-[#ECECE6] bg-white overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[#FAFAF7] text-[11px] font-bold uppercase tracking-wider text-[#777777]">
                  <tr>
                    <th className="text-left px-3.5 py-2.5">Item</th>
                    <th className="text-center px-2 py-2.5">Qty</th>
                    <th className="text-right px-3.5 py-2.5">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0E8]">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3.5 py-2.5 font-medium text-[#171717]">
                        {item.itemName}
                        <span className="block text-xs text-[#777777]">
                          {formatCurrency(item.unitPrice)} each
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-center font-semibold text-[#171717]">
                        {item.quantity}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold text-[#171717]">
                        {formatCurrency(item.totalPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {order.specialInstructions && (
              <div className="rounded-xl bg-white border border-[#ECECE6] px-3.5 py-2.5 text-xs">
                <span className="font-semibold text-[#777777]">Note: </span>
                <span className="text-[#171717]">{order.specialInstructions}</span>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#E5E5DC] space-y-1.5 text-sm">
            <div className="flex justify-between text-[#777777]">
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>Taxes</span>
              <span>{formatCurrency(order.tax)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>Service Charge</span>
              <span>{formatCurrency(order.serviceCharge)}</span>
            </div>
            <div className="flex justify-between font-extrabold text-base text-[#171717] pt-2 border-t border-[#E5E5DC]">
              <span>Total Payable</span>
              <span>{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* Scan-to-Pay QR Card inside the Bill */}
        <div className="md:col-span-5 rounded-2xl border border-[#ECECE6] bg-white p-5 flex flex-col items-center justify-between text-center space-y-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF3BF] text-[11px] font-bold uppercase tracking-wider text-[#171717]">
              <QrCode className="w-3.5 h-3.5" />
              Pay via UPI QR
            </span>
            <p className="text-sm font-bold text-[#171717] pt-1">
              Amount: {formatCurrency(order.totalAmount)}
            </p>
          </div>

          <div className="w-full max-w-[230px] rounded-2xl bg-[#0B0B0B] p-3 border border-[#ECECE6] shadow-xs">
            <img
              src="/images/payment-qr.jpg"
              alt="CampusBite UPI Payment QR Code"
              className="w-full aspect-square object-contain rounded-xl"
            />
          </div>

          <p className="text-xs text-[#555555] leading-relaxed">
            Scan with <strong>PhonePe</strong>, <strong>GPay</strong>,{" "}
            <strong>Paytm</strong>, or any UPI app to pay{" "}
            <strong className="text-[#171717]">
              {formatCurrency(order.totalAmount)}
            </strong>
            . Show this bill at the canteen counter for quick confirmation.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-1 no-print">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => window.print()}
        >
          <Printer className="w-4 h-4" />
          Print Bill
        </Button>

        {allowCashFallback && onSwitchToCash && (
          <Button
            type="button"
            variant="primary"
            size="lg"
            className="flex-1"
            loading={switchingToCash}
            onClick={() => void onSwitchToCash()}
          >
            <Banknote className="w-4 h-4" />
            Switch to Cash on Pickup
          </Button>
        )}

        {myOrdersHref && (
          <Link href={myOrdersHref} className="flex-1">
            <Button type="button" variant="dark" size="lg" className="w-full">
              View Order in My Orders
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}
