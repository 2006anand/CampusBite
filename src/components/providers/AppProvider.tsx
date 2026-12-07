"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  AlertCircle,
  Info,
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
} from "lucide-react";
import type { CartSummaryDTO, SessionUserDTO } from "@/types";
import { formatCurrency } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { VegIndicator } from "@/components/ui/Badge";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

interface AppContextValue {
  user: SessionUserDTO | null;
  authLoading: boolean;
  googleOAuthEnabled: boolean;
  cart: CartSummaryDTO | null;
  cartLoading: boolean;
  isCartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  addToCart: (foodItemId: string, quantity?: number) => Promise<boolean>;
  updateCartQty: (cartItemId: string, quantity: number) => Promise<void>;
  removeFromCart: (cartItemId: string) => Promise<void>;
  logout: () => Promise<void>;
  showToast: (message: string, type?: ToastType) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUserDTO | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
  const [cart, setCart] = useState<CartSummaryDTO | null>(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [isCartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      setCartLoading(true);
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (!res.ok) {
        setCart(null);
        return;
      }
      const json = await res.json();
      if (json.success && json.data?.cart) {
        setCart(json.data.cart);
      }
    } catch {
      // ignore transient errors
    } finally {
      setCartLoading(false);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      setAuthLoading(true);
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setUser(json.data.user ?? null);
        setGoogleOAuthEnabled(Boolean(json.data.googleOAuthEnabled));
        if (json.data.user) {
          await refreshCart();
        } else {
          setCart(null);
        }
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [refreshCart]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (json.success) {
          setUser(json.data.user ?? null);
          setGoogleOAuthEnabled(Boolean(json.data.googleOAuthEnabled));
          if (json.data.user) {
            const cartRes = await fetch("/api/cart", { cache: "no-store" });
            if (cartRes.ok && active) {
              const cartJson = await cartRes.json();
              if (cartJson.success && cartJson.data?.cart) {
                setCart(cartJson.data.cart);
              }
            }
          }
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const addToCart = useCallback(
    async (foodItemId: string, quantity = 1): Promise<boolean> => {
      if (!user) {
        showToast("Please sign in to add items to your cart", "info");
        router.push("/login?redirect=/menu");
        return false;
      }
      if (user.role === "KITCHEN") {
        showToast("Kitchen staff accounts cannot place student orders", "info");
        return false;
      }
      try {
        const res = await fetch("/api/cart/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ foodItemId, quantity }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          showToast(json.error || "Could not add item to cart", "error");
          return false;
        }
        setCart(json.data.cart);
        showToast("Added to your cart!", "success");
        return true;
      } catch {
        showToast("Network error while adding to cart", "error");
        return false;
      }
    },
    [user, router, showToast]
  );

  const updateCartQty = useCallback(
    async (cartItemId: string, quantity: number) => {
      try {
        const res = await fetch(`/api/cart/items/${cartItemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          showToast(json.error || "Failed to update quantity", "error");
          return;
        }
        setCart(json.data.cart);
      } catch {
        showToast("Network error while updating cart", "error");
      }
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    async (cartItemId: string) => {
      try {
        const res = await fetch(`/api/cart/items/${cartItemId}`, {
          method: "DELETE",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          showToast(json.error || "Failed to remove item", "error");
          return;
        }
        setCart(json.data.cart);
        showToast("Item removed from cart", "info");
      } catch {
        showToast("Network error while removing item", "error");
      }
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setCart(null);
      setCartDrawerOpen(false);
      showToast("Signed out successfully", "info");
      router.push("/");
      router.refresh();
    } catch {
      showToast("Error signing out", "error");
    }
  }, [router, showToast]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        googleOAuthEnabled,
        cart,
        cartLoading,
        isCartDrawerOpen,
        setCartDrawerOpen,
        refreshUser,
        refreshCart,
        addToCart,
        updateCartQty,
        removeFromCart,
        logout,
        showToast,
      }}
    >
      {children}

      {/* Slide-over Cart Drawer */}
      {isCartDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Cart"
        >
          <div
            className="flex-1"
            onClick={() => setCartDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-[#ECECE6]">
            <div className="px-6 py-5 border-b border-[#ECECE6] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FFF3BF] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-[#171717]" />
                </div>
                <div>
                  <h2 className="font-bold text-base text-[#171717]">Your Cart</h2>
                  <p className="text-xs text-[#777777]">
                    {cart?.itemCount ?? 0} item{(cart?.itemCount ?? 0) === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close cart"
                className="p-2 rounded-xl text-[#777777] hover:bg-[#FAFAF7] hover:text-[#171717] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {!user ? (
                <div className="text-center py-14">
                  <p className="text-sm text-[#777777] mb-4">
                    Sign in with your student account to save items and order.
                  </p>
                  <Button
                    onClick={() => {
                      setCartDrawerOpen(false);
                      router.push("/login?redirect=/menu");
                    }}
                  >
                    Sign In to Order
                  </Button>
                </div>
              ) : !cart || cart.items.length === 0 ? (
                <div className="text-center py-14">
                  <div className="w-14 h-14 rounded-2xl bg-[#FAFAF7] mx-auto flex items-center justify-center mb-3">
                    <ShoppingBag className="w-6 h-6 text-[#777777]" />
                  </div>
                  <p className="font-semibold text-[#171717]">Your cart is empty</p>
                  <p className="text-sm text-[#777777] mt-1 mb-5">
                    Explore fresh campus meals and add them to skip the queue.
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCartDrawerOpen(false);
                      router.push("/menu");
                    }}
                  >
                    Browse Menu
                  </Button>
                </div>
              ) : (
                cart.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3.5 p-3 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6]"
                  >
                    <img
                      src={item.foodItem.image}
                      alt={item.foodItem.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-white"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <VegIndicator isVeg={item.foodItem.isVeg} />
                          <p className="font-semibold text-sm text-[#171717] truncate">
                            {item.foodItem.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void removeFromCart(item.id)}
                          aria-label={`Remove ${item.foodItem.name}`}
                          className="text-[#777777] hover:text-[#DC2626] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#777777] mt-0.5">
                        {formatCurrency(item.foodItem.price)} each
                      </p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center gap-1 bg-white rounded-lg border border-[#E5E5DC] p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              void updateCartQty(item.id, item.quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-[#FAFAF7] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void updateCartQty(item.id, item.quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-[#FAFAF7] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-bold text-sm text-[#171717]">
                          {formatCurrency(item.lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart && cart.items.length > 0 && (
              <div className="p-6 border-t border-[#ECECE6] bg-[#FAFAF7] space-y-3">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#777777]">
                    <span>Subtotal</span>
                    <span>{formatCurrency(cart.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#777777]">
                    <span>Taxes ({cart.taxRatePercent}%)</span>
                    <span>{formatCurrency(cart.tax)}</span>
                  </div>
                  <div className="flex justify-between text-[#777777]">
                    <span>Platform Fee</span>
                    <span>{formatCurrency(cart.serviceCharge)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base text-[#171717] pt-2 border-t border-[#E5E5DC]">
                    <span>Total</span>
                    <span>{formatCurrency(cart.totalAmount)}</span>
                  </div>
                </div>
                <Button
                  className="w-full"
                  size="lg"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    router.push("/checkout");
                  }}
                >
                  Proceed to Checkout
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Toast Stack */}
      <div
        className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl shadow-lg border text-sm font-medium bg-white ${
              t.type === "success"
                ? "border-emerald-200 text-[#171717]"
                : t.type === "error"
                ? "border-red-200 text-[#DC2626]"
                : "border-[#ECECE6] text-[#171717]"
            }`}
          >
            {t.type === "success" && (
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
            )}
            {t.type === "error" && (
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
            )}
            {t.type === "info" && (
              <Info className="w-4 h-4 text-[#171717] shrink-0" />
            )}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== t.id))
              }
              className="text-[#777777] hover:text-[#171717] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
