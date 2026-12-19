# Auto Spot Hub email setup (EmailJS)

Auto Spot Hub uses the dedicated EmailJS Gmail service connected as `autospothub.official@gmail.com` for all outgoing website email: contact enquiries, internal showroom alerts, customer confirmations, cancellations, and customer status updates. The former personal Gmail service ID may remain in `.env` for reference, but the app's current email flows do not use it. No SMS or WhatsApp provider is used.

## Email services

| Purpose | Environment variable | Current service |
|---|---|---|
| All website email flows | `VITE_EMAILJS_CUSTOMER_SERVICE_ID` | Gmail connected as `autospothub.official@gmail.com` |

Both internal showroom alerts and public contact/customer messages are addressed to the official inbox or the relevant customer. The former personal inbox is no longer used as the showroom notification destination.

## Shared EmailJS template

Open the existing EmailJS template referenced by `VITE_EMAILJS_TEMPLATE_ID`. Keep these settings: 

| EmailJS field | Value |
|---|---|
| To Email | `{{to_email}}` |
| From Name | `{{from_name}}` |
| From Email | **Use Default Email Address** |
| Reply To | `{{reply_to}}` |
| Subject | `Auto Spot Hub: {{subject}}` |

Use this general-purpose Content body. Do not hard-code the old personal email address in the shared template:

```text
{{message}}

---
Auto Spot Hub
```

The application includes the full contact enquiry fields in the `message` value. Customer notification messages also include the official support address in their message. This keeps the shared template suitable for contact enquiries, internal alerts, and customer notifications. Save the template after editing it.

## Local environment configuration

Keep the project's `.env` file local and out of source control. Keep your existing `.env` values. The active email flows require the shared template ID, EmailJS public key, official Gmail service ID, and official Reply-To address. The legacy service ID may remain in `.env` for reference; the current app no longer uses it:

```env
VITE_EMAILJS_SERVICE_ID=your_legacy_service_id
VITE_EMAILJS_TEMPLATE_ID=your_existing_template_id
VITE_EMAILJS_PUBLIC_KEY=your_emailjs_public_key
VITE_EMAILJS_CUSTOMER_SERVICE_ID=your_customer_service_id
VITE_EMAILJS_CUSTOMER_REPLY_TO=autospothub.official@gmail.com
```

Do not replace real values with the example placeholders. After changing `.env` or EmailJS settings, restart Vite:

```powershell
# Stop the running server with Ctrl+C, then:
npm run dev
```

## Notification behaviour

- Contact form enquiries are sent to `autospothub.official@gmail.com` through the official Gmail service. The success screen reports that EmailJS accepted the request; it does not guarantee the receiving inbox placed it in Inbox rather than Spam or another folder.
- New test-drive requests trigger both a customer confirmation and an internal alert to `autospothub.official@gmail.com`. The confirmation says the request was received and the showroom will confirm availability.
- New orders trigger both a customer confirmation and an internal showroom alert with the order reference, vehicle summary, displayed total, selected payment method, and estimated delivery date.
- Customer order/test-drive cancellations trigger customer confirmations and internal showroom alerts. Admin status changes send customer status updates.
- Email is attempted only after the related Firestore write succeeds. If EmailJS fails, the saved Firestore action remains saved and the UI reports that email delivery failed.
- The current app stores new test-drive requests as `Scheduled`; it does not have a separate rescheduling workflow. Customer order cancellation is allowed only while an order is `Confirmed`; customer test-drive cancellation is allowed only while an appointment is `Scheduled`.
- Customer email addresses are format-validated, but ownership is not verified by OTP. A typo or unreachable mailbox can still cause delivery failure.
- The profile Contact Email Address is an editable notification address stored in the customer profile. It does not change the Firebase sign-in email.

## Test email routing locally

The project includes a temporary browser page at `emailjs-smoke-test.html`. It provides two checks:

1. An internal alert sent to `autospothub.official@gmail.com`.
2. A customer confirmation sent to an email address you enter.

Use the page only on the local Vite server after configuring the real EmailJS values in `.env`. Check the destination inbox, Spam folder and EmailJS Email History. A successful API response means EmailJS accepted the request; it does not guarantee inbox placement.

Do not run EmailJS browser requests from Node.js. The service can reject server-side requests when server-side API access is disabled. Do not enable that setting for this browser integration. Remove the temporary smoke-test page and script before deployment; `.gitignore` excludes them from Git.

The EmailJS Public Key is designed for browser use. Never put an EmailJS Private Key, Gmail password, or Firebase service-account key in Vite variables or frontend code. Configure EmailJS allowed origins and suitable abuse/rate protection before public use. A browser-based EmailJS integration can be invoked by client code and is not equivalent to trusted server-side delivery.
