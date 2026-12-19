import { describe, expect, it } from 'vitest';
import { LUXURY_CARS } from '../src/data/cars';
import { getCartStorageKey, loadCartForUser, persistCartForUser } from '../src/utils/cartStorage';
import type { CartItem } from '../src/types';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const firstCar = LUXURY_CARS[0];
const sampleCart: CartItem[] = [{ car: firstCar, addedAt: '2026-12-10T00:00:00.000Z' }];

describe('account-scoped cart storage', () => {
  it('uses a different storage key for every customer', () => {
    expect(getCartStorageKey('customer-a')).not.toBe(getCartStorageKey('customer-b'));
  });

  it('restores only the signed-in customer cart', () => {
    const storage = new MemoryStorage();
    persistCartForUser('customer-a', sampleCart, storage);

    expect(loadCartForUser('customer-a', storage)).toHaveLength(1);
    expect(loadCartForUser('customer-b', storage)).toHaveLength(0);
  });

  it('does not persist a guest cart and removes the old shared cart key', () => {
    const storage = new MemoryStorage();
    storage.setItem('autoSpotHub_cart', JSON.stringify(sampleCart));

    persistCartForUser(null, sampleCart, storage);

    expect(storage.getItem('autoSpotHub_cart')).toBeNull();
    expect(loadCartForUser('customer-a', storage)).toHaveLength(0);
  });

  it('drops malformed and removed catalogue entries while restoring a cart', () => {
    const storage = new MemoryStorage();
    storage.setItem(getCartStorageKey('customer-a'), JSON.stringify([
      ...sampleCart,
      { car: { id: -999999 }, addedAt: '2026-12-10' },
      null,
    ]));

    const restored = loadCartForUser('customer-a', storage);
    expect(restored).toHaveLength(1);
    expect(restored[0].car.id).toBe(firstCar.id);
  });
});
