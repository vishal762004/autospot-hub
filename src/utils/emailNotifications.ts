
import { SITE_CONTACT } from '../data/siteConfig';

interface EmailNotificationBase {
  recipientEmail: string;
  senderName: string;
  replyTo: string;
  subject: string;
  message: string;
}

export interface AdminEmailNotification {
  senderName: string;
  replyTo: string;
  subject: string;
  message: string;
}

export interface CustomerEmailNotification {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  message: string;
}

/**
 * Sends an email using the specified EmailJS service
 * and the project's existing EmailJS template.
 *
 * Official Gmail-connected service:
 * Used for contact enquiries, showroom/admin alerts, and customer notifications.
 * The legacy personal Gmail service remains in local configuration but is not
 * used by these notification flows.
 *
 * EmailJS template variables:
 * to_email, from_name, from_email, reply_to,
 * subject, message.
 */
async function sendEmailNotification(
  notification: EmailNotificationBase,
  serviceId: string | undefined,
): Promise<void> {
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;

  if (!publicKey || !serviceId || !templateId) {
    throw new Error(
      'Email notifications are not configured. Check your EmailJS service ID, template ID and public key.',
    );
  }

  const recipientEmail = notification.recipientEmail.trim();

  if (!recipientEmail) {
    throw new Error(
      'A recipient email address is required to send this notification.',
    );
  }

  const response = await fetch(
    'https://api.emailjs.com/api/v1.0/email/send',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        template_params: {
          to_email: recipientEmail,
          from_name: notification.senderName,
          from_email: notification.replyTo,
          reply_to: notification.replyTo,
          subject: notification.subject,
          message: notification.message,
        },
      }),
    },
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => '');

    throw new Error(
      `EmailJS rejected the notification (${response.status}). ${detail}`.trim(),
    );
  }
}

/**
 * Sends internal showroom alerts to the official Auto Spot Hub inbox
 * through the dedicated official Gmail-connected EmailJS service.
 */
export async function sendAdminEmailNotification(
  notification: AdminEmailNotification,
): Promise<void> {
  const officialServiceId = import.meta.env.VITE_EMAILJS_CUSTOMER_SERVICE_ID;

  await sendEmailNotification(
    {
      recipientEmail: SITE_CONTACT.showroomAlertEmail,
      senderName: notification.senderName,
      replyTo: notification.replyTo,
      subject: notification.subject,
      message: notification.message,
    },
    officialServiceId,
  );
}

/**
 * Sends order, test-drive and status notifications to customers.
 * Uses the new official Auto Spot Hub Gmail service.
 */
export async function sendCustomerEmailNotification(
  notification: CustomerEmailNotification,
): Promise<void> {
  const customerServiceId =
    import.meta.env.VITE_EMAILJS_CUSTOMER_SERVICE_ID;

  const customerReplyTo =
    import.meta.env.VITE_EMAILJS_CUSTOMER_REPLY_TO;

  if (!customerReplyTo) {
    throw new Error(
      'The official customer support email is not configured. Check VITE_EMAILJS_CUSTOMER_REPLY_TO.',
    );
  }

  await sendEmailNotification(
    {
      recipientEmail: notification.recipientEmail,
      senderName: 'Auto Spot Hub',
      replyTo: customerReplyTo,
      subject: notification.subject,
      message: [
        `Hello ${notification.recipientName || 'Customer'},`,
        '',
        notification.message,
        '',
        'For help, reply to this email or contact the Auto Spot Hub support team.',
        customerReplyTo,
        '',
        'Thank you,',
        'Auto Spot Hub',
      ].join('\n'),
    },
    customerServiceId,
  );
}
