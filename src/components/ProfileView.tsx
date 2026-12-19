/**
 * @file ProfileView.tsx
 * @description User Profile management view displaying editable account profile info,
 * avatar image upload, purchase order history with PDF invoice download, and scheduled test drives.
 */

import React, { useState, useEffect } from 'react';
import { Camera, User, Phone, Mail, MapPin, Package, Calendar, History, FileText, CheckCircle2, LogOut, LogIn, XCircle, Clock, AlertCircle } from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { UserProfile, Order, TestDriveAppointment } from '../types';
import { formatCurrency } from '../utils/taxCalculator';
import { SmartCarImage } from './SmartCarImage';
import { normalizePinCodeInput, isValidEmailAddress, isValidFullName, isValidMobileNumber, isValidPinCode, isValidStreetAddress, normalizeMobileNumber } from '../utils/inputValidation';
import { IndianPostalAddressFields, type VerifiedIndianAddress } from './IndianPostalAddressFields';

interface ProfileViewProps {
  user: UserProfile;
  onUpdateUser: (updatedUser: UserProfile) => void | Promise<void>;
  orders: Order[];
  testDrives: TestDriveAppointment[];
  currentUser: FirebaseUser | null;
  onOpenAuthModal: () => void;
  onLogout: () => void;
  onCancelTestDrive: (testDriveId: string) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  initialTab?: 'info' | 'orders' | 'testdrives' | 'history' | 'testdrive-history';
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  onUpdateUser,
  orders,
  testDrives,
  currentUser,
  onOpenAuthModal,
  onLogout,
  onCancelTestDrive,
  onCancelOrder,
  initialTab = 'info',
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'orders' | 'testdrives' | 'history'>(
    initialTab === 'testdrive-history' ? 'history' : initialTab,
  );

