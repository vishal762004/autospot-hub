
/**
 * @file firebase.ts
 * @description Firebase initialization and Authentication/Firestore helpers for Auto Spot Hub.
 */

import { initializeApp, getApps, getApp } from 'firebase/app';

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
} from 'firebase/firestore';

import firebaseConfig from '../../firebase-applet-config.json';
import { UserProfile, Order, TestDriveAppointment } from '../types';
import { isValidEmailAddress, isValidMobileNumber, isValidPinCode, normalizeMobileNumber, normalizePinCodeInput } from '../utils/inputValidation';

// ============================================================
// LOGIN LOG MODEL
// ============================================================

export interface LoginLogRecord {
  id: string;
  uid: string;
  email: string;
  name: string;
  provider: string;
  timestamp: string;
  userAgent?: string;
}

// ============================================================
// FIREBASE INITIALIZATION
// ============================================================

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = getFirestore(
  app,
  firebaseConfig.firestoreDatabaseId &&
    firebaseConfig.firestoreDatabaseId !== '(default)'
    ? firebaseConfig.firestoreDatabaseId
    : undefined
);

export const googleProvider = new GoogleAuthProvider();

// ============================================================
// ADMIN AUTHENTICATION
// ============================================================

/**
 * Checks whether the signed-in user has a server-issued admin claim.
 */
export async function isCurrentUserAdmin(
  user: FirebaseUser | null = auth.currentUser
) {
  if (!user) return false;

  const tokenResult = await user.getIdTokenResult();

  return tokenResult.claims.admin === true;
}

// ============================================================
// GOOGLE LOGIN
// ============================================================

/**
 * Sign in with Google Popup.
 */
export async function loginWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);

    return result.user;
  } catch (error: unknown) {
    console.error('Google Sign In Error:', error);
    throw error;
  }
}

// ============================================================
// USER PROFILE SYNCHRONIZATION
// ============================================================

/**
 * Sync or create user profile in Firestore document:
 * users/{uid}
 *
 * Existing protected fields are preserved rather than rewritten.
 * Optional fields are included only when they contain valid values.
 */
