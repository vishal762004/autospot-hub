import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ProfileView } from '../src/components/ProfileView';
import type { UserProfile, TestDriveAppointment, Order } from '../src/types';
import type { User as FirebaseUser } from 'firebase/auth';

const user: UserProfile = {
  uid: 'user-a',
  name: 'Vishal',
  email: 'vishal@example.com',
  phone: '9876543210',
  address: '12 Test Street',
  city: 'New Delhi',
  pincode: '110001',
  avatarUrl: '',
  carsViewedCount: 4,
};

const currentUser = { uid: 'user-a', email: 'vishal@example.com' } as unknown as FirebaseUser;

const futureTestDriveDate = (() => {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
})();

const testDrive: TestDriveAppointment = {
  id: 'TD-test-1',
  userId: 'user-a',
  carId: 1,
  carName: 'BMW i7 xDrive60',
  carImage: '/images/cars/08-bmw-i7-xdrive60.jpg',
  fullName: 'Vishal',
  phone: '9876543210',
  email: 'vishal@example.com',
  address: 'New Delhi',
  preferredDate: futureTestDriveDate,
  preferredTime: '11:00 AM',
  status: 'Scheduled',
  bookedAt: '2026-12-10T00:00:00.000Z',
};


const order: Order = {
  id: 'ASH-order-1',
  userId: 'user-a',
  trackingNumber: 'ASH-TRK-12345678',
  date: '10 December 2026',
  status: 'Confirmed',
  items: [],
  address: {
    fullName: 'Vishal',
    phone: '9876543210',
    email: 'vishal@example.com',
    address: '12 Test Street',
    city: 'New Delhi',
    state: 'Delhi',
    pincode: '110001',
  },
  taxBreakdown: {
    basePrice: 100,
    gst: 0,
    roadTax: 0,
    insurance: 0,
    registration: 0,
    tcs: 0,
    fastTag: 0,
    extendedWarranty: 0,
    totalCharges: 0,
    grandTotal: 100,
  },
  paymentMethod: 'UPI',
  documentVerification: {
    identityProof: true,
    addressProof: true,
    panOrForm60: true,
    customerConsent: true,
  },
  estimatedDeliveryDate: '24 December 2026',
};

const profileElement = (overrides: Partial<React.ComponentProps<typeof ProfileView>> = {}) => (
  <ProfileView
    user={user}
    onUpdateUser={vi.fn()}
    orders={[]}
    testDrives={[testDrive]}
    currentUser={currentUser}
    onOpenAuthModal={vi.fn()}
    onLogout={vi.fn()}
    onCancelTestDrive={vi.fn().mockResolvedValue(undefined)}
    onCancelOrder={vi.fn().mockResolvedValue(undefined)}
    {...overrides}
  />
);

const renderProfile = (overrides: Partial<React.ComponentProps<typeof ProfileView>> = {}) =>
  renderToStaticMarkup(profileElement(overrides));

