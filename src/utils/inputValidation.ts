/**
 * Customer input helpers for Indian mobile numbers, names, email addresses,
 * street addresses, and PIN codes. Phone/PIN values are kept as strings so
 * leading zeroes are preserved, but only the required digits are accepted.
 */

export function digitsOnly(value: string, maxLength: number): string {
  return value.replace(/[^0-9]/g, '').slice(0, maxLength);
}

/** Normalize Indian mobile input; strips separators and only removes country/trunk prefixes when they are unambiguous. */
export function normalizeMobileNumber(value: string): string {
  let digits = value.replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  // Preserve unexpected extra digits so validation rejects them instead of
  // silently truncating a potentially incorrect phone number.
  return digits;
}

/** Strip formatting from a PIN input without truncating an overlong value. */
export function normalizePinCodeInput(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, 12);
}

export function isValidFullName(value: string): boolean {
  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length < 2 || normalized.length > 100) return false;
  // Unicode letters/marks are allowed, together with common name punctuation.
  return /^(?:[\p{L}\p{M}]{2,}|[\p{L}\p{M}]\.)(?:[ .’'-](?:[\p{L}\p{M}]{2,}|[\p{L}\p{M}]\.))*$/u.test(normalized);
}

export function isValidEmailAddress(value: string): boolean {
  const email = value.trim();
  if (!email || email.length > 254 || /\s/.test(email)) return false;
  return /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(email);
}

export function isValidStreetAddress(value: string): boolean {
  const address = value.trim();
  return address.length >= 8
    && address.length <= 180
    && /[\p{L}\p{N}]/u.test(address)
    && !/[<>\u0000-\u001F]/.test(address);
}

/** Indian national mobile numbers begin with 6, 7, 8, or 9. */
export function isValidMobileNumber(value: string): boolean {
  return /^[6-9][0-9]{9}$/.test(value);
}

/** Indian PIN codes are six digits and do not begin with zero. */
export function isValidPinCode(value: string): boolean {
  return /^[1-9][0-9]{5}$/.test(value);
}