export async function syncUserProfileDoc(
  user: FirebaseUser,
  additionalData?: Partial<UserProfile>
) {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  const timestamp = new Date().toISOString();

  // ----------------------------------------------------------
  // EXISTING USER PROFILE
  // ----------------------------------------------------------

  if (snap.exists()) {
    const existing = snap.data() as Partial<UserProfile>;

    // Build the profile returned to the application.
    const updated: UserProfile = {
      uid: user.uid,

      name:
        additionalData?.name ??
        existing.name ??
        user.displayName ??
        'Luxury Collector',

      email: (additionalData?.email?.trim() && isValidEmailAddress(additionalData.email)
        ? additionalData.email.trim()
        : existing.email?.trim() && isValidEmailAddress(existing.email)
          ? existing.email.trim()
          : user.email ?? ''),

      phone: (() => {
        const candidate = normalizeMobileNumber(
          additionalData?.phone ?? existing.phone ?? user.phoneNumber ?? '',
        );
        return isValidMobileNumber(candidate) ? candidate : '';
      })(),

      address:
        additionalData?.address ??
        existing.address ??
        '',

      city:
        additionalData?.city ??
        existing.city ??
        '',

      pincode: (() => {
        const candidate = normalizePinCodeInput(additionalData?.pincode ?? existing.pincode ?? '');
        return isValidPinCode(candidate) ? candidate : '';
      })(),
      state: additionalData?.state ?? existing.state ?? '',
      district: additionalData?.district ?? existing.district ?? '',
      postOffice: additionalData?.postOffice ?? existing.postOffice ?? '',

      avatarUrl:
        additionalData?.avatarUrl ??
        existing.avatarUrl ??
        user.photoURL ??
        '',

      carsViewedCount: existing.carsViewedCount ?? 0,

      // Preserve createdAt only when it already exists.
      ...(typeof existing.createdAt === 'string'
        ? { createdAt: existing.createdAt }
        : {}),

      // Preserve lastLoginAt only when it already exists.
      ...(typeof existing.lastLoginAt === 'string'
        ? { lastLoginAt: existing.lastLoginAt }
        : {}),

      // Preserve loginCount only when it already exists.
      ...(typeof existing.loginCount === 'number'
        ? { loginCount: existing.loginCount }
        : {}),

      updatedAt: timestamp,
    };

    // Only update customer-editable fields.
    // Existing protected fields remain unchanged.
    const profileUpdate: Partial<UserProfile> = {
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      address: updated.address,
      city: updated.city,
      pincode: updated.pincode,
      state: updated.state,
      district: updated.district,
      postOffice: updated.postOffice,
      avatarUrl: updated.avatarUrl,
      updatedAt: timestamp,
    };

    await setDoc(userRef, profileUpdate, { merge: true });

    return updated;
  }

  // ----------------------------------------------------------
  // NEW USER PROFILE
  // ----------------------------------------------------------

  const newProfile: UserProfile = {
    uid: user.uid,

    name:
      additionalData?.name ??
      user.displayName ??
      'Luxury Collector',

    email: additionalData?.email?.trim() && isValidEmailAddress(additionalData.email)
      ? additionalData.email.trim()
      : user.email ?? '',

    phone: (() => {
      const candidate = normalizeMobileNumber(additionalData?.phone ?? user.phoneNumber ?? '');
      return isValidMobileNumber(candidate) ? candidate : '';
    })(),

    address: additionalData?.address ?? '',
    city: additionalData?.city ?? '',
    pincode: (() => {
      const candidate = normalizePinCodeInput(additionalData?.pincode ?? '');
      return isValidPinCode(candidate) ? candidate : '';
    })(),
    state: additionalData?.state ?? '',
    district: additionalData?.district ?? '',
    postOffice: additionalData?.postOffice ?? '',

    avatarUrl:
      additionalData?.avatarUrl ??
      user.photoURL ??
      '',

    carsViewedCount: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
    loginCount: 0,
  };

  await setDoc(userRef, newProfile);

  return newProfile;
}

// ============================================================
// ADMIN: FETCH ALL USERS
// ============================================================

/**
 * Fetch all user profiles registered in Firestore.
 */
export async function fetchAllUsersForAdmin() {
  try {
    const snap = await getDocs(collection(db, 'users'));

    const list: UserProfile[] = [];

    snap.forEach((docSnap) => {
      list.push({
        uid: docSnap.id,
        ...(docSnap.data() as Omit<UserProfile, 'uid'>),
      });
    });

    return list;
  } catch (err) {
    console.error('Error fetching all users:', err);
    throw err;
  }
}

// ============================================================
// ADMIN: FETCH LOGIN LOGS
// ============================================================

/**
 * Fetch all user login logs from Firestore.
 */
export async function fetchAllLoginLogsForAdmin() {
  try {
    const snap = await getDocs(collection(db, 'loginLogs'));

    const list: LoginLogRecord[] = [];

    snap.forEach((docSnap) => {
      list.push(docSnap.data() as LoginLogRecord);
    });

    return list.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() -
        new Date(a.timestamp).getTime()
    );
  } catch (err) {
    console.error('Error fetching login logs:', err);
    throw err;
  }
}

// ============================================================
// ADMIN: FETCH ALL ORDERS
// ============================================================

/**
 * Fetch all orders across all users from Firestore.
 */
export async function fetchAllOrdersForAdmin(): Promise<Order[]> {
  try {
    const snap = await getDocs(collection(db, 'orders'));

    const list: Order[] = [];

    snap.forEach((docSnap) => {
      // Use the actual Firestore document path as the actionable order ID.
      // Older records may contain a stale/mismatched `id` field.
      list.push({ ...docSnap.data(), id: docSnap.id } as Order);
    });

    return list.sort(
      (a, b) =>
        new Date(b.date || 0).getTime() -
        new Date(a.date || 0).getTime()
    );
  } catch (err) {
    console.error('Error fetching all orders for admin:', err);
    throw err;
  }
}

