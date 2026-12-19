
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  sendAdminEmailNotification,
  sendCustomerEmailNotification,
} from '../src/utils/emailNotifications';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('admin email notifications', () => {
  it('sends a test-drive alert to the official showroom inbox using the official Gmail service', async () => {
    vi.stubEnv('VITE_EMAILJS_CUSTOMER_SERVICE_ID', 'service_official_test');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', 'template_test');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', 'public_test');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });

    vi.stubGlobal('fetch', fetchMock);

    await sendAdminEmailNotification({
      senderName: 'Auto Spot Hub',
      replyTo: 'customer@example.com',
      subject: 'New test-drive booking: BMW i7',
      message: 'Booking ID: TD-123\nVehicle: BMW i7',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const request = JSON.parse(
      fetchMock.mock.calls[0][1].body as string,
    );

    expect(request.service_id).toBe('service_official_test');
    expect(request.template_params.to_email).toBe(
      'autospothub.official@gmail.com',
    );
    expect(request.template_params.from_name).toBe('Auto Spot Hub');
    expect(request.template_params.reply_to).toBe('customer@example.com');
    expect(request.template_params.subject).toContain('BMW i7');
    expect(request.template_params.message).toContain('TD-123');
  });

  it('sends a customer confirmation using the official Auto Spot Hub Gmail service', async () => {
    vi.stubEnv('VITE_EMAILJS_CUSTOMER_SERVICE_ID', 'service_customer_test');
    vi.stubEnv(
      'VITE_EMAILJS_CUSTOMER_REPLY_TO',
      'autospothub.official@gmail.com',
    );
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', 'template_test');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', 'public_test');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });

    vi.stubGlobal('fetch', fetchMock);

    await sendCustomerEmailNotification({
      recipientName: 'A. Sharma',
      recipientEmail: 'customer@example.com',
      subject: 'Order confirmation: ASH-123',
      message: 'Your order has been received.\nOrder reference: ASH-123',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const request = JSON.parse(
      fetchMock.mock.calls[0][1].body as string,
    );

    expect(request.service_id).toBe('service_customer_test');
    expect(request.template_params.to_email).toBe('customer@example.com');
    expect(request.template_params.from_name).toBe('Auto Spot Hub');
    expect(request.template_params.reply_to).toBe(
      'autospothub.official@gmail.com',
    );
    expect(request.template_params.subject).toContain('ASH-123');
    expect(request.template_params.message).toContain('Hello A. Sharma');
    expect(request.template_params.message).toContain(
      'Order reference: ASH-123',
    );
  });

  it('fails clearly when EmailJS configuration is missing', async () => {
    vi.stubEnv('VITE_EMAILJS_CUSTOMER_SERVICE_ID', '');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', '');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', '');

    await expect(
      sendAdminEmailNotification({
        senderName: 'Customer',
        replyTo: 'customer@example.com',
        subject: 'Booking',
        message: 'Details',
      }),
    ).rejects.toThrow('Email notifications are not configured');
  });

  it('reports EmailJS delivery rejection instead of claiming the alert was sent', async () => {
    vi.stubEnv('VITE_EMAILJS_CUSTOMER_SERVICE_ID', 'service_official_test');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', 'template_test');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', 'public_test');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => 'Invalid template parameters',
      }),
    );

    await expect(
      sendAdminEmailNotification({
        senderName: 'Customer',
        replyTo: 'customer@example.com',
        subject: 'Booking',
        message: 'Details',
      }),
    ).rejects.toThrow('EmailJS rejected the notification (400)');
  });
});
