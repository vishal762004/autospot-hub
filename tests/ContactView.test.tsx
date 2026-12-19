import React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContactView } from '../src/components/ContactView';

const mounted: Array<{ root: Root; container: HTMLDivElement }> = [];

function mountContactView() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  act(() => root.render(<ContactView />));
  return container;
}

function setValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype = Object.getPrototypeOf(element) as object;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
  setter?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

afterEach(async () => {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('ContactView email delivery', () => {
  it('sends enquiries to the official support inbox and reports provider acceptance', async () => {
    vi.stubEnv('VITE_EMAILJS_CUSTOMER_SERVICE_ID', 'service_official_test');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', 'template_test');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', 'public_test');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    const container = mountContactView();
    const inputs = container.querySelectorAll('input');
    const name = inputs[0] as HTMLInputElement;
    const email = inputs[1] as HTMLInputElement;
    const subject = inputs[2] as HTMLInputElement;
    const message = container.querySelector('textarea') as HTMLTextAreaElement;

    await act(async () => {
      setValue(name, 'Test Customer');
      setValue(email, 'customer@example.com');
      setValue(subject, 'Question about a BMW');
      setValue(message, 'Please share the BMW availability details.');
    });

    const form = container.querySelector('form');
    expect(form).toBeTruthy();
    await act(async () => {
      form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(request.service_id).toBe('service_official_test');
    expect(request.template_params.to_email).toBe('autospothub.official@gmail.com');
    expect(request.template_params.reply_to).toBe('customer@example.com');
    expect(request.template_params.message).toContain('Test Customer');
    expect(request.template_params.message).toContain('Please share the BMW availability details.');
    expect(container.textContent).toContain('Message Accepted for Delivery');
    expect(container.textContent).toContain('autospothub.official@gmail.com');
  });

  it('does not display success when EmailJS rejects an enquiry', async () => {
    vi.stubEnv('VITE_EMAILJS_CUSTOMER_SERVICE_ID', 'service_official_test');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', 'template_test');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', 'public_test');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => 'Invalid template parameters',
    }));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const container = mountContactView();
    const inputs = container.querySelectorAll('input');
    const name = inputs[0] as HTMLInputElement;
    const email = inputs[1] as HTMLInputElement;
    const subject = inputs[2] as HTMLInputElement;
    const message = container.querySelector('textarea') as HTMLTextAreaElement;

    await act(async () => {
      setValue(name, 'Test Customer');
      setValue(email, 'customer@example.com');
      setValue(subject, 'Question');
      setValue(message, 'A valid enquiry message.');
      container.querySelector('form')?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    expect(container.textContent).toContain('We could not send your message just now');
    expect(container.textContent).not.toContain('Message Accepted for Delivery');
    errorSpy.mockRestore();
  });
});