// ============================================================
// ADMIN: FETCH ALL TEST DRIVES
// ============================================================

/**
 * Fetch all test drive appointments from Firestore.
 */
export async function fetchAllTestDrivesForAdmin(): Promise<TestDriveAppointment[]> {
  try {
    const snap = await getDocs(collection(db, 'testDrives'));

    const list: TestDriveAppointment[] = [];

    snap.forEach((docSnap) => {
      // The document path is authoritative for updates. Some legacy bookings
      // may have a stale `id` field stored inside their data.
      list.push({ ...docSnap.data(), id: docSnap.id } as TestDriveAppointment);
    });

    return list;
  } catch (err) {
    console.error('Error fetching all test drives:', err);
    throw err;
  }
}

// ============================================================
// ADMIN: UPDATE ORDER STATUS
// ============================================================

/**
 * Update order status in Firestore.
 */
export async function updateOrderStatusInFirestore(
  orderId: string,
  newStatus: Order['status']
) {
  try {
    const orderRef = doc(db, 'orders', orderId);

    await updateDoc(orderRef, {
      status: newStatus,
    });
  } catch (err) {
    console.error('Error updating order status:', err);
    throw err;
  }
}


// ============================================================
// CUSTOMER: CANCEL ORDER
// ============================================================

/**
 * Mark a customer's own eligible order as cancelled.
 * Firestore rules enforce ownership and the Confirmed -> Cancelled transition.
 */
export async function cancelOrderForCustomer(orderId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw Object.assign(new Error('Please sign in again to cancel this order.'), { code: 'unauthenticated' });
  }
  if (!orderId || orderId.includes('/')) {
    throw Object.assign(new Error('The order reference is invalid. Refresh your orders and try again.'), { code: 'invalid-argument' });
  }

  const orderRef = doc(db, 'orders', orderId);
  try {
    // Read the authoritative Firestore document, not a cached invoice/card object.
    const snapshot = await getDoc(orderRef);
    if (!snapshot.exists()) {
      throw Object.assign(new Error('This order could not be found. Refresh your orders and try again.'), { code: 'not-found' });
    }

    const order = snapshot.data();
    if (order.userId !== user.uid) {
      throw Object.assign(new Error('You can only cancel orders from your own account.'), { code: 'permission-denied' });
    }
    if (order.status !== 'Confirmed') {
      throw Object.assign(new Error('This order can no longer be cancelled because it is not in Confirmed status.'), { code: 'failed-precondition' });
    }

    // The Firestore rule independently checks ownership, current status and that
    // status is the only field being changed. updateDoc avoids transaction setup
    // issues in browsers with restricted/offline transaction connectivity.
    await updateDoc(orderRef, { status: 'Cancelled' });

    // Verify the server accepted the status transition before reporting success.
    const confirmedSnapshot = await getDoc(orderRef);
    if (!confirmedSnapshot.exists() || confirmedSnapshot.data().status !== 'Cancelled') {
      throw Object.assign(new Error('The cancellation was submitted but could not be verified. Refresh your orders before trying again.'), { code: 'unverified' });
    }
  } catch (err) {
    console.error('Error cancelling customer order:', err);
    throw err;
  }
}

// ============================================================
// ADMIN: UPDATE TEST DRIVE STATUS
// ============================================================

/**
 * Update test drive status in Firestore.
 */
export async function updateTestDriveStatusInFirestore(
  testDriveId: string,
  newStatus: TestDriveAppointment['status']
) {
  try {
    const tdRef = doc(db, 'testDrives', testDriveId);

    await updateDoc(tdRef, {
      status: newStatus,
    });
  } catch (err) {
    console.error('Error updating test drive status:', err);
    throw err;
  }
}

// ============================================================
// USER: FETCH PROFILE
// ============================================================

/**
 * Fetch user profile from Firestore.
 */
export async function getUserProfile(
  uid: string
): Promise<UserProfile | null> {
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    return null;
  } catch (err) {
    console.error('Error fetching user profile:', err);
    return null;
  }
}

