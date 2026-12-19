# Customer details and Indian postal validation

Checkout, profile editing and test-drive booking validate customer details before submission.

- **Full legal name:** 2–100 Unicode letters/marks with common name punctuation. Digits and symbols are rejected.
- **Indian mobile number:** exactly 10 digits, beginning with 6, 7, 8 or 9. The input removes non-numeric separators and normalizes an unambiguous `+91` country prefix or leading domestic `0`; the stored value must still be exactly 10 digits.
- **Email address:** basic valid email structure, no whitespace, maximum 254 characters.
- **Street address:** 8–180 characters, including at least one letter or digit. Control characters and angle brackets are rejected.
- **Indian PIN code:** exactly 6 digits, beginning with 1–9. Letters and separators are removed from the input, but extra digits are not silently truncated to a valid six-digit PIN.

## PIN lookup flow

1. The customer enters a six-digit PIN and selects **Verify PIN**.
2. The app queries an independent postal-directory API (`api.postalpincode.in`) and confirms that returned records contain the same PIN.
3. If multiple post offices are listed for the PIN, the customer must choose the post office/locality that matches the street address.
4. The selected record fills the postal town/block, district and state. The city/town and state fields are read-only so they cannot drift away from the selected postal record.
5. Changing the PIN clears the selected office and requires a new lookup. If the service is unavailable, the form does not silently accept an unverified PIN.

**Data-source distinction:** the automatic lookup currently uses an independent third-party API, not an India Post-owned endpoint. The form provides a link to the Department of Posts' official **Know Your PIN Code** portal for cross-checking: https://dac.indiapost.gov.in/mypincode/home. The Government of India's Open Government Data platform also publishes the All India PIN Code Directory, including post-office, district and state fields: https://data.gov.in/catalog/all-india-pincode-directory-through-webservice.

Postal blocks are not always identical to municipal city names. For that reason, the form labels the field **City / Town / Postal Block**, and also displays the selected postal district and office. A single PIN may map to multiple post offices, so the customer chooses the relevant one.

## What this does and does not verify

These checks validate formats and the postal-directory association returned for the selected PIN. They do **not** prove that a person lives at the address, owns the phone number or controls the email inbox. Those ownership checks require separate OTP or document-verification flows. City/state values are populated by the client-side postal lookup; Firestore rules enforce the required field shapes and formats, but do not independently call the postal directory to prove that the submitted locality matches the PIN. A production-grade authoritative check would require a trusted server-side postal lookup.


## Customer-facing verification boundaries

The application stores phone and PIN values as strings (not arithmetic numbers) but accepts only numeric digits after normalization. This avoids numeric coercion and keeps consistent string-based identifiers. The app validates name, mobile, email and street-address formats. PIN lookup populates City/Town/Postal Block, District, State and Post Office; the customer selects the correct post office when the PIN maps to multiple records.

This is postal-directory matching, not proof of residence or identity. Phone/email ownership would need OTP verification. Exact street-address existence would need a trusted address-verification source or manual document review.
