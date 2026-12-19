/**
 * @file TestDriveModal.tsx
 * @description Responsive and accessible test-drive booking dialog.
 * The title/close control stay fixed while the form scrolls independently.
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { X, Car as CarIcon, CheckCircle2, Send, CalendarDays } from 'lucide-react';
import { Car, TestDriveAppointment } from '../types';
import { useBodyScrollLock } from '../utils/bodyScrollLock';
import { normalizeMobileNumber, isValidEmailAddress, isValidFullName, isValidMobileNumber, isValidPinCode, isValidStreetAddress } from '../utils/inputValidation';
import { IndianPostalAddressFields, type VerifiedIndianAddress } from './IndianPostalAddressFields';

interface TestDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  cars: Car[];
  selectedCarInitial?: Car | null;
  onBookTestDrive: (appointment: Omit<TestDriveAppointment, 'id' | 'status' | 'bookedAt'>) => Promise<boolean>;
}

const getLocalDateInputValue = (daysFromToday = 0): string => {
  const localDate = new Date();
  localDate.setHours(12, 0, 0, 0);
  localDate.setDate(localDate.getDate() + daysFromToday);
  const shiftedDate = new Date(localDate.getTime() - localDate.getTimezoneOffset() * 60_000);
  return shiftedDate.toISOString().slice(0, 10);
};

export const TestDriveModal: React.FC<TestDriveModalProps> = ({
  isOpen,
  onClose,
  cars,
  selectedCarInitial,
  onBookTestDrive,
}) => {
  const [selectedCarId, setSelectedCarId] = useState<number>(
    selectedCarInitial?.id ?? cars[0]?.id ?? 0,
  );
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [postOffice, setPostOffice] = useState('');
  const [pincode, setPincode] = useState('');
  const [verifiedPincode, setVerifiedPincode] = useState<string | null>(null);
  const [preferredDate, setPreferredDate] = useState(() =>
    getLocalDateInputValue(2),
  );
  const [preferredTime, setPreferredTime] = useState('11:00');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'fullName' | 'phone' | 'email' | 'streetAddress', string>>>({});
  const [pincodeError, setPincodeError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const preferredDateInputRef = useRef<HTMLInputElement>(null);
  const bookingTimerRef = useRef<number | null>(null);
  const submittingRef = useRef(submitting);
  const bookingConfirmedRef = useRef(bookingConfirmed);
  const onCloseRef = useRef(onClose);
  submittingRef.current = submitting;
  bookingConfirmedRef.current = bookingConfirmed;
  onCloseRef.current = onClose;
  const today = getLocalDateInputValue();

  const openPreferredDatePicker = () => {
    const input = preferredDateInputRef.current;
    if (!input) return;

    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
      } else {
        input.focus();
        input.click();
      }
    } catch {
      input.focus();
      input.click();
    }
  };

  useBodyScrollLock(isOpen);

  // Support Escape and keyboard focus trapping without competing body-scroll locks.
  useEffect(() => {
    if (!isOpen) return undefined;

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current && !bookingConfirmedRef.current) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (bookingTimerRef.current !== null) {
        window.clearTimeout(bookingTimerRef.current);
        bookingTimerRef.current = null;
      }
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const currentCar = cars.find((car) => car.id === Number(selectedCarId)) ?? cars[0];

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setPincodeError(null);

    if (!currentCar) {
      setSubmitError('No vehicles are currently available for test-drive booking. Please try again later.');
      return;
    }

    const nextFieldErrors: typeof fieldErrors = {};
    if (!isValidFullName(fullName)) nextFieldErrors.fullName = 'Enter your full legal name using letters and normal name punctuation only.';
    if (!isValidMobileNumber(phone)) nextFieldErrors.phone = 'Enter a valid 10-digit Indian mobile number beginning with 6, 7, 8 or 9.';
    if (!isValidEmailAddress(email)) nextFieldErrors.email = 'Enter a valid email address, such as name@example.com.';
    if (!isValidStreetAddress(streetAddress)) nextFieldErrors.streetAddress = 'Enter a complete street address (8–180 characters).';
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      setSubmitError('Please correct the highlighted contact and street-address fields before booking.');
      return;
    }

    if (!isValidPinCode(pincode) || verifiedPincode !== pincode || !city || !state || !district || !postOffice) {
      const message = 'Verify your six-digit PIN code and select the matching post office before booking.';
      setPincodeError(message);
      setSubmitError(message);
      return;
    }

    if (!preferredDate || preferredDate < today) {
      setSubmitError('Please choose today or a future date for your test drive.');
      return;
    }

    if (!preferredTime) {
      setSubmitError('Please choose a preferred appointment time.');
      return;
    }

    setSubmitting(true);
    try {
      const success = await onBookTestDrive({
        carId: currentCar.id,
        carName: `${currentCar.make} ${currentCar.model}`,
        carImage: currentCar.image,
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: [streetAddress.trim(), postOffice, city, district, state, pincode].filter(Boolean).join(', '),
        streetAddress: streetAddress.trim(),
        city,
        state,
        district,
        postOffice,
        pincode,
        preferredDate,
        preferredTime,
      });

      if (!success) {
        setSubmitError('We could not save your appointment. Please check your sign-in status and try again.');
        return;
      }

      setBookingConfirmed(true);
      bookingTimerRef.current = window.setTimeout(() => {
        bookingTimerRef.current = null;
        onCloseRef.current();
      }, 2500);
    } catch (error) {
      console.error('Test-drive booking failed:', error);
      setSubmitError('Something went wrong while saving your appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto overscroll-contain bg-slate-950/80 p-2 backdrop-blur-md sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting && !bookingConfirmed) onClose();
      }}
    >
      <motion.section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="test-drive-modal-title"
        aria-describedby="test-drive-modal-description"
        initial={{ opacity: 0, scale: 0.98, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 12 }}
        className="relative flex max-h-[calc(100dvh-1rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 text-white shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* Fixed header: close action remains visible on short screens and while scrolling. */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
          <div className="min-w-0 space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-400 sm:text-xs">
              <CarIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Personalised Appointment</span>
            </div>
            <h2 id="test-drive-modal-title" className="text-lg font-black leading-tight text-white sm:text-2xl">
              Schedule a Test Drive
            </h2>
            <p id="test-drive-modal-description" className="text-[11px] leading-snug text-slate-400 sm:text-xs">
              Choose a vehicle, date and preferred appointment time.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-950 text-slate-200 shadow-lg transition hover:border-rose-400 hover:bg-slate-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/70 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close test drive appointment"
            title="Close"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {/* Only this region scrolls; the title and close control stay fixed. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 [scrollbar-color:#475569_transparent] [scrollbar-width:thin]">
          {bookingConfirmed ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex min-h-64 flex-col items-center justify-center space-y-4 py-10 text-center"
              role="status"
              aria-live="polite"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/20 text-emerald-400">
                <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold text-white">Test Drive Appointment Scheduled!</h3>
              <p className="mx-auto max-w-sm text-xs leading-relaxed text-slate-300">
                Our concierge team will reach out to confirm your appointment for{' '}
                <strong className="text-amber-400">{currentCar?.make} {currentCar?.model}</strong>{' '}
                on <strong className="text-amber-400">{preferredDate}</strong> at {preferredTime}.
              </p>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
              {submitError && (
                <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300">
                  {submitError}
                </div>
              )}

              <div>
                <label htmlFor="test-drive-car" className="mb-1.5 block font-medium text-slate-400">
                  Select Luxury Vehicle
                </label>
                <select
                  id="test-drive-car"
                  value={selectedCarId}
                  onChange={(event) => setSelectedCarId(Number(event.target.value))}
                  disabled={cars.length === 0}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-semibold text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {cars.length === 0 ? (
                    <option value={0}>No vehicles available</option>
                  ) : cars.map((car) => (
                    <option key={car.id} value={car.id}>
                      {car.make} {car.model} ({car.category})
                    </option>
                  ))}
                </select>
              </div>

              {currentCar ? (
                <div className="group relative aspect-[16/8] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
                  <img
                    src={currentCar.image}
                    alt={`${currentCar.make} ${currentCar.model}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute inset-0 flex items-end bg-gradient-to-t from-slate-950/80 via-transparent to-transparent p-3">
                    <span className="text-xs font-bold text-white">
                      {currentCar.make} {currentCar.model} • {currentCar.specs.power}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200">
                  No vehicles are currently available for booking.
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="test-drive-name" className="mb-1 block font-medium text-slate-400">Full legal name</label>
                  <input
                    id="test-drive-name"
                    type="text"
                    autoComplete="name"
                    maxLength={100}
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    onBlur={() => setFieldErrors((previous) => ({ ...previous, fullName: isValidFullName(fullName) ? undefined : 'Enter your full legal name using letters and normal name punctuation only.' }))}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? 'test-drive-name-error' : undefined}
                    placeholder="Enter your full legal name"
                    required
                    className={`w-full rounded-xl border ${fieldErrors.fullName ? 'border-rose-500' : 'border-slate-800'} bg-slate-950 p-3 text-base text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 sm:text-sm`}
                  />
                  {fieldErrors.fullName && <p id="test-drive-name-error" className="mt-1 text-[11px] text-rose-300" role="alert">{fieldErrors.fullName}</p>}
                </div>
                <div>
                  <label htmlFor="test-drive-phone" className="mb-1 block font-medium text-slate-400">Mobile Number (10 digits)</label>
                  <input
                    id="test-drive-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    pattern="[6-9][0-9]{9}"
                    maxLength={16}
                    value={phone}
                    onChange={(event) => setPhone(normalizeMobileNumber(event.target.value))}
                    onBlur={() => setFieldErrors((previous) => ({ ...previous, phone: isValidMobileNumber(phone) ? undefined : 'Enter a valid 10-digit Indian mobile number beginning with 6, 7, 8 or 9.' }))}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? 'test-drive-phone-error' : undefined}
                    placeholder="10-digit mobile number"
                    required
                    className={`w-full rounded-xl border ${fieldErrors.phone ? 'border-rose-500' : 'border-slate-800'} bg-slate-950 p-3 text-base text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 sm:text-sm`}
                  />
                  {fieldErrors.phone && <p id="test-drive-phone-error" className="mt-1 text-[11px] text-rose-300" role="alert">{fieldErrors.phone}</p>}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="test-drive-email" className="mb-1 block font-medium text-slate-400">Email Address</label>
                  <input
                    id="test-drive-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    onBlur={() => setFieldErrors((previous) => ({ ...previous, email: isValidEmailAddress(email) ? undefined : 'Enter a valid email address.' }))}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'test-drive-email-error' : undefined}
                    maxLength={254}
                    placeholder="name@example.com"
                    required
                    className={`w-full rounded-xl border ${fieldErrors.email ? 'border-rose-500' : 'border-slate-800'} bg-slate-950 p-3 text-base text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 sm:text-sm`}
                  />
                  {fieldErrors.email && <p id="test-drive-email-error" className="mt-1 text-[11px] text-rose-300" role="alert">{fieldErrors.email}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="test-drive-date" className="mb-1 block font-medium text-slate-400">Preferred Date</label>
                  <div className="relative">
                    <input
                      ref={preferredDateInputRef}
                      id="test-drive-date"
                      type="date"
                      value={preferredDate}
                      min={today}
                      onChange={(event) => {
                        const selectedDate = event.currentTarget.value;

                        if (selectedDate && selectedDate < today) {
                          setPreferredDate('');
                          setSubmitError(
                            'Past dates are not allowed. Please select today or a future date.',
                          );
                          return;
                        }

                        setPreferredDate(selectedDate);
                        setSubmitError((currentError) =>
                          currentError?.startsWith('Past dates are not allowed.')
                            ? null
                            : currentError,
                        );
                      }}
                      aria-describedby="test-drive-date-help"
                      required
                      className="w-full min-w-0 rounded-xl border border-slate-800 bg-slate-950 p-3 pr-12 text-base text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 sm:text-sm [&::-webkit-calendar-picker-indicator]:opacity-0"
                    />
                    <button
                      type="button"
                      onClick={openPreferredDatePicker}
                      aria-label="Open preferred date picker"
                      title="Choose date"
                      className="absolute inset-y-0 right-2 inline-flex w-10 items-center justify-center rounded-lg text-amber-400 transition hover:bg-slate-800 hover:text-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                    >
                      <CalendarDays className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                  <p id="test-drive-date-help" className="mt-1 text-[11px] text-slate-400">
                    Select today or a future date. Previous dates are not permitted.
                  </p>
                </div>
                <div>
                  <label htmlFor="test-drive-time" className="mb-1 block font-medium text-slate-400">Preferred Time</label>
                  <input
                    id="test-drive-time"
                    type="time"
                    value={preferredTime}
                    onChange={(event) => setPreferredTime(event.target.value)}
                    required
                    className="w-full min-w-0 rounded-xl border border-slate-800 bg-slate-950 p-3 text-base text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="test-drive-address" className="mb-1 block font-medium text-slate-400">
                  Street Address
                </label>
                <textarea
                  id="test-drive-address"
                  autoComplete="street-address"
                  value={streetAddress}
                  onChange={(event) => setStreetAddress(event.target.value)}
                  onBlur={() => setFieldErrors((previous) => ({ ...previous, streetAddress: isValidStreetAddress(streetAddress) ? undefined : 'Enter a complete street address (8–180 characters).' }))}
                  aria-invalid={Boolean(fieldErrors.streetAddress)}
                  aria-describedby={fieldErrors.streetAddress ? 'test-drive-address-error' : undefined}
                  placeholder="House / flat, street, sector, area"
                  required
                  minLength={8}
                  maxLength={180}
                  rows={3}
                  className={`w-full resize-y rounded-xl border ${fieldErrors.streetAddress ? 'border-rose-500' : 'border-slate-800'} bg-slate-950 p-3 text-base text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 sm:text-sm`}
                />
                {fieldErrors.streetAddress && <p id="test-drive-address-error" className="mt-1 text-[11px] text-rose-300" role="alert">{fieldErrors.streetAddress}</p>}
              </div>

              <IndianPostalAddressFields
                idPrefix="test-drive"
                pincode={pincode}
                onPincodeChange={(value) => {
                  setPincode(value);
                  setCity('');
                  setState('');
                  setDistrict('');
                  setPostOffice('');
                  setVerifiedPincode(null);
                  setPincodeError(null);
                }}
                onVerifiedAddressChange={(verified: VerifiedIndianAddress | null) => {
                  setCity(verified?.city || '');
                  setState(verified?.state || '');
                  setDistrict(verified?.district || '');
                  setPostOffice(verified?.postOffice || '');
                  if (verified) setPincodeError(null);
                }}
                onVerificationChange={setVerifiedPincode}
              />
              {pincodeError && <p className="text-[11px] text-rose-300" role="alert">{pincodeError}</p>}

              <button
                type="submit"
                disabled={submitting || !currentCar}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:from-amber-400 hover:to-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Saving appointment…' : 'Confirm Test Drive Appointment'}</span>
              </button>
            </form>
          )}
        </div>
      </motion.section>
    </div>
  );
};
