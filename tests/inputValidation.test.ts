import { describe, expect, it } from 'vitest';
import {
  digitsOnly,
  isValidEmailAddress,
  isValidFullName,
  isValidMobileNumber,
  isValidPinCode,
  isValidStreetAddress,
  normalizeMobileNumber,
  normalizePinCodeInput,
} from '../src/utils/inputValidation';

describe('customer identity and address validation', () => {
  it('removes letters, punctuation, and spaces from numeric inputs', () => {
    expect(digitsOnly('+91 987ab-654 3210', 10)).toBe('9198765432');
    expect(digitsOnly('11A0 0-01X', 6)).toBe('110001');
  });

  it('limits mobile numbers to ten digits', () => {
    expect(digitsOnly('9876543210123', 10)).toBe('9876543210');
  });

  it('normalizes legacy India country/trunk prefixes', () => {
    expect(normalizeMobileNumber('+91 9876543210')).toBe('9876543210');
    expect(normalizeMobileNumber('09876543210')).toBe('9876543210');
    expect(normalizeMobileNumber('+91 9876543210')).toBe('9876543210');
    expect(normalizeMobileNumber('123456789012')).toBe('123456789012');
    expect(isValidMobileNumber(normalizeMobileNumber('123456789012'))).toBe(false);
    expect(isValidMobileNumber(normalizeMobileNumber('98765432101'))).toBe(false);
    expect(normalizePinCodeInput('160 025')).toBe('160025');
    expect(normalizePinCodeInput('1600257')).toBe('1600257');
  });

  it('accepts only Indian mobile numbers with ten digits beginning 6–9', () => {
    expect(isValidMobileNumber('9876543210')).toBe(true);
    expect(isValidMobileNumber('6123456789')).toBe(true);
    expect(isValidMobileNumber('5876543210')).toBe(false);
    expect(isValidMobileNumber('98765abc10')).toBe(false);
    expect(isValidMobileNumber('987654321')).toBe(false);
    expect(isValidMobileNumber('98765432101')).toBe(false);
  });

  it('accepts only six-digit Indian PIN codes beginning 1–9', () => {
    expect(isValidPinCode('110001')).toBe(true);
    expect(isValidPinCode('160025')).toBe(true);
    expect(isValidPinCode('012345')).toBe(false);
    expect(isValidPinCode('11A001')).toBe(false);
    expect(isValidPinCode('11001')).toBe(false);
    expect(isValidPinCode('1100012')).toBe(false);
  });

  it('validates full legal names while allowing Indian-language Unicode names and initials', () => {
    expect(isValidFullName('Vishal Kumar')).toBe(true);
    expect(isValidFullName('A. Sharma')).toBe(true);
    expect(isValidFullName('श्रीकांत कुमार')).toBe(true);
    expect(isValidFullName('Vishal123')).toBe(false);
    expect(isValidFullName('@@@')).toBe(false);
    expect(isValidFullName('')).toBe(false);
  });

  it('validates email structure and length', () => {
    expect(isValidEmailAddress('vishal@example.com')).toBe(true);
    expect(isValidEmailAddress('first.last+orders@example.co.in')).toBe(true);
    expect(isValidEmailAddress('not-an-email')).toBe(false);
    expect(isValidEmailAddress('name @example.com')).toBe(false);
    expect(isValidEmailAddress('name@example')).toBe(false);
  });

  it('requires a meaningful street address within the supported length', () => {
    expect(isValidStreetAddress('Flat 12, Sector 17')).toBe(true);
    expect(isValidStreetAddress('Main Road, Village')).toBe(true);
    expect(isValidStreetAddress('123')).toBe(false);
    expect(isValidStreetAddress('     ')).toBe(false);
    expect(isValidStreetAddress('<script>alert(1)</script>')).toBe(false);
  });
});