// ============================================================
// USER: UPDATE PROFILE
// ============================================================

/**
 * Update user profile in Firestore.
 *
 * Only customer-editable fields are allowed.
 * Protected account fields cannot be changed through this function.
 */
export async function updateUserProfileDoc(
  uid: string,
  data: Partial<UserProfile>
) {
  try {
    const userRef = doc(db, 'users', uid);

    // Explicit allow-list of customer-editable fields.
    // Protected fields such as UID, counters and timestamps
    // are deliberately excluded.
    const profileUpdate: Partial<UserProfile> = {
      ...(typeof data.name === 'string' ? { name: data.name } : {}),
      ...(typeof data.email === 'string' ? { email: data.email } : {}),
      ...(typeof data.phone === 'string' ? { phone: data.phone } : {}),
      ...(typeof data.address === 'string' ? { address: data.address } : {}),
      ...(typeof data.city === 'string' ? { city: data.city } : {}),
      ...(typeof data.pincode === 'string' ? { pincode: data.pincode } : {}),
      ...(typeof data.state === 'string' ? { state: data.state } : {}),
      ...(typeof data.district === 'string' ? { district: data.district } : {}),
      ...(typeof data.postOffice === 'string' ? { postOffice: data.postOffice } : {}),
      ...(typeof data.avatarUrl === 'string'
        ? { avatarUrl: data.avatarUrl }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    await setDoc(userRef, profileUpdate, { merge: true });
  } catch (err) {
    console.error('Error updating user profile in Firestore:', err);
    throw err;
  }
}

// ============================================================
// USER: FETCH ORDERS
// ============================================================

/**
 * Fetch orders for a specific user from Firestore.
 */
export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid)
    );

    const querySnapshot = await getDocs(q);

    const list: Order[] = [];

    querySnapshot.forEach((docSnap) => {
      // Use the actual Firestore document path as the actionable order ID.
      // Older records may contain a stale/mismatched `id` field.
      list.push({ ...docSnap.data(), id: docSnap.id } as Order);
    });

    return list.sort(
      (a, b) =>
        new Date(b.date).getTime() -
        new Date(a.date).getTime()
    );
  } catch (err) {
    console.error('Error fetching orders:', err);
    return [];
  }
}

// ============================================================
// USER: SAVE ORDER
// ============================================================

/**
 * Save a new order to Firestore.
 */
export async function saveOrderToFirestore(order: Order) {
  try {
    const orderRef = doc(db, 'orders', order.id);

    await setDoc(orderRef, {
      ...order,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error saving order to Firestore:', err);
    throw err;
  }
}

// ============================================================
// USER: FETCH TEST DRIVES
// ============================================================

/**
 * Fetch test drive appointments for a specific user.
 */
export async function fetchUserTestDrives(
  uid: string
): Promise<TestDriveAppointment[]> {
  try {
    const q = query(
      collection(db, 'testDrives'),
      where('userId', '==', uid)
    );

    const querySnapshot = await getDocs(q);

    const list: TestDriveAppointment[] = [];

    querySnapshot.forEach((docSnap) => {
      // The document path is authoritative for updates. Some legacy bookings
      // may have a stale `id` field stored inside their data.
      list.push({ ...docSnap.data(), id: docSnap.id } as TestDriveAppointment);
    });

    return list;
  } catch (err) {
    console.error('Error fetching test drives:', err);
    return [];
  }
}

// ============================================================
// USER: SAVE TEST DRIVE
// ============================================================

/**
 * Save a new test drive appointment to Firestore.
 */
export async function saveTestDriveToFirestore(
  testDrive: TestDriveAppointment
) {
  try {
    const docRef = doc(db, 'testDrives', testDrive.id);

    await setDoc(docRef, {
      ...testDrive,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error saving test drive to Firestore:', err);
    throw err;
  }
}

// ============================================================
// LOGOUT
// ============================================================

/**
 * Sign out the current user.
 */
export async function logoutUser() {
  await signOut(auth);
}
