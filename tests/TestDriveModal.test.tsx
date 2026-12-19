import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestDriveModal } from '../src/components/TestDriveModal';
import type { Car } from '../src/types';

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

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderModal = (overrides: Partial<React.ComponentProps<typeof TestDriveModal>> = {}) =>
  renderToStaticMarkup(
    <TestDriveModal
      isOpen
      onClose={vi.fn()}
      cars={[testCar]}
      onBookTestDrive={vi.fn().mockResolvedValue(true)}
      {...overrides}
    />,
  );

describe('TestDriveModal responsive layout', () => {
  it('does not render when closed', () => {
    const html = renderToStaticMarkup(
      <TestDriveModal
        isOpen={false}
        onClose={vi.fn()}
        cars={[testCar]}
        onBookTestDrive={vi.fn().mockResolvedValue(true)}
      />,
    );

    expect(html).toBe('');
  });

  it('keeps an accessible close control in a fixed header above an independently scrollable body', () => {
    const html = renderModal();

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="test-drive-modal-title"');
    expect(html).toContain('aria-label="Close test drive appointment"');
    expect(html).toContain('max-h-[calc(100dvh-1rem)]');
    expect(html).toContain('min-h-0 flex-1 overflow-y-auto');
    expect(html).toContain('id="test-drive-email"');
    expect(html).toContain('minLength="8"');
    expect(html).toContain('maxLength="180"');
    expect(html).toContain('test-drive-pincode');
    expect(html).toContain('City / Town');
    expect(html).toContain('State / Union Territory');
    expect(html).not.toContain('VIP Experience');
    expect(html).toContain('Schedule a Test Drive');
  });

  it('sets today as the earliest allowed test-drive date and explains the restriction', () => {
    const html = renderModal();

    expect(html).toMatch(/id=\"test-drive-date\"[^>]*type=\"date\"/);
    expect(html).toMatch(/id=\"test-drive-date\"[^>]*min=\"\d{4}-\d{2}-\d{2}\"/);
    expect(html).toContain('Select today or a future date. Previous dates are not permitted.');
    expect(html).toContain('aria-describedby=\"test-drive-date-help\"');
    expect(html).toContain('aria-label=\"Open preferred date picker\"');
  });

  it('opens the native date picker when the calendar button is clicked', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <TestDriveModal
          isOpen
          onClose={vi.fn()}
          cars={[testCar]}
          onBookTestDrive={vi.fn().mockResolvedValue(true)}
        />,
      );
    });

    const dateInput = container.querySelector('#test-drive-date') as HTMLInputElement;
    const calendarButton = container.querySelector(
      '[aria-label="Open preferred date picker"]',
    ) as HTMLButtonElement;
    const showPicker = vi.fn();
    Object.defineProperty(dateInput, 'showPicker', {
      configurable: true,
      value: showPicker,
    });

    await act(async () => calendarButton.click());

    expect(showPicker).toHaveBeenCalledOnce();

    await act(async () => root.unmount());
    container.remove();
  });

  it('clears a past date entered manually and shows a clear validation message', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <TestDriveModal
          isOpen
          onClose={vi.fn()}
          cars={[testCar]}
          onBookTestDrive={vi.fn().mockResolvedValue(true)}
        />,
      );
    });

    const dateInput = container.querySelector('#test-drive-date') as HTMLInputElement;
    const minimumDate = new Date(`${dateInput.min}T00:00:00.000Z`);
    minimumDate.setUTCDate(minimumDate.getUTCDate() - 1);
    const pastDate = minimumDate.toISOString().slice(0, 10);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

    await act(async () => {
      setter?.call(dateInput, pastDate);
      dateInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(dateInput.value).toBe('');
    expect(container.textContent).toContain('Past dates are not allowed. Please select today or a future date.');

    await act(async () => root.unmount());
    container.remove();
  });


  it('submits a valid test-drive request after PIN verification', async () => {
    const postalResponse = [{
      Status: 'Success',
      PostOffice: [{
        Name: 'Central Post Office',
        District: 'New Delhi',
        State: 'Delhi',
        Block: 'New Delhi',
        BranchType: 'Head Post Office',
        DeliveryStatus: 'Delivery',
        Pincode: '110001',
      }],
    }];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => postalResponse,
    }));

    const onBookTestDrive = vi.fn().mockResolvedValue(true);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <TestDriveModal
          isOpen
          onClose={vi.fn()}
          cars={[testCar]}
          onBookTestDrive={onBookTestDrive}
        />,
      );
    });

    const setValue = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
      setter?.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      setValue(container.querySelector('#test-drive-name') as HTMLInputElement, 'Vishal Kumar');
      setValue(container.querySelector('#test-drive-phone') as HTMLInputElement, '9876543210');
      setValue(container.querySelector('#test-drive-email') as HTMLInputElement, 'buyer@example.com');
      setValue(container.querySelector('#test-drive-address') as HTMLTextAreaElement, '12 Test Street, Sector 1');
      setValue(container.querySelector('#test-drive-pincode') as HTMLInputElement, '110001');
    });

    const verifyButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Verify PIN'));
    await act(async () => verifyButton?.click());

    await act(async () => {
      container.querySelector('form')?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    expect(onBookTestDrive).toHaveBeenCalledOnce();
    expect(onBookTestDrive).toHaveBeenCalledWith(expect.objectContaining({
      carId: testCar.id,
      carName: 'Test Motors Executive One',
      fullName: 'Vishal Kumar',
      phone: '9876543210',
      email: 'buyer@example.com',
      city: 'New Delhi',
      state: 'Delhi',
      district: 'New Delhi',
      postOffice: 'Central Post Office',
      pincode: '110001',
    }));
    expect(container.textContent).toContain('Test Drive Appointment Scheduled!');

    await act(async () => root.unmount());
    container.remove();
  });

  it('shows a safe empty state and disables booking if there are no cars', () => {
    const html = renderModal({ cars: [] });

    expect(html).toContain('No vehicles are currently available for booking.');
    expect(html).toContain('disabled');
  });
});
