
import React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckoutView } from '../src/components/CheckoutView';
import type { Car, CartItem } from '../src/types';

const testCar: Car = {
  id: 1,
  make: 'Test Motors',
  model: 'Executive One',
  price: 5_000_000,
  image: '/assets/test-car.webp',
  category: 'Luxury Sedan',
  specs: {
    engine: '3.0L Turbo',
    power: '300 bhp',
    transmission: 'Automatic',
    mileage: '10 kmpl',
    dimensions: '5000 x 1900 x 1500 mm',
    fuelType: 'Petrol',
  },
  features: [],
  reviews: [],
};

const cartItems: CartItem[] = [
  { car: testCar, addedAt: '2026-12-13T00:00:00.000Z' },
];

const postalResponse = [
  {
    Status: 'Success',
    PostOffice: [
      {
        Name: 'Central Post Office',
        District: 'New Delhi',
        State: 'Delhi',
        Block: 'New Delhi',
        BranchType: 'Head Post Office',
        DeliveryStatus: 'Delivery',
        Pincode: '110001',
      },
    ],
  },
];

const mounted: Array<{
  root: Root;
  container: HTMLDivElement;
}> = [];

function mountCheckout(onCompleteOrder = vi.fn()) {
  const container = document.createElement('div');
  document.body.appendChild(container);

  const root = createRoot(container);
  mounted.push({ root, container });

  act(() => {
    root.render(
      <CheckoutView
        cartItems={cartItems}
        onBackToShowroom={vi.fn()}
        onCompleteOrder={onCompleteOrder}
      />,
    );
  });

  return { container, onCompleteOrder };
}

function setValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    'value',
  )?.set;

  setter?.call(element, value);

  element.dispatchEvent(
    new Event('input', { bubbles: true }),
  );

  element.dispatchEvent(
    new Event('change', { bubbles: true }),
  );
}

function setChecked(element: HTMLInputElement) {
  element.click();
}

async function enterValidCustomerDetails(
  container: HTMLDivElement,
) {
  await act(async () => {
    setValue(
      container.querySelector('#checkout-full-name') as HTMLInputElement,
      'Vishal Kumar',
    );

    setValue(
      container.querySelector('#checkout-phone') as HTMLInputElement,
      '9876543210',
    );

    setValue(
      container.querySelector('#checkout-email') as HTMLInputElement,
      'buyer@example.com',
    );

    setValue(
      container.querySelector('#checkout-street-address') as HTMLTextAreaElement,
      '12 Test Street, Sector 1',
    );

    setValue(
      container.querySelector('#checkout-pincode') as HTMLInputElement,
      '110001',
    );
  });

  const verifyButton = Array.from(
    container.querySelectorAll<HTMLButtonElement>('button'),
  ).find((button) =>
    button.textContent?.includes('Verify PIN'),
  );

  await act(async () => {
    verifyButton?.click();

    // Allow the asynchronous postal lookup to complete.
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

afterEach(async () => {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => {
      root.unmount();
    });

    container.remove();
  }

  vi.unstubAllGlobals();
});

describe('CheckoutView customer identity and purchase validation', () => {
  it('shows required contact fields and requires PIN lookup for city and state', () => {
    const { container } = mountCheckout();

    expect(container.textContent).toContain('Full legal name');
    expect(container.textContent).toContain('Mobile number');
    expect(container.textContent).toContain('Email address');
    expect(container.textContent).toContain('Street address');
    expect(container.textContent).toContain('Verify PIN');
    expect(container.textContent).toContain('City / Town / Postal Block');
    expect(container.textContent).toContain('State / Union Territory');

    expect(
      container.querySelector('#checkout-city')?.hasAttribute('readonly'),
    ).toBe(true);

    expect(
      container.querySelector('#checkout-state')?.hasAttribute('readonly'),
    ).toBe(true);
  });

  it('uses numeric mobile/PIN input constraints and readable examples', () => {
    const { container } = mountCheckout();

    expect(
      container.querySelector('#checkout-phone')?.getAttribute('pattern'),
    ).toBe('[6-9][0-9]{9}');

    expect(
      container.querySelector('#checkout-pincode')?.getAttribute('pattern'),
    ).toBe('[1-9][0-9]{5}');

    expect(
      container.querySelector('#checkout-phone')?.getAttribute('inputmode'),
    ).toBe('numeric');

    expect(
      container.querySelector<HTMLInputElement>('#checkout-email')?.placeholder,
    ).toBe('name@example.com');
  });

  it('submits a valid demo purchase after postal and document checks pass', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => postalResponse,
      }),
    );

    const onCompleteOrder = vi.fn();
    const { container } = mountCheckout(onCompleteOrder);

    await enterValidCustomerDetails(container);

    expect(container.textContent).toContain('PIN 110001 matched');

    const checkboxes = container.querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]',
    );

    await act(async () => {
      checkboxes.forEach(setChecked);
    });

    await act(async () => {
      container.querySelector('form')?.dispatchEvent(
        new Event('submit', {
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(onCompleteOrder).toHaveBeenCalledOnce();

    expect(onCompleteOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Vishal Kumar',
        phone: '9876543210',
        email: 'buyer@example.com',
        address: '12 Test Street, Sector 1',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110001',
        district: 'New Delhi',
        postOffice: 'Central Post Office',
      }),
      'Credit/Debit Card',
      {
        identityProof: true,
        addressProof: true,
        panOrForm60: true,
        customerConsent: true,
      },
    );
  });

  it('blocks purchase submission when required customer details are missing', async () => {
    const onCompleteOrder = vi.fn();
    const { container } = mountCheckout(onCompleteOrder);

    await act(async () => {
      container.querySelector('form')?.dispatchEvent(
        new Event('submit', {
          bubbles: true,
          cancelable: true,
        }),
      );
    });

    expect(onCompleteOrder).not.toHaveBeenCalled();

    expect(container.textContent).toContain(
      'Please correct the highlighted customer and address details',
    );
  });
});
