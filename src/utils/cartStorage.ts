import { LUXURY_CARS } from '../data/cars';
import type { CartItem } from '../types';

const LEGACY_CART_KEY = 'autoSpotHub_cart';

/** A cart is stored separately for each signed-in customer. */
export function getCartStorageKey(uid: string): string {
  return `autoSpotHub_cart_${uid}`;
}

/** Restore only the current customer's cart and refresh vehicle data from the catalogue. */
export function loadCartForUser(
  uid: string,
  storage: Pick<Storage, 'getItem' | 'removeItem'> = window.localStorage,
): CartItem[] {
  try {
    const raw = storage.getItem(getCartStorageKey(uid));
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap((entry): CartItem[] => {
      if (!entry || typeof entry !== 'object') return [];
      const candidate = entry as Partial<CartItem>;
      const carId = candidate.car && typeof candidate.car === 'object'
        ? candidate.car.id
        : undefined;
      const currentCar = LUXURY_CARS.find((car) => car.id === carId);
      if (!currentCar) return [];

      return [{
        car: currentCar,
        addedAt: typeof candidate.addedAt === 'string' ? candidate.addedAt : new Date(0).toISOString(),
        ...(typeof candidate.selectedColor === 'string' ? { selectedColor: candidate.selectedColor } : {}),
      }];
    });
  } catch {
    storage.removeItem(getCartStorageKey(uid));
    return [];
  }
}

/** Persist only to the authenticated customer's namespace; remove the old shared cart key. */
export function persistCartForUser(
  uid: string | null,
  items: CartItem[],
  storage: Pick<Storage, 'setItem' | 'removeItem'> = window.localStorage,
): void {
  storage.removeItem(LEGACY_CART_KEY);
  if (!uid) return;
  storage.setItem(getCartStorageKey(uid), JSON.stringify(items));
}
