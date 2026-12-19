import { describe, expect, it, vi } from 'vitest';
import { getPostalCity, lookupIndianPinCode } from '../src/utils/indianAddressLookup';

const successResponse = (postOffice: unknown[]) => [{
  Message: `Number of post office(s) found: ${postOffice.length}`,
  Status: 'Success',
  PostOffice: postOffice,
}];

const office = (overrides: Record<string, string> = {}) => ({
  Name: 'Central Post Office',
  District: 'New Delhi',
  State: 'Delhi',
  Block: 'New Delhi',
  BranchType: 'Head Post Office',
  DeliveryStatus: 'Delivery',
  Pincode: '110001',
  ...overrides,
});

const mockResponse = (payload: unknown, ok = true) => ({
  ok,
  json: vi.fn().mockResolvedValue(payload),
}) as unknown as Response;

describe('Indian PIN-code postal lookup', () => {
  it('rejects invalid PIN codes before making a network request', async () => {
    const fetcher = vi.fn();
    await expect(lookupIndianPinCode('012345', fetcher as unknown as typeof fetch))
      .rejects.toThrow('six-digit Indian PIN code');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('returns post-office, block, district and state details for a valid PIN', async () => {
    const fetcher = vi.fn().mockResolvedValue(mockResponse(successResponse([office()])));
    const result = await lookupIndianPinCode('110001', fetcher as unknown as typeof fetch);

    expect(fetcher).toHaveBeenCalledWith(
      'https://api.postalpincode.in/pincode/110001',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(result.pincode).toBe('110001');
    expect(result.offices).toHaveLength(1);
    expect(result.offices[0]).toMatchObject({
      name: 'Central Post Office',
      district: 'New Delhi',
      state: 'Delhi',
      block: 'New Delhi',
    });
    expect(getPostalCity(result.offices[0])).toBe('New Delhi');
  });

  it('keeps multiple post offices so customers can select the correct locality', async () => {
    const fetcher = vi.fn().mockResolvedValue(mockResponse(successResponse([
      office({ Name: 'Baroda House', Block: 'New Delhi', District: 'Central Delhi' }),
      office({ Name: 'New Delhi GPO', Block: 'New Delhi', District: 'New Delhi' }),
    ])));
    const result = await lookupIndianPinCode('110001', fetcher as unknown as typeof fetch);

    expect(result.offices).toHaveLength(2);
    expect(result.offices.map((item) => item.district)).toEqual(['Central Delhi', 'New Delhi']);
  });


  it('rejects directory entries whose returned PIN does not match the requested PIN', async () => {
    const fetcher = vi.fn().mockResolvedValue(mockResponse(successResponse([
      office({ Pincode: '110002' }),
    ])));
    await expect(lookupIndianPinCode('110001', fetcher as unknown as typeof fetch))
      .rejects.toThrow('No usable post-office details');
  });

  it('falls back to the postal district when the block field is an unavailable marker', () => {
    expect(getPostalCity({
      id: 'test',
      name: 'Test Post Office',
      district: 'Jalandhar',
      state: 'Punjab',
      block: 'NA',
      branchType: 'Sub Post Office',
      deliveryStatus: 'Delivery',
      pincode: '144001',
    })).toBe('Jalandhar');
  });

  it('rejects unknown PIN codes returned by the directory', async () => {
    const fetcher = vi.fn().mockResolvedValue(mockResponse([{ Status: 'Error', Message: 'No records found', PostOffice: null }]));
    await expect(lookupIndianPinCode('999999', fetcher as unknown as typeof fetch))
      .rejects.toThrow('not found in the postal directory');
  });

  it('handles network and HTTP errors without pretending that a PIN was verified', async () => {
    const networkFailure = vi.fn().mockRejectedValue(new Error('Network offline'));
    await expect(lookupIndianPinCode('110001', networkFailure as unknown as typeof fetch))
      .rejects.toThrow('could not reach the postal directory');

    const httpFailure = vi.fn().mockResolvedValue(mockResponse([], false));
    await expect(lookupIndianPinCode('110001', httpFailure as unknown as typeof fetch))
      .rejects.toThrow('temporarily unavailable');
  });
});
