import { isValidPinCode } from './inputValidation';

export interface IndianPostOffice {
  id: string;
  name: string;
  district: string;
  state: string;
  block: string;
  branchType: string;
  deliveryStatus: string;
  pincode: string;
}

export interface IndianPinLookupResult {
  pincode: string;
  offices: IndianPostOffice[];
}

interface PostalApiPostOffice {
  Name?: unknown;
  District?: unknown;
  State?: unknown;
  Block?: unknown;
  BranchType?: unknown;
  DeliveryStatus?: unknown;
  Pincode?: unknown;
}

interface PostalApiResponse {
  Status?: unknown;
  Message?: unknown;
  PostOffice?: unknown;
}

const asText = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

const isUsablePostalValue = (value: string): boolean =>
  Boolean(value) && !/^(?:na|n\/a|not available|not applicable|-)$/i.test(value);

/**
 * Query the public PIN-code directory and return the post offices attached to
 * a six-digit Indian PIN. A single PIN may map to several post offices and, in
 * some cases, more than one district record, so the customer must choose the
 * office that matches their locality.
 */
export async function lookupIndianPinCode(
  pincode: string,
  fetcher: typeof fetch = fetch,
): Promise<IndianPinLookupResult> {
  if (!isValidPinCode(pincode)) {
    throw new Error('Enter a valid six-digit Indian PIN code first.');
  }

  let response: Response;
  try {
    response = await fetcher(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('We could not reach the postal directory. Check your internet connection and try again.');
  }

  if (!response.ok) {
    throw new Error('The postal directory is temporarily unavailable. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The postal directory returned an unreadable response. Please try again.');
  }

  if (!Array.isArray(payload) || payload.length === 0) {
    throw new Error('No postal records were found for this PIN code. Check the number and try again.');
  }

  const result = payload[0] as PostalApiResponse;
  if (String(result.Status).toLowerCase() !== 'success' || !Array.isArray(result.PostOffice)) {
    throw new Error('This PIN code was not found in the postal directory. Please verify it.');
  }

  const offices = (result.PostOffice as PostalApiPostOffice[])
    .map((office): IndianPostOffice | null => {
      const name = asText(office.Name);
      const district = asText(office.District);
      const state = asText(office.State);
      const block = asText(office.Block);
      const returnedPin = asText(office.Pincode);
      if (!name || !district || !state || returnedPin !== pincode) return null;
      return {
        id: [name, block, district, state].join('|').toLowerCase(),
        name,
        district,
        state,
        block,
        branchType: asText(office.BranchType),
        deliveryStatus: asText(office.DeliveryStatus),
        pincode,
      };
    })
    .filter((office): office is IndianPostOffice => office !== null);

  const uniqueOffices = Array.from(new Map(offices.map((office) => [office.id, office])).values());
  if (uniqueOffices.length === 0) {
    throw new Error('No usable post-office details were found for this PIN code. Please verify it.');
  }

  return { pincode, offices: uniqueOffices };
}

/** Returns the town/block supplied by the postal record, with district fallback. */
export function getPostalCity(office: IndianPostOffice): string {
  return isUsablePostalValue(office.block) ? office.block : office.district;
}
