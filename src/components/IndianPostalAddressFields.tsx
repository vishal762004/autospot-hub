import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, LoaderCircle, MapPin, Search } from 'lucide-react';
import { normalizePinCodeInput } from '../utils/inputValidation';
import { getPostalCity, IndianPostOffice, lookupIndianPinCode } from '../utils/indianAddressLookup';

export interface VerifiedIndianAddress {
  pincode: string;
  city: string;
  state: string;
  district: string;
  postOffice: string;
}

interface IndianPostalAddressFieldsProps {
  idPrefix: string;
  pincode: string;
  onPincodeChange: (value: string) => void;
  onVerifiedAddressChange: (value: VerifiedIndianAddress | null) => void;
  onVerificationChange: (verifiedPincode: string | null) => void;
}

export const IndianPostalAddressFields: React.FC<IndianPostalAddressFieldsProps> = ({
  idPrefix,
  pincode,
  onPincodeChange,
  onVerifiedAddressChange,
  onVerificationChange,
}) => {
  const [status, setStatus] = useState<'idle' | 'checking' | 'choose-office' | 'verified' | 'error'>('idle');
  const [message, setMessage] = useState('Enter your six-digit PIN code and verify it to find the matching post office, city and state.');
  const [offices, setOffices] = useState<IndianPostOffice[]>([]);
  const [selectedOfficeId, setSelectedOfficeId] = useState('');
  const [selectedOffice, setSelectedOffice] = useState<IndianPostOffice | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    requestId.current += 1;
    setStatus('idle');
    setMessage('Enter your six-digit PIN code and verify it to find the matching post office, city and state.');
    setOffices([]);
    setSelectedOfficeId('');
    setSelectedOffice(null);
  }, [pincode]);

  const selectOffice = (office: IndianPostOffice) => {
    setSelectedOfficeId(office.id);
    setSelectedOffice(office);
    setStatus('verified');
    setMessage(`PIN ${office.pincode} matched ${office.name}, ${office.district}, ${office.state}.`);
    onVerifiedAddressChange({
      pincode: office.pincode,
      city: getPostalCity(office),
      state: office.state,
      district: office.district,
      postOffice: office.name,
    });
    onVerificationChange(office.pincode);
  };

  const handleVerify = async () => {
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      setStatus('error');
      setMessage('Enter a valid six-digit Indian PIN code.');
      onVerifiedAddressChange(null);
      onVerificationChange(null);
      return;
    }

    const currentRequest = ++requestId.current;
    setStatus('checking');
    setMessage('Checking the postal directory…');
    setOffices([]);
    setSelectedOfficeId('');
    setSelectedOffice(null);
    onVerifiedAddressChange(null);
    onVerificationChange(null);

    try {
      const result = await lookupIndianPinCode(pincode);
      if (currentRequest !== requestId.current) return;
      setOffices(result.offices);
      if (result.offices.length === 1) {
        selectOffice(result.offices[0]);
      } else {
        setStatus('choose-office');
        setMessage(`We found ${result.offices.length} post offices for PIN ${pincode}. Select the one that matches your locality. The postal town/block and state will be filled from that record.`);
      }
    } catch (error) {
      if (currentRequest !== requestId.current) return;
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'PIN verification failed. Please try again.');
      onVerifiedAddressChange(null);
      onVerificationChange(null);
    }
  };

  const messageColor = status === 'verified'
    ? 'text-emerald-300'
    : status === 'error'
      ? 'text-rose-300'
      : 'text-slate-400';

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4" aria-label="Postal address verification">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${idPrefix}-pincode`} className="mb-1 block font-medium text-slate-300">PIN code</label>
          <input
            id={`${idPrefix}-pincode`}
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="[1-9][0-9]{5}"
            maxLength={12}
            value={pincode}
            onChange={(event) => {
              requestId.current += 1;
              onPincodeChange(normalizePinCodeInput(event.target.value));
              onVerifiedAddressChange(null);
              onVerificationChange(null);
            }}
            aria-describedby={`${idPrefix}-pin-status`}
            aria-invalid={status === 'error'}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-white outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
            placeholder="Enter 6-digit PIN code"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleVerify()}
          disabled={status === 'checking' || pincode.length !== 6}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === 'checking' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {status === 'checking' ? 'Checking…' : 'Verify PIN'}
        </button>
      </div>

      <p id={`${idPrefix}-pin-status`} className={`mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed ${messageColor}`} role="status" aria-live="polite">
        {status === 'verified' ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
        <span>{message}</span>
      </p>

      {offices.length > 1 && (
        <div className="mt-3">
          <label htmlFor={`${idPrefix}-post-office`} className="mb-1 block font-medium text-slate-300">Select your post office / locality</label>
          <select
            id={`${idPrefix}-post-office`}
            value={selectedOfficeId}
            onChange={(event) => {
              const office = offices.find((item) => item.id === event.target.value);
              if (office) selectOffice(office);
            }}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-white outline-none focus:border-amber-400"
          >
            <option value="">Choose the post office matching your address</option>
            {offices.map((office) => (
              <option key={office.id} value={office.id}>
                {office.name} — {getPostalCity(office)}, {office.district}, {office.state}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-city`} className="mb-1 block font-medium text-slate-400">City / Town / Postal Block</label>
          <input
            id={`${idPrefix}-city`}
            value={selectedOffice ? getPostalCity(selectedOffice) : ''}
            readOnly
            aria-readonly="true"
            placeholder="Filled after PIN verification"
            className="w-full rounded-xl border border-slate-800 bg-slate-900 p-3 text-slate-200 placeholder:text-slate-600"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-state`} className="mb-1 block font-medium text-slate-400">State / Union Territory</label>
          <input
            id={`${idPrefix}-state`}
            value={selectedOffice?.state || ''}
            readOnly
            aria-readonly="true"
            placeholder="Filled after PIN verification"
            className="w-full rounded-xl border border-slate-800 bg-slate-900 p-3 text-slate-200 placeholder:text-slate-600"
          />
        </div>
      </div>

      {selectedOffice ? (
        <p className="mt-2 text-[11px] text-emerald-300">
          Postal district: {selectedOffice.district} · Post office: {selectedOffice.name}
        </p>
      ) : (
        <p className="mt-2 text-[10px] text-slate-500">
          Postal district and post office details appear after PIN verification.
        </p>
      )}
      <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
        The postal directory supplies a town/block, district and state association for the selected post office; a postal block is not always the same as a municipal city. This lookup cannot prove who lives at an address or who owns a phone number or email.
      </p>
      <a
        href="https://dac.indiapost.gov.in/mypincode/home"
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-flex text-[10px] font-semibold text-amber-300 underline decoration-amber-500/50 underline-offset-2 hover:text-amber-200"
      >
        Cross-check this PIN with the official India Post lookup
      </a>
    </section>
  );
};