describe('ProfileView customer-facing experience', () => {
  it('allows the customer to type into the contact email field', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(profileElement({ user: { ...user, email: '' } }));
    });

    const emailInput = container.querySelector('#profile-email') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setter?.call(emailInput, 'contact@example.com');
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      emailInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(emailInput.value).toBe('contact@example.com');
    expect(emailInput.readOnly).toBe(false);

    await act(async () => root.unmount());
    container.remove();
  });
  it('provides an editable contact email and falls back to the signed-in email when the profile is empty', () => {
    const html = renderProfile({ user: { ...user, email: '' } });
    expect(html).toContain('Contact Email Address');
    expect(html).toContain('id=\"profile-email\"');
    expect(html).toContain('value=\"vishal@example.com\"');
    expect(html).not.toMatch(/id=\"profile-email\"[^>]*readonly/i);
    expect(html).toContain('This does not change your sign-in email.');
  });
  it('does not expose implementation or provider names in the customer profile', () => {
    const html = renderProfile();
    expect(html).not.toContain('Firebase');
    expect(html).not.toContain('Firestore');
    expect(html).not.toContain('VIP Member');
    expect(html).toContain('Auto Spot Hub Member');
    expect(html).toContain('Sign Out');
  });

  it('shows a cancel action for a scheduled test drive', () => {
    const html = renderProfile({ initialTab: 'testdrives' });
    expect(html).toContain('BMW i7 xDrive60');
    expect(html).toContain('Scheduled');
    expect(html).toContain('Cancel booking');
  });

  it('requires customer confirmation before calling the cancellation action', async () => {
    const cancelBooking = vi.fn().mockResolvedValue(undefined);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(profileElement({ initialTab: 'testdrives', onCancelTestDrive: cancelBooking }));
    });

    const cancelButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Cancel booking'));
    expect(cancelButton).toBeTruthy();

    await act(async () => {
      cancelButton?.click();
    });

    expect(container.textContent).toContain('Cancel this test drive?');
    expect(container.textContent).toContain('Keep appointment');
    expect(cancelBooking).not.toHaveBeenCalled();

    const confirmButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Confirm cancellation'));
    expect(confirmButton).toBeTruthy();

    await act(async () => {
      confirmButton?.click();
    });

    expect(cancelBooking).toHaveBeenCalledOnce();
    expect(cancelBooking).toHaveBeenCalledWith('TD-test-1');

    await act(async () => root.unmount());
    container.remove();
  });

  it('shows a cancel action for a confirmed order and explains demo-payment limitations', () => {
    const html = renderProfile({ initialTab: 'orders', orders: [order] });
    expect(html).toContain('Cancel Order');
    expect(html).toContain('This demo checkout does not process real payments or issue refunds');
  });

  it('requires confirmation before calling the order cancellation action', async () => {
    const cancelOrder = vi.fn().mockResolvedValue(undefined);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(profileElement({ initialTab: 'orders', orders: [order], onCancelOrder: cancelOrder }));
    });

    const cancelButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Cancel Order'));
    expect(cancelButton).toBeTruthy();

    await act(async () => cancelButton?.click());
    expect(container.textContent).toContain('Cancel this order?');
    expect(cancelOrder).not.toHaveBeenCalled();

    const confirmButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Confirm cancellation'));
    expect(confirmButton).toBeTruthy();

    await act(async () => confirmButton?.click());
    expect(cancelOrder).toHaveBeenCalledOnce();
    expect(cancelOrder).toHaveBeenCalledWith(order.id);

    await act(async () => root.unmount());
    container.remove();
  });

  it('does not show a cancel action for an order that is already processing', () => {
    const html = renderProfile({ initialTab: 'orders', orders: [{ ...order, status: 'Processing' }] });
    expect(html).not.toContain('Cancel Order');
  });

  it('moves cancelled orders out of My Orders and into History', () => {
    const cancelledOrder = { ...order, status: 'Cancelled' as const };
    const activeOrders = renderProfile({ initialTab: 'orders', orders: [cancelledOrder] });
    const history = renderProfile({ initialTab: 'history', orders: [cancelledOrder] });

    expect(activeOrders).toContain('No active orders');
    expect(activeOrders).not.toContain('ASH-order-1');
    expect(history).toContain('ASH-order-1');
    expect(history).toContain('Cancelled');
    expect(history).not.toContain('Cancel Order');
  });

  it('moves delivered purchases into History while retaining invoice access', () => {
    const deliveredOrder = { ...order, status: 'Delivered' as const };
    const activeOrders = renderProfile({ initialTab: 'orders', orders: [deliveredOrder] });
    const history = renderProfile({ initialTab: 'history', orders: [deliveredOrder] });

    expect(activeOrders).toContain('No active orders');
    expect(history).toContain('Delivered');
    expect(history).toContain('Download PDF invoice');
  });

  it('shows only the six most recent mixed purchase and appointment history records', () => {
    const cancelledOrders = Array.from({ length: 4 }, (_, index) => ({
      ...order,
      id: `ASH-cancelled-${index + 1}`,
      status: 'Cancelled' as const,
      date: `${10 + index * 2} December 2026`,
    }));
    const cancelledAppointments = Array.from({ length: 4 }, (_, index) => ({
      ...testDrive,
      id: `TD-cancelled-${index + 1}`,
      carName: `Cancelled vehicle ${index + 1}`,
      status: 'Cancelled' as const,
      bookedAt: `2026-12-${String(11 + index * 2).padStart(2, '0')}T10:00:00.000Z`,
    }));

    const html = renderProfile({
      initialTab: 'history',
      orders: cancelledOrders,
      testDrives: cancelledAppointments,
    });

    expect(html).toContain('Showing 6 of 8 records');
    expect((html.match(/data-testid="history-(?:order|test-drive)"/g) || []).length).toBe(6);
    expect(html).not.toContain('ASH-cancelled-1');
    expect(html).not.toContain('Cancelled vehicle 1');
    expect(html).toContain('ASH-cancelled-4');
    expect(html).toContain('Cancelled vehicle 4');
  });

  it('keeps cancelled and completed appointments in the combined history tab', () => {
    const appointments = [
      testDrive,
      { ...testDrive, id: 'TD-cancelled', carName: 'Cancelled vehicle', status: 'Cancelled' as const },
      { ...testDrive, id: 'TD-completed', carName: 'Completed vehicle', status: 'Completed' as const },
    ];
    const upcoming = renderProfile({ initialTab: 'testdrives', testDrives: appointments });
    const history = renderProfile({ initialTab: 'testdrive-history', testDrives: appointments });

    expect(upcoming).toContain('BMW i7 xDrive60');
    expect(upcoming).toContain('Cancel booking');
    expect(upcoming).not.toContain('Cancelled vehicle');
    expect(upcoming).not.toContain('Completed vehicle');
    expect(history).toContain('Cancelled vehicle');
    expect(history).toContain('Completed vehicle');
    expect(history).toContain('Cancelled');
    expect(history).toContain('Completed');
    expect(history).not.toContain('Cancel booking');
  });

  it('moves a past-dated scheduled appointment into history without changing its stored status', () => {
    const pastAppointment = { ...testDrive, id: 'TD-past', preferredDate: '2000-01-01' };
    const upcoming = renderProfile({ initialTab: 'testdrives', testDrives: [pastAppointment] });
    const history = renderProfile({ initialTab: 'testdrive-history', testDrives: [pastAppointment] });

    expect(upcoming).toContain('No upcoming test drives');
    expect(history).toContain('BMW i7 xDrive60');
    expect(history).toContain('Past appointment');
    expect(history).toContain('showroom can update the final status');
    expect(history).not.toContain('Cancel booking');
  });

  it('shows an empty upcoming state when all test drives have been cancelled', () => {
    const html = renderProfile({
      initialTab: 'testdrives',
      testDrives: [{ ...testDrive, status: 'Cancelled' }],
    });

    expect(html).toContain('No upcoming test drives');
    expect(html).not.toContain('BMW i7 xDrive60');
    expect(html).not.toContain('Cancel booking');
  });
});