  // Form State
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email || currentUser?.email || '');
  const [phone, setPhone] = useState(() => normalizeMobileNumber(user.phone));
  const [address, setAddress] = useState(user.address);
  const [city, setCity] = useState(user.city);
  const [pincode, setPincode] = useState(() => normalizePinCodeInput(user.pincode));
  const [state, setState] = useState(user.state || '');
  const [district, setDistrict] = useState(user.district || '');
  const [postOffice, setPostOffice] = useState(user.postOffice || '');
  const [verifiedPincode, setVerifiedPincode] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [orderCancelError, setOrderCancelError] = useState<string | null>(null);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const activeOrders = orders.filter((order) => order.status !== 'Cancelled' && order.status !== 'Delivered');
  const orderHistory = orders.filter((order) => order.status === 'Cancelled' || order.status === 'Delivered');
  const upcomingTestDrives = testDrives.filter(
    (appointment) => appointment.status === 'Scheduled' && appointment.preferredDate >= todayKey,
  );
  const testDriveHistory = testDrives.filter(
    (appointment) => appointment.status !== 'Scheduled' || appointment.preferredDate < todayKey,
  );
  const historyRecords = [
    ...orderHistory.map((order) => ({
      kind: 'order' as const,
      id: order.id,
      timestamp: Date.parse(order.date) || 0,
      order,
    })),
    ...testDriveHistory.map((appointment) => ({
      kind: 'test-drive' as const,
      id: appointment.id,
      timestamp: Date.parse(appointment.bookedAt) || Date.parse(appointment.preferredDate) || 0,
      appointment,
    })),
  ].sort((a, b) => b.timestamp - a.timestamp).slice(0, 6);

  // Sync internal state when props change
  useEffect(() => {
    setName(user.name);
    setEmail(user.email || currentUser?.email || '');
    setPhone(normalizeMobileNumber(user.phone));
    setAddress(user.address);
    setCity(user.city);
    setPincode(normalizePinCodeInput(user.pincode));
    setState(user.state || '');
    setDistrict(user.district || '');
    setPostOffice(user.postOffice || '');
    setVerifiedPincode(null);
  }, [user, currentUser?.email]);

  // Avatar Upload Handler
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        void Promise.resolve(onUpdateUser({ ...user, email: email || currentUser?.email || '', avatarUrl: base64 }))
          .catch((error: unknown) => {
            console.error('Unable to save profile avatar:', error);
          });
      };
      reader.readAsDataURL(file);
    }
  };

  // Form Submission
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setSavedSuccess(false);

    if (!isValidFullName(name)) {
      setProfileError('Enter your full legal name using letters and normal name punctuation only.');
      return;
    }
    if (!isValidEmailAddress(email)) {
      setProfileError('Enter a valid email address.');
      return;
    }
    if (!isValidStreetAddress(address)) {
      setProfileError('Enter a complete street address (8–180 characters).');
      return;
    }
    if (!isValidMobileNumber(phone)) {
      setProfileError('Enter a valid 10-digit Indian mobile number beginning with 6, 7, 8 or 9.');
      return;
    }
    if (!isValidPinCode(pincode)) {
      setProfileError('Enter a valid six-digit Indian PIN code.');
      return;
    }
    if (verifiedPincode !== pincode || !city || !state || !district || !postOffice) {
      setProfileError('Verify your PIN code and select the matching post office before saving your address.');
      return;
    }

    try {
      await onUpdateUser({
        ...user,
        name,
        email: email.trim(),
        phone,
        address,
        city,
        pincode,
        state,
        district,
        postOffice,
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (error) {
      console.error('Profile update was not saved:', error);
      setSavedSuccess(false);
      setProfileError('We could not save your details. Please try again.');
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-white space-y-6">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-12 shadow-2xl space-y-6">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto shadow-lg shadow-amber-500/10">
            <User className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-amber-200 via-white to-amber-400 bg-clip-text text-transparent">
              Your Auto Spot Hub Account
            </h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Sign in to view your bookings, keep track of your orders and manage your contact details in one place.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={onOpenAuthModal}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-105"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Create Account</span>
            </button>
          </div>

        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-white space-y-8">

      {/* USER HEADER BANNER CARD */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col md:flex-row items-center gap-6">

        {/* Avatar Upload */}
        <div className="relative group">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-slate-950 border-4 border-amber-400 shadow-xl flex items-center justify-center text-amber-400 font-bold text-3xl">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user.name.charAt(0)
            )}
          </div>

          <label
            htmlFor="avatar-upload"
            className="absolute bottom-0 right-0 p-2 rounded-full bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer shadow-lg transition-transform group-hover:scale-110"
            title="Upload New Avatar"
          >
            <Camera className="w-4 h-4" />
            <input
              id="avatar-upload"
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </label>
        </div>

        {/* User Info Details */}
        <div className="text-center md:text-left space-y-1 flex-1">
          <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
            <h2 className="text-2xl font-black text-white">{user.name}</h2>
            <span className="bg-amber-500/15 text-amber-300 text-[10px] font-bold px-2.5 py-1 rounded-full border border-amber-500/25">
              Auto Spot Hub Member
            </span>
          </div>
          <p className="text-xs text-slate-400 flex items-center justify-center md:justify-start gap-1 flex-wrap">
            <Mail className="w-3.5 h-3.5 text-amber-400" />
            <span>{user.email}</span>
            {user.phone && <><span className="mx-1">•</span><Phone className="w-3.5 h-3.5 text-amber-400" /><span>{user.phone}</span></>}
          </p>
          <p className="text-xs text-slate-400 flex items-center justify-center md:justify-start gap-1">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>{user.city ? `${user.city}, India` : 'Location not added'}</span>
          </p>

          <div className="pt-2 flex justify-center md:justify-start">
            <button
              onClick={onLogout}
              className="px-3.5 py-1.5 rounded-xl bg-slate-950 border border-slate-700 hover:border-rose-500 text-slate-300 hover:text-rose-400 text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* STATS SUMMARY PILLS */}
        <div className="grid w-full grid-cols-2 gap-3 text-center text-xs md:w-auto">
          <div className="min-w-24 rounded-2xl border border-slate-800 bg-slate-950 p-3">
            <span className="text-lg font-black text-amber-400">{upcomingTestDrives.length}</span>
            <p className="text-[10px] font-medium uppercase text-slate-400">Upcoming Drives</p>
          </div>
          <div className="min-w-24 rounded-2xl border border-slate-800 bg-slate-950 p-3">
            <span className="text-lg font-black text-amber-400">{activeOrders.length}</span>
            <p className="text-[10px] font-medium uppercase text-slate-400">Orders</p>
          </div>
        </div>

      </div>

      {/* PROFILE TABS NAVIGATION */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-800 [scrollbar-width:none]">
        <button
          onClick={() => setActiveTab('info')}
          className={`shrink-0 whitespace-nowrap px-3 sm:px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'info'
              ? 'border-amber-400 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Profile Information</span>
        </button>

        <button
          onClick={() => setActiveTab('orders')}
          className={`shrink-0 whitespace-nowrap px-3 sm:px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'orders'
              ? 'border-amber-400 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>My Orders ({activeOrders.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('testdrives')}
          className={`shrink-0 whitespace-nowrap px-3 sm:px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'testdrives'
              ? 'border-amber-400 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Upcoming ({upcomingTestDrives.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`shrink-0 whitespace-nowrap px-3 sm:px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'history'
              ? 'border-amber-400 text-amber-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <History className="w-4 h-4" />
          <span>History ({historyRecords.length})</span>
        </button>
      </div>

      {/* TAB 1: EDIT PROFILE FORM */}
      {activeTab === 'info' && (
        <form onSubmit={handleSaveProfile} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 max-w-2xl shadow-xl">
          <h3 className="text-base font-bold text-amber-400 uppercase tracking-wider">
            Edit Contact Details
          </h3>

          {savedSuccess && (
            <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs rounded-xl flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Profile updated successfully!</span>
            </div>
          )}
          {profileError && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {profileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 font-medium mb-1">Full legal name</label>
              <input
                type="text"
                autoComplete="name"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-medium mb-1">Mobile Number (10 digits)</label>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                pattern="[6-9][0-9]{9}"
                maxLength={16}
                value={phone}
                onChange={(e) => setPhone(normalizeMobileNumber(e.target.value))}
                required
                className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="profile-email" className="block text-slate-400 font-medium mb-1">Contact Email Address</label>
              <input
                id="profile-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(e) => { setEmail(e.target.value); setProfileError(null); }}
                placeholder="name@example.com"
                required
                className="w-full bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400"
              />
              <p className="mt-1 text-[11px] text-slate-500">Used for booking and service updates. This does not change your sign-in email.</p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-400 font-medium mb-1">Street Address</label>
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value.slice(0, 180))}
                autoComplete="street-address"
                minLength={8}
                maxLength={180}
                rows={2}
                required
                className="w-full resize-y bg-slate-950 border border-slate-800 text-white p-3 rounded-xl focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="sm:col-span-2">
              <IndianPostalAddressFields
                idPrefix="profile"
                pincode={pincode}
                onPincodeChange={(value) => {
                  setPincode(value);
                  setCity('');
                  setState('');
                  setDistrict('');
                  setPostOffice('');
                  setVerifiedPincode(null);
                }}
                onVerifiedAddressChange={(verified: VerifiedIndianAddress | null) => {
                  setCity(verified?.city || '');
                  setState(verified?.state || '');
                  setDistrict(verified?.district || '');
                  setPostOffice(verified?.postOffice || '');
                }}
                onVerificationChange={setVerifiedPincode}
              />
            </div>
          </div>

          <button
            type="submit"
            className="py-3 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs shadow-md transition-all"
          >
            Save Account Changes
          </button>
        </form>
      )}

      {/* TAB 2: PURCHASE ORDERS HISTORY */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orderCancelError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" /> {orderCancelError}
            </div>
          )}
          {activeOrders.length > 0 ? (
            activeOrders.map((ord) => (
              <div
                key={ord.id}
                className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-slate-400 font-medium">Invoice No: </span>
                    <span className="font-mono font-bold text-amber-400">{ord.id}</span>
                    <span className="mx-2 text-slate-600">•</span>
                    <span className="text-slate-400">Date: {ord.date}</span>
                  </div>

                  <span className={`font-bold px-3 py-1 rounded-full border self-start sm:self-auto text-[10px] ${
                    ord.status === 'Cancelled'
                      ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      : ord.status === 'Delivered'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  }`}>
                    {ord.status}
                  </span>
                </div>

                <div className="space-y-2">
                  {ord.items.map((item) => (
                    <div key={item.car.id} className="flex items-center justify-between p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                      <div className="flex items-center gap-3">
                        <SmartCarImage car={item.car} alt={item.car.model} className="w-12 h-9 object-cover rounded-lg bg-slate-900" loading="lazy" decoding="async" />
                        <div>
                          <p className="font-bold text-white">{item.car.make} {item.car.model}</p>
                          <p className="text-[10px] text-slate-400">{item.car.category}</p>
                        </div>
                      </div>
                      <span className="font-bold text-amber-300">{formatCurrency(item.car.price)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                  <div>
                    <p className="text-slate-400">Tracking Number: <strong className="text-slate-200 font-mono">{ord.trackingNumber}</strong></p>
                    <p className="text-slate-400">Order Total: <strong className="text-amber-400">{formatCurrency(ord.taxBreakdown.grandTotal)}</strong></p>
                  </div>

                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
                    {ord.status === 'Confirmed' && (
                      <button
                        type="button"
                        data-testid={`cancel-order-${ord.id}`}
                        onClick={() => { setOrderCancelError(null); setConfirmCancelOrderId(ord.id); }}
                        className="w-full sm:w-auto min-w-[132px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/50 bg-rose-500/10 text-rose-200 font-bold text-xs hover:bg-rose-500/20 hover:border-rose-400 transition-all"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Cancel Order</span>
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        const { generateInvoicePDF } = await import('../utils/pdfGenerator');
                        generateInvoicePDF(ord);
                      }}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition-all shadow-md"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Download PDF Invoice</span>
                    </button>
                  </div>
                </div>
                <p className="border-t border-slate-800 pt-3 text-[10px] leading-4 text-slate-500">
                  This demo checkout does not process real payments or issue refunds.
                </p>
                {confirmCancelOrderId === ord.id && (
                  <div role="alertdialog" aria-labelledby={`cancel-order-title-${ord.id}`} aria-describedby={`cancel-order-description-${ord.id}`} className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4">
                    <h4 id={`cancel-order-title-${ord.id}`} className="text-sm font-bold text-white">Cancel this order?</h4>
                    <p id={`cancel-order-description-${ord.id}`} className="mt-1 text-xs leading-5 text-slate-400">
                      Order {ord.id} will be marked as cancelled. This demo checkout does not process real payments or issue refunds. Orders already being prepared, shipped or delivered cannot be cancelled here.
                    </p>
                    <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button type="button" onClick={() => setConfirmCancelOrderId(null)} disabled={cancellingOrderId === ord.id} className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50">Keep order</button>
                      <button
                        type="button"
                        disabled={cancellingOrderId === ord.id}
                        onClick={async () => {
                          setCancellingOrderId(ord.id);
                          setOrderCancelError(null);
                          try {
                            await onCancelOrder(ord.id);
                            setConfirmCancelOrderId(null);
                          } catch (error) {
                            setOrderCancelError(error instanceof Error ? error.message : 'We could not cancel this order. Please try again.');
                          } finally {
                            setCancellingOrderId(null);
                          }
                        }}
                        className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {cancellingOrderId === ord.id ? 'Cancelling…' : 'Confirm cancellation'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="text-center py-12 bg-slate-900 border border-slate-800 rounded-3xl p-6">
              <Package className="w-10 h-10 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-300">No active orders</p>
              <p className="text-xs text-slate-500 mt-1">Cancelled and delivered purchases are kept in History.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TEST DRIVE APPOINTMENTS */}
      {activeTab === 'testdrives' && (
        <div className="space-y-4">
          {cancelError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" /> {cancelError}
            </div>
          )}
          {upcomingTestDrives.length > 0 ? (
            [...upcomingTestDrives]
              .sort((a, b) => {
                const dateA = new Date(`${a.preferredDate}T12:00:00`).getTime();
                const dateB = new Date(`${b.preferredDate}T12:00:00`).getTime();
                return dateA - dateB;
              })
              .map((td) => {
                const isPastScheduled = td.status === 'Scheduled' && td.preferredDate < todayKey;
                const displayedStatus = isPastScheduled ? 'Past appointment' : td.status;
                const statusStyles = td.status === 'Cancelled'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  : td.status === 'Completed'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : isPastScheduled
                      ? 'border-slate-500/30 bg-slate-500/10 text-slate-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300';
                const appointmentDate = new Date(`${td.preferredDate}T12:00:00`);
                const formattedDate = Number.isNaN(appointmentDate.getTime())
                  ? td.preferredDate
                  : appointmentDate.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

                return (
                  <article key={td.id} className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-xl">
                    <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                      <img
                        src={td.carImage}
                        alt={td.carName}
                        loading="lazy"
                        className="h-44 w-full rounded-2xl border border-slate-800 bg-slate-950 object-cover sm:h-24 sm:w-36 sm:shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-white">{td.carName}</h4>
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusStyles}`}>
                            <Clock className="h-3 w-3" />
                            {displayedStatus}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300">
                          <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-amber-400" />{formattedDate}</span>
                          <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-amber-400" />{td.preferredTime}</span>
                        </div>
                        {td.address?.trim() && (
                          <p className="text-xs text-slate-400"><span className="font-semibold text-slate-300">Preferred location:</span> {td.address}</p>
                        )}
                        {isPastScheduled && (
                          <p className="text-xs text-slate-400">The appointment date has passed. Its booking record is retained; the showroom can update the final status.</p>
                        )}
                      </div>
                      {td.status === 'Scheduled' && !isPastScheduled && (
                        <div className="w-full shrink-0 sm:w-auto">
                          <button
                            type="button"
                            onClick={() => { setCancelError(null); setConfirmCancelId(td.id); }}
                            className="w-full rounded-xl border border-rose-500/40 px-4 py-2.5 text-xs font-semibold text-rose-300 transition hover:border-rose-400 hover:bg-rose-500/10 sm:w-auto"
                          >
                            Cancel booking
                          </button>
                        </div>
                      )}
                    </div>
                    {confirmCancelId === td.id && (
                      <div role="alertdialog" aria-labelledby={`cancel-title-${td.id}`} aria-describedby={`cancel-description-${td.id}`} className="border-t border-rose-500/20 bg-rose-500/5 px-4 py-4 sm:px-5">
                        <h5 id={`cancel-title-${td.id}`} className="text-sm font-bold text-white">Cancel this test drive?</h5>
                        <p id={`cancel-description-${td.id}`} className="mt-1 text-xs leading-5 text-slate-400">Your {td.carName} appointment will be marked as cancelled. You can book another time later.</p>
                        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                          <button type="button" onClick={() => setConfirmCancelId(null)} disabled={cancellingId === td.id} className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50">Keep appointment</button>
                          <button
                            type="button"
                            disabled={cancellingId === td.id}
                            onClick={async () => {
                              setCancellingId(td.id);
                              setCancelError(null);
                              try {
                                await onCancelTestDrive(td.id);
                                setConfirmCancelId(null);
                              } catch (error) {
                                setCancelError(error instanceof Error ? error.message : 'We could not cancel this booking. Please try again.');
                              } finally {
                                setCancellingId(null);
                              }
                            }}
                            className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {cancellingId === td.id ? 'Cancelling…' : 'Confirm cancellation'}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
          ) : (
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 py-12 text-center">
              <Calendar className="mx-auto mb-3 h-10 w-10 text-slate-600" />
              <p className="text-sm font-semibold text-slate-200">No upcoming test drives</p>
              <p className="mt-1 text-xs text-slate-500">Your scheduled appointments for today or later will appear here.</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <section className="space-y-4" aria-label="Recent account history">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">Recent activity</h3>
              <p className="text-xs text-slate-400">The six most recent cancelled or delivered purchases and past test-drive appointments.</p>
            </div>
            <span className="text-[11px] text-slate-500">Showing {historyRecords.length} of {orderHistory.length + testDriveHistory.length} records</span>
          </div>

          {historyRecords.length > 0 ? historyRecords.map((record) => {
            if (record.kind === 'order') {
              const order = record.order;
              return (
                <article key={`order-${order.id}`} data-testid="history-order" className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <span className="text-xs text-slate-400">Purchase · </span>
                      <span className="font-mono text-xs font-bold text-amber-400">{order.id}</span>
                      <p className="mt-1 text-[11px] text-slate-500">{order.date}</p>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-[10px] font-bold ${order.status === 'Cancelled' ? 'border-rose-500/30 bg-rose-500/10 text-rose-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>
                      {order.status}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {order.items.map((item) => (
                      <div key={item.car.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                        <div className="flex items-center gap-3">
                          <SmartCarImage car={item.car} alt={item.car.model} className="h-9 w-12 rounded-lg bg-slate-900 object-cover" loading="lazy" decoding="async" />
                          <div>
                            <p className="text-xs font-bold text-white">{item.car.make} {item.car.model}</p>
                            <p className="text-[10px] text-slate-400">{item.car.category}</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-amber-300">{formatCurrency(item.car.price)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-col gap-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-slate-400">
                      <p>Tracking: <strong className="font-mono text-slate-200">{order.trackingNumber}</strong></p>
                      <p>Total: <strong className="text-amber-400">{formatCurrency(order.taxBreakdown.grandTotal)}</strong></p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const { generateInvoicePDF } = await import('../utils/pdfGenerator');
                        generateInvoicePDF(order);
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <FileText className="h-4 w-4" /> Download PDF invoice
                    </button>
                  </div>
                </article>
              );
            }

            const appointment = record.appointment;
            const pastScheduled = appointment.status === 'Scheduled' && appointment.preferredDate < todayKey;
            const appointmentDate = new Date(`${appointment.preferredDate}T12:00:00`);
            const formattedDate = Number.isNaN(appointmentDate.getTime())
              ? appointment.preferredDate
              : appointmentDate.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
            const label = pastScheduled ? 'Past appointment' : appointment.status;
            return (
              <article key={`test-drive-${appointment.id}`} data-testid="history-test-drive" className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900 p-4 shadow-xl sm:flex-row sm:items-center sm:p-5">
                <img src={appointment.carImage} alt={appointment.carName} loading="lazy" decoding="async" className="h-28 w-full rounded-2xl border border-slate-800 bg-slate-950 object-cover sm:h-20 sm:w-32" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold text-white">{appointment.carName}</h4>
                    <span className="rounded-full border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-300">{label}</span>
                  </div>
                  <p className="text-xs text-slate-300">{formattedDate} · {appointment.preferredTime}</p>
                  {appointment.address && <p className="text-xs text-slate-400">{appointment.address}</p>}
                  {pastScheduled && <p className="text-xs text-slate-400">The appointment date has passed. Its record is retained; the showroom can update the final status.</p>}
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Test drive</span>
              </article>
            );
          }) : (
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center">
              <History className="mx-auto mb-3 h-10 w-10 text-slate-600" />
              <p className="text-sm font-semibold text-slate-200">No history yet</p>
              <p className="mt-1 text-xs text-slate-500">Cancelled or delivered purchases and past test-drive appointments will appear here.</p>
            </div>
          )}
        </section>
      )}

    </div>
  );
};
