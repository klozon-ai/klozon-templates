export interface CartItem {
  slug: string;
  sku: string;
  title: string;
  variant: string;
  price: number;
  currency: string;
  quantity: number;
  coverImage?: string;
}

const STORAGE_KEY = "klozon_store_cart_v1";
export const CART_UPDATED_EVENT = "klozon:cart-updated";

function emitUpdate(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: { items } }));
}

export function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    emitUpdate(items);
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function addToCart(incoming: Omit<CartItem, "quantity">, quantity = 1): CartItem[] {
  const items = readCart();
  const qty = Math.max(1, Math.floor(quantity));
  const existing = items.find((item) => item.slug === incoming.slug && item.variant === incoming.variant);
  if (existing) {
    existing.quantity += qty;
  } else {
    items.push({ ...incoming, quantity: qty });
  }
  writeCart(items);
  return items;
}

export function updateCartQuantity(slug: string, variant: string, quantity: number): CartItem[] {
  const items = readCart();
  const next = quantity <= 0
    ? items.filter((item) => !(item.slug === slug && item.variant === variant))
    : items.map((item) => (item.slug === slug && item.variant === variant ? { ...item, quantity } : item));
  writeCart(next);
  return next;
}

export function clearCart(): void {
  writeCart([]);
}

export function getCartCount(items: CartItem[] = readCart()): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function getCartSubtotal(items: CartItem[] = readCart()): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
