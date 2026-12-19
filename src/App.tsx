/**
 * @file App.tsx
 * @description Main application controller for Auto Spot Hub - Modern Luxury Car Sales web app.
 * Manages global application state (Cart, Orders, Test Drives, Reviews, User Profile),
 * localStorage synchronization, active tabs, search queries, modals, and PDF invoice triggers.
 */

import React, { lazy, Suspense, useState, useEffect } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { CarGrid } from './components/CarGrid';
import { BrandsSection } from './components/BrandsSection';
import { ReviewsSection } from './components/ReviewsSection';
import { Footer } from './components/Footer';
import { PageNavigation } from './components/PageNavigation';

// Load secondary pages and overlays only when the visitor opens them.
const CheckoutView = lazy(() => import('./components/CheckoutView').then((module) => ({ default: module.CheckoutView })));
const ProfileView = lazy(() => import('./components/ProfileView').then((module) => ({ default: module.ProfileView })));
const ContactView = lazy(() => import('./components/ContactView').then((module) => ({ default: module.ContactView })));
const AboutView = lazy(() => import('./components/AboutView').then((module) => ({ default: module.AboutView })));
const AdminPortalView = lazy(() => import('./components/AdminPortalView').then((module) => ({ default: module.AdminPortalView })));
const CarDetailModal = lazy(() => import('./components/CarDetailModal').then((module) => ({ default: module.CarDetailModal })));
const CartDrawer = lazy(() => import('./components/CartDrawer').then((module) => ({ default: module.CartDrawer })));
const TestDriveModal = lazy(() => import('./components/TestDriveModal').then((module) => ({ default: module.TestDriveModal })));
const OrderConfirmationModal = lazy(() => import('./components/OrderConfirmationModal').then((module) => ({ default: module.OrderConfirmationModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then((module) => ({ default: module.AuthModal })));

import { LUXURY_CARS } from './data/cars';
import {
  Car,
  CartItem,
  Order,
  TestDriveAppointment,
  Review,
  UserProfile,
  AddressDetails,
  DocumentVerification,
  ActiveTab,
} from './types';
import { calculateTaxBreakdown, formatCurrency } from './utils/taxCalculator';
import { loadCartForUser, persistCartForUser } from './utils/cartStorage';
import { sendAdminEmailNotification, sendCustomerEmailNotification } from './utils/emailNotifications';
import {
  auth,
  updateUserProfileDoc,
  fetchUserOrders,
  saveOrderToFirestore,
  fetchUserTestDrives,
  saveTestDriveToFirestore,
  updateTestDriveStatusInFirestore,
  cancelOrderForCustomer,
  logoutUser,
  syncUserProfileDoc,
  isCurrentUserAdmin,
} from './lib/firebase';

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [tabHistory, setTabHistory] = useState<ActiveTab[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string | null>(null);

  // Open the booking flow without leaving another dialog mounted underneath it.
  // Customers must be signed in before a booking form can be opened.
  const openTestDrive = (car?: Car) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      showToast('Please sign in before booking a test drive.');
      return;
    }

    setSelectedCarForTestDrive(car ?? null);
    setSelectedCarForModal(null);
    setCartDrawerOpen(false);
    setTestDriveModalOpen(true);
  };

  // Keep a lightweight in-app history so Back returns to the page the user actually came from.
  const navigateToTab = (nextTab: ActiveTab) => {
    if (nextTab === activeTab) return;

    if (nextTab === 'home') {
      setTabHistory([]);
    } else {
      setTabHistory((history) => [...history, activeTab]);
    }

    setActiveTab(nextTab);
  };

  const goBack = () => {
    setTabHistory((history) => {
      const previousTab = history[history.length - 1];
      if (!previousTab) {
        setActiveTab('home');
        return [];
      }

      setActiveTab(previousTab);
      return history.slice(0, -1);
    });
  };


  // Every top-level page opens at its beginning. The fixed header remains visible.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeTab]);


  // Firebase Auth State
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Cars Catalog State (initialized from LUXURY_CARS dataset)
  const [cars, setCars] = useState<Car[]>(() => {
    const saved = localStorage.getItem('autoSpotHub_cars');
    if (!saved) return LUXURY_CARS;
    try {
      const parsed = JSON.parse(saved) as Car[];
      const parsedMap = new Map(parsed.map((c) => [c.id, c]));

      // Migrate previously saved catalogue records to the current source-of-truth image.
      // Older builds used remote image URLs, so blindly restoring localStorage would keep
      // those broken URLs alive even after the catalogue was fixed.
      const merged = LUXURY_CARS.map((baseCar) => {
        const savedCar = parsedMap.get(baseCar.id);
        return savedCar ? { ...baseCar, ...savedCar, image: baseCar.image } : baseCar;
      });

      // The catalogue file is the source of truth. Do not resurrect removed or
      // obsolete vehicles from an older browser cache.
      return merged;
    } catch {
      return LUXURY_CARS;
    }
  });

  // Shopping carts are account-scoped. Visitors must sign in before adding vehicles.
  // Never restore a shared/guest cart because it can leak one customer's selections to another.
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Completed Orders State
  // Customer-owned records are intentionally not initialized from localStorage.
  // Firestore is the source of truth and prevents data from one account leaking into another.
  const [orders, setOrders] = useState<Order[]>([]);

  // Scheduled Test Drives State
  const [testDrives, setTestDrives] = useState<TestDriveAppointment[]>([]);

  // User Profile State
  const [userProfile, setUserProfile] = useState<UserProfile>({
    uid: '',
    name: 'Luxury Collector',
    email: '',
    phone: '',
    address: '',
    city: '',
    pincode: '',
    avatarUrl: '',
    carsViewedCount: 0,
  });

  // Listen to Firebase Auth state change
  // Subscribe once to Firebase Auth so every route reacts to sign-in/sign-out consistently.
  useEffect(() => {
    let authChangeVersion = 0;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      const requestVersion = ++authChangeVersion;

      // Immediately isolate the visible state for the newly active account. A signed-out
      // visitor never sees a previous account's cart, orders, or appointments.
      setCartItems(fbUser ? loadCartForUser(fbUser.uid) : []);
      setCurrentUser(fbUser);
      setCartDrawerOpen(false);
      setOrders([]);
      setTestDrives([]);
      setIsAdmin(false);

      if (!fbUser) {
        setUserProfile({
          uid: '', name: 'Luxury Collector', email: '', phone: '', address: '',
          city: '', pincode: '', avatarUrl: '', carsViewedCount: 0,
        });
        return;
      }

      try {
        const admin = await isCurrentUserAdmin(fbUser);
        if (requestVersion !== authChangeVersion) return;
        setIsAdmin(admin);

        const profile = await syncUserProfileDoc(fbUser);
        if (requestVersion !== authChangeVersion) return;
        if (profile) setUserProfile(profile);

        const userOrders = await fetchUserOrders(fbUser.uid);
        if (requestVersion !== authChangeVersion) return;
        setOrders(userOrders);

        const userTDs = await fetchUserTestDrives(fbUser.uid);
        if (requestVersion !== authChangeVersion) return;
        setTestDrives(userTDs);
      } catch (error) {
        if (requestVersion === authChangeVersion) {
          console.error('Unable to load customer account data:', error);
        }
      }
    });

    return () => {
      authChangeVersion += 1;
      unsubscribe();
    };
  }, []);

  // Global Dealership Reviews State
  const [reviewsList, setReviewsList] = useState<Review[]>(() => {
    const saved = localStorage.getItem('autoSpotHub_reviews');
    if (saved) {
      try {
        return JSON.parse(saved) as Review[];
      } catch {
        localStorage.removeItem('autoSpotHub_reviews');
      }
    }

    // Extract all reviews across all cars as initial global list
    const initialReviews: Review[] = [];
    LUXURY_CARS.forEach((c) => {
      if (c.reviews) initialReviews.push(...c.reviews);
    });
    return initialReviews;
  });

  // Modals & Drawers Visibility State
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [testDriveModalOpen, setTestDriveModalOpen] = useState(false);
  const [selectedCarForModal, setSelectedCarForModal] = useState<Car | null>(null);
  const [selectedCarForTestDrive, setSelectedCarForTestDrive] = useState<Car | null>(null);
  const [completedOrderModal, setCompletedOrderModal] = useState<Order | null>(null);

  // Close the topmost overlay with Escape, matching the visible X controls.
  React.useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (authModalOpen) setAuthModalOpen(false);
      else if (testDriveModalOpen) setTestDriveModalOpen(false);
      else if (cartDrawerOpen) setCartDrawerOpen(false);
      else if (selectedCarForModal) setSelectedCarForModal(null);
      else if (completedOrderModal) setCompletedOrderModal(null);
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [authModalOpen, testDriveModalOpen, cartDrawerOpen, selectedCarForModal, completedOrderModal]);

  // Toast Notification Message State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // --- LOCALSTORAGE SYNCHRONIZATION EFFECTS ---
  useEffect(() => {
    persistCartForUser(currentUser?.uid ?? null, cartItems);
  }, [cartItems, currentUser?.uid]);

  useEffect(() => {
    localStorage.setItem('autoSpotHub_reviews', JSON.stringify(reviewsList));
  }, [reviewsList]);

  useEffect(() => {
    localStorage.setItem('autoSpotHub_cars', JSON.stringify(cars));
  }, [cars]);

  // Toast trigger helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Add vehicle to Shopping Cart
  // Keep cart operations in one place so cards, details and future features share the same rules.
  const handleAddToCart = (car: Car) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      showToast('Please sign in before adding a vehicle to your cart.');
      return;
    }

    const exists = cartItems.some((item) => item.car.id === car.id);
    if (exists) {
      showToast(`${car.make} ${car.model} is already in your cart.`);
      return;
    }

    const newItem: CartItem = {
      car,
      addedAt: new Date().toISOString(),
    };

    setCartItems((prev) => [...prev, newItem]);
    showToast(`Added ${car.make} ${car.model} to cart!`);
  };

  // Remove vehicle from Shopping Cart
  const handleRemoveFromCart = (carId: number) => {
    setCartItems((prev) => prev.filter((item) => item.car.id !== carId));
    showToast('Vehicle removed from cart.');
  };

  // Add review to a specific car model
  const handleAddCarReview = (carId: number, newReviewData: Omit<Review, 'id' | 'date'>) => {
    const newRev: Review = {
      ...newReviewData,
      id: `rev-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      carId,
    };

    // Update car in cars array
    setCars((prevCars) =>
      prevCars.map((c) => {
        if (c.id === carId) {
          return {
            ...c,
            reviews: [newRev, ...c.reviews],
          };
        }
        return c;
      })
    );

    // Update global reviews list
    setReviewsList((prev) => [newRev, ...prev]);

    // Also update current modal car
    if (selectedCarForModal && selectedCarForModal.id === carId) {
      setSelectedCarForModal((prev) =>
        prev
          ? {
              ...prev,
              reviews: [newRev, ...prev.reviews],
            }
          : null
      );
    }

    showToast('Thank you! Your review has been published.');
  };

  // Add global dealership review
  const handleAddGlobalReview = (newReviewData: Omit<Review, 'id' | 'date'>) => {
    const newRev: Review = {
      ...newReviewData,
      id: `rev-global-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
    };

    setReviewsList((prev) => [newRev, ...prev]);
    showToast('Your dealership review has been published!');
  };

  // Schedule Test Drive Appointment
  const handleBookTestDrive = async (
    appointmentData: Omit<TestDriveAppointment, 'id' | 'status' | 'bookedAt'>
  ): Promise<boolean> => {
    if (!currentUser) {
      setAuthModalOpen(true);
      showToast('Please sign in before booking a test drive.');
      return false;
    }

    const newAppt: TestDriveAppointment = {
      ...appointmentData,
      id: `TD-${crypto.randomUUID()}`,
      userId: currentUser.uid,
      status: 'Scheduled',
      bookedAt: new Date().toISOString(),
    };

    try {
      await saveTestDriveToFirestore(newAppt);
      setTestDrives((prev) => [newAppt, ...prev]);

      // Send emails only after Firestore confirms the booking. Email delivery
      // failure must never undo the customer's successfully saved appointment.
      let customerEmailSent = false;
      let showroomEmailSent = false;
      try {
        await sendAdminEmailNotification({
          senderName: 'Auto Spot Hub',
          replyTo: appointmentData.email,
          subject: `New test-drive booking: ${appointmentData.carName}`,
          message: [
            'A new test-drive request has been saved on Auto Spot Hub.',
            '',
            `Booking ID: ${newAppt.id}`,
            `Customer: ${appointmentData.fullName}`,
            `Email: ${appointmentData.email}`,
            `Phone: ${appointmentData.phone}`,
            `Vehicle: ${appointmentData.carName}`,
            `Preferred date: ${appointmentData.preferredDate}`,
            `Preferred time: ${appointmentData.preferredTime}`,
            `Preferred location: ${appointmentData.address}`,
            `Account UID: ${currentUser.uid}`,
          ].join('\n'),
        });
        showroomEmailSent = true;
      } catch (notificationError) {
        console.error('Test-drive booking was saved, but the showroom email alert failed:', notificationError);
      }

      try {
        await sendCustomerEmailNotification({
          recipientName: appointmentData.fullName,
          recipientEmail: appointmentData.email,
          subject: `Test-drive request received: ${appointmentData.carName}`,
          message: [
            'We have received your test-drive request. Your request is saved with the status: Scheduled.',
            'Our showroom team will contact you to confirm the appointment details and availability.',
            '',
            `Booking reference: ${newAppt.id}`,
            `Vehicle: ${appointmentData.carName}`,
            `Preferred date: ${appointmentData.preferredDate}`,
            `Preferred time: ${appointmentData.preferredTime}`,
            `Preferred location: ${appointmentData.address}`,
          ].join('\n'),
        });
        customerEmailSent = true;
      } catch (notificationError) {
        console.error('Test-drive booking was saved, but the customer confirmation email failed:', notificationError);
      }

      showToast(customerEmailSent && showroomEmailSent
        ? 'Test-drive request saved. Customer confirmation and showroom alert were accepted by EmailJS.'
        : customerEmailSent
          ? 'Test-drive request saved and customer email accepted, but the showroom alert failed. Check EmailJS Email History.'
          : showroomEmailSent
            ? 'Test-drive request saved and showroom alert accepted, but customer email failed. Check EmailJS Email History.'
            : 'Test-drive request saved, but email notifications failed. Check EmailJS settings and Email History.');
      return true;
    } catch {
      showToast('Unable to save the test-drive booking. Please try again.');
      return false;
    }
  };

  // Allow customers to cancel only their own currently scheduled appointment.
  const handleCancelTestDrive = async (testDriveId: string): Promise<void> => {
    if (!currentUser) {
      throw new Error('Please sign in again to manage your test-drive booking.');
    }

    const appointment = testDrives.find((item) => item.id === testDriveId);
    if (!appointment || appointment.userId !== currentUser.uid) {
      throw new Error('This booking could not be found in your account.');
    }
    if (appointment.status !== 'Scheduled') {
      throw new Error('Only scheduled test drives can be cancelled.');
    }

    try {
      await updateTestDriveStatusInFirestore(testDriveId, 'Cancelled');
      setTestDrives((previous) => previous.map((item) =>
        item.id === testDriveId ? { ...item, status: 'Cancelled' } : item
      ));
      let customerEmailSent = false;
      let showroomEmailSent = false;
      try {
        await sendCustomerEmailNotification({
          recipientName: appointment.fullName,
          recipientEmail: appointment.email,
          subject: `Test-drive booking cancelled: ${appointment.carName}`,
          message: [
            'Your test-drive booking has been cancelled as requested.',
            '',
            `Booking reference: ${appointment.id}`,
            `Vehicle: ${appointment.carName}`,
            `Appointment date: ${appointment.preferredDate}`,
            `Appointment time: ${appointment.preferredTime}`,
          ].join('\n'),
        });
        customerEmailSent = true;
      } catch (notificationError) {
        console.error('Test-drive cancellation was saved, but the customer email failed:', notificationError);
      }
      try {
        await sendAdminEmailNotification({
          senderName: 'Auto Spot Hub',
          replyTo: appointment.email,
          subject: `Customer cancelled test drive: ${appointment.carName}`,
          message: [
            'A customer cancelled a test-drive booking on Auto Spot Hub.',
            '',
            `Booking reference: ${appointment.id}`,
            `Customer: ${appointment.fullName}`,
            `Customer email: ${appointment.email}`,
            `Phone: ${appointment.phone}`,
            `Vehicle: ${appointment.carName}`,
            `Appointment date: ${appointment.preferredDate}`,
            `Appointment time: ${appointment.preferredTime}`,
          ].join('\n'),
        });
        showroomEmailSent = true;
      } catch (notificationError) {
        console.error('Test-drive cancellation was saved, but the showroom alert failed:', notificationError);
      }
      showToast(customerEmailSent && showroomEmailSent
        ? 'Test-drive cancelled. Customer confirmation and showroom alert were accepted by EmailJS.'
        : customerEmailSent
          ? 'Test-drive cancelled and customer email accepted, but the showroom alert failed.'
          : showroomEmailSent
            ? 'Test-drive cancelled and showroom alert accepted, but customer email failed.'
            : 'Test-drive cancelled, but both email notifications failed. Check EmailJS Email History.');
    } catch (error) {
      console.error('Unable to cancel test-drive booking:', error);
      const code = error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
      if (code === 'permission-denied') {
        throw new Error('Your booking is saved, but the current account permissions do not yet allow customer cancellations. The updated booking rules must be published first.');
      }
      if (code === 'not-found') {
        throw new Error('We could not find this booking record. Refresh your bookings and try again.');
      }
      throw new Error('We could not cancel this booking. Please refresh your bookings and try again.');
    }
  };

  // Customers may cancel their own orders only while the order is Confirmed.
  // Firestore rules enforce the same restriction independently of this UI check.
  const handleCancelOrder = async (orderId: string): Promise<void> => {
    if (!currentUser) {
      throw new Error('Please sign in again to manage this order.');
    }

    const order = orders.find((item) => item.id === orderId);
    if (!order || order.userId !== currentUser.uid) {
      throw new Error('This order could not be found in your account.');
    }
    if (order.status !== 'Confirmed') {
      throw new Error('Only confirmed orders can be cancelled. Please contact our team for assistance with an order already being prepared or shipped.');
    }

    try {
      await cancelOrderForCustomer(orderId);
      setOrders((previous) => previous.map((item) =>
        item.id === orderId ? { ...item, status: 'Cancelled' } : item
      ));
      let customerEmailSent = false;
      let showroomEmailSent = false;
      try {
        await sendCustomerEmailNotification({
          recipientName: order.address.fullName,
          recipientEmail: order.address.email,
          subject: `Order cancelled: ${order.id}`,
          message: [
            'Your order has been cancelled successfully.',
            '',
            `Order reference: ${order.id}`,
            `Tracking reference: ${order.trackingNumber}`,
            `Order date: ${order.date}`,
          ].join('\n'),
        });
        customerEmailSent = true;
      } catch (notificationError) {
        console.error('Order cancellation was saved, but the customer email failed:', notificationError);
      }
      try {
        await sendAdminEmailNotification({
          senderName: 'Auto Spot Hub',
          replyTo: order.address.email,
          subject: `Customer cancelled order: ${order.id}`,
          message: [
            'A customer cancelled an order on Auto Spot Hub.',
            '',
            `Order reference: ${order.id}`,
            `Tracking reference: ${order.trackingNumber}`,
            `Customer: ${order.address.fullName}`,
            `Customer email: ${order.address.email}`,
            `Order date: ${order.date}`,
            `Order total: ${formatCurrency(order.taxBreakdown.grandTotal)}`,
          ].join('\n'),
        });
        showroomEmailSent = true;
      } catch (notificationError) {
        console.error('Order cancellation was saved, but the showroom alert failed:', notificationError);
      }
      showToast(customerEmailSent && showroomEmailSent
        ? 'Order cancelled. Customer confirmation and showroom alert were accepted by EmailJS.'
        : customerEmailSent
          ? 'Order cancelled and customer email accepted, but the showroom alert failed.'
          : showroomEmailSent
            ? 'Order cancelled and showroom alert accepted, but customer email failed.'
            : 'Order cancelled, but both email notifications failed. Check EmailJS Email History.');
    } catch (error) {
      console.error('Unable to cancel customer order:', error);
      const code = error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
      if (code === 'permission-denied') {
        throw new Error('The current account permissions do not yet allow customer order cancellations. The updated order rules must be published first.');
      }
      if (code === 'not-found') {
        throw new Error('We could not find this order record. Refresh your orders and try again.');
      }
      throw new Error('We could not cancel this order. Please refresh your orders and try again.');
    }
  };

  // Handle Checkout Order Submission
  const handleCompleteOrder = async (
    address: AddressDetails,
    paymentMethod: 'Credit/Debit Card' | 'Net Banking' | 'UPI',
    documentVerification: DocumentVerification,
  ) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      showToast('Please sign in before placing an order.');
      return;
    }

    if (cartItems.length === 0) {
      showToast('Your cart is empty.');
      return;
    }

    const taxBreakdown = calculateTaxBreakdown(cartItems);

    // Calculate delivery date (14 days from today)
    const deliveryDateObj = new Date();
    deliveryDateObj.setDate(deliveryDateObj.getDate() + 14);
    const estimatedDeliveryDate = deliveryDateObj.toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const newOrder: Order = {
      id: `ASH-${crypto.randomUUID()}`,
      userId: currentUser.uid,
      trackingNumber: `ASH-TRK-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      date: new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' }),
      status: 'Confirmed',
      items: [...cartItems],
      address,
      taxBreakdown,
      paymentMethod,
      documentVerification,
      estimatedDeliveryDate,
    };

    try {
      // Persist first. The UI only reports success after Firestore accepts the order.
      await saveOrderToFirestore(newOrder);
      setOrders((prev) => [newOrder, ...prev]);
      setCartItems([]);
      setCompletedOrderModal(newOrder);

      // Send customer confirmation and an internal showroom alert only after
      // Firestore accepts the order. Email failure never rolls back the order.
      const orderMessage = [
        'Thank you for choosing Auto Spot Hub. We have received your order.',
        '',
        `Order reference: ${newOrder.id}`,
        `Tracking reference: ${newOrder.trackingNumber}`,
        `Order date: ${newOrder.date}`,
        `Order status: ${newOrder.status}`,
        '',
        'Vehicles:',
        ...newOrder.items.map((item) => `- ${item.car.make} ${item.car.model} — ${formatCurrency(item.car.price)}${item.selectedColor ? ` (Colour: ${item.selectedColor})` : ''}`),
        '',
        `Order total (including displayed taxes and charges): ${formatCurrency(newOrder.taxBreakdown.grandTotal)}`,
        `Payment method selected: ${newOrder.paymentMethod}`,
        `Estimated delivery date: ${newOrder.estimatedDeliveryDate}`,
        '',
        'Delivery address:',
        address.fullName,
        address.address,
        `${address.city}, ${address.state} - ${address.pincode}`,
      ].join('\n');
      let customerEmailSent = false;
      let showroomEmailSent = false;
      try {
        await sendCustomerEmailNotification({
          recipientName: address.fullName,
          recipientEmail: address.email,
          subject: `Order confirmation: ${newOrder.id}`,
          message: orderMessage,
        });
        customerEmailSent = true;
      } catch (notificationError) {
        console.error('Order was saved, but its customer confirmation email failed:', notificationError);
      }
      try {
        await sendAdminEmailNotification({
          senderName: 'Auto Spot Hub',
          replyTo: address.email,
          subject: `New car order received: ${newOrder.id}`,
          message: [
            'A new car order has been placed on Auto Spot Hub.',
            '',
            `Order reference: ${newOrder.id}`,
            `Tracking reference: ${newOrder.trackingNumber}`,
            `Customer: ${address.fullName}`,
            `Customer email: ${address.email}`,
            `Customer phone: ${address.phone}`,
            '',
            ...newOrder.items.map((item) => `Vehicle: ${item.car.make} ${item.car.model} — ${formatCurrency(item.car.price)}${item.selectedColor ? ` (Colour: ${item.selectedColor})` : ''}`),
            '',
            `Order total: ${formatCurrency(newOrder.taxBreakdown.grandTotal)}`,
            `Payment method selected: ${newOrder.paymentMethod}`,
            `Estimated delivery date: ${newOrder.estimatedDeliveryDate}`,
            '',
            'Delivery address:',
            address.address,
            `${address.city}, ${address.state} - ${address.pincode}`,
          ].join('\n'),
        });
        showroomEmailSent = true;
      } catch (notificationError) {
        console.error('Order was saved, but the showroom order alert failed:', notificationError);
      }
      showToast(customerEmailSent && showroomEmailSent
        ? `Order placed. Customer confirmation and showroom alert were accepted by EmailJS.`
        : customerEmailSent
          ? `Order placed and customer email accepted, but the showroom alert failed.`
          : showroomEmailSent
            ? `Order placed and showroom alert accepted, but the customer email failed.`
            : 'Order placed, but both email notifications failed. Check EmailJS settings and Email History.');
    } catch {
      showToast('Unable to place your order. Please try again.');
    }
  };

  // Brand Filter Selection
  const handleSelectBrand = (brandName: string) => {
    setSearchQuery('');
    setSelectedBrandFilter(brandName);
    navigateToTab('cars');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await logoutUser();
    setCurrentUser(null);
    setIsAdmin(false);
    setOrders([]);
    setTestDrives([]);
    setCartItems([]);
    setCartDrawerOpen(false);
    setUserProfile({
      uid: '',
      name: 'Luxury Collector',
      email: '',
      phone: '',
      address: '',
      city: '',
      pincode: '',
      avatarUrl: '',
      carsViewedCount: 0,
    });
    showToast('You have been signed out.');
  };

  const featuredCarsList = cars.filter((c) => c.featured);

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-slate-950 font-sans text-slate-100 flex flex-col justify-between selection:bg-amber-500 selection:text-slate-950">

      {/* TOAST NOTIFICATION BANNER */}
      {toastMessage && (
        <div className="fixed top-24 right-4 z-50 bg-slate-900 border border-amber-500 text-amber-300 font-bold px-4 py-3 rounded-2xl shadow-2xl text-xs flex items-center gap-2 animate-bounce">
          <span>✨</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* HEADER */}
      <Header
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        cartCount={currentUser ? cartItems.length : 0}
        isAdmin={isAdmin}
        onOpenCart={() => {
          if (!currentUser) {
            setAuthModalOpen(true);
            showToast('Please sign in to view and use your cart.');
            return;
          }
          setCartDrawerOpen(true);
        }}
        onOpenTestDrive={() => openTestDrive()}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        currentUser={currentUser}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* MAIN CONTENT AREA DEPENDING ON ACTIVE TAB */}
      <main className="flex-1 pt-16 sm:pt-20">
        <Suspense
          fallback={
            <div className="mx-auto flex min-h-[35vh] max-w-7xl items-center justify-center px-4 text-sm font-medium text-slate-400" role="status" aria-live="polite">
              Loading Auto Spot Hub...
            </div>
          }
        >
        {activeTab !== 'home' && (
          <PageNavigation
            title={
              activeTab === 'cars' ? 'Showroom Catalog' :
              activeTab === 'brands' ? 'Luxury Brands' :
              activeTab === 'reviews' ? 'Client Reviews' :
              activeTab === 'about' ? 'About Auto Spot Hub' :
              activeTab === 'contact' ? 'Contact Concierge' :
              activeTab === 'profile' ? 'My Profile' :
              activeTab === 'admin' ? 'Owner Portal' :
              'Vehicle Checkout'
            }
            canGoBack={tabHistory.length > 0}
            onBack={goBack}
          />
        )}


        {/* TAB 1: HOME PAGE */}
        {activeTab === 'home' && (
          <div className="space-y-12">
            {/* HERO CAROUSEL */}
            <HeroBanner
              featuredCars={featuredCarsList.length > 0 ? featuredCarsList : cars.slice(0, 5)}
              onSelectCar={(car) => setSelectedCarForModal(car)}
              onBookTestDrive={() => openTestDrive()}
              onExploreClick={() => navigateToTab('cars')}
            />

            {/* FEATURED BRANDS */}
            <BrandsSection onSelectBrand={handleSelectBrand} />

            {/* MAIN CATALOG GRID */}
            <CarGrid
              cars={cars}
              cartItemsCarIds={cartItems.map((item) => item.car.id)}
              onSelectCar={(car) => setSelectedCarForModal(car)}
              onAddToCart={handleAddToCart}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              selectedBrandFilter={selectedBrandFilter}
              onClearBrandFilter={() => setSelectedBrandFilter(null)}
            />

            {/* CUSTOMER REVIEWS PREVIEW */}
            <ReviewsSection
              reviews={reviewsList}
              onAddGlobalReview={handleAddGlobalReview}
            />
          </div>
        )}

        {/* TAB 2: SHOWROOM CATALOG */}
        {activeTab === 'cars' && (
          <CarGrid
            cars={cars}
            cartItemsCarIds={cartItems.map((item) => item.car.id)}
            onSelectCar={(car) => setSelectedCarForModal(car)}
            onAddToCart={handleAddToCart}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedBrandFilter={selectedBrandFilter}
            onClearBrandFilter={() => setSelectedBrandFilter(null)}
          />
        )}

        {/* TAB 3: BRANDS SHOWCASE */}
        {activeTab === 'brands' && (
          <BrandsSection onSelectBrand={handleSelectBrand} />
        )}

        {/* TAB 4: CLIENT REVIEWS */}
        {activeTab === 'reviews' && (
          <ReviewsSection
            reviews={reviewsList}
            onAddGlobalReview={handleAddGlobalReview}
          />
        )}

        {/* TAB 5: ABOUT US */}
        {activeTab === 'about' && <AboutView />}

        {/* TAB 6: CONTACT US */}
        {activeTab === 'contact' && <ContactView />}

        {/* TAB 7: USER PROFILE */}
        {activeTab === 'profile' && (
          <ProfileView
            user={userProfile}
            onUpdateUser={async (updated) => {
              if (!currentUser) {
                setUserProfile(updated);
                return;
              }

              try {
                await updateUserProfileDoc(currentUser.uid, updated);
                setUserProfile(updated);
                showToast('Your account details have been updated.');
              } catch (error) {
                console.error('Unable to save profile details:', error);
                showToast('Unable to save profile details. Please try again.');
                throw error;
              }
            }}
            orders={orders}
            testDrives={testDrives}
            currentUser={currentUser}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onLogout={handleLogout}
            onCancelTestDrive={handleCancelTestDrive}
            onCancelOrder={handleCancelOrder}
          />
        )}

        {/* TAB 8: OWNER PORTAL & USER TRACKER */}
        {activeTab === 'admin' && isAdmin && <AdminPortalView />}
        {activeTab === 'admin' && !isAdmin && (
          <div className="max-w-2xl mx-auto px-4 py-16 text-center text-white">
            <h2 className="text-2xl font-bold">Admin access required</h2>
            <p className="mt-2 text-slate-400">Your account does not have the required administrator role.</p>
          </div>
        )}

        {/* TAB 8: CHECKOUT */}
        {activeTab === 'checkout' && (
          <CheckoutView
            cartItems={cartItems}
            onBackToShowroom={goBack}
            onCompleteOrder={handleCompleteOrder}
            savedAddress={{
              fullName: userProfile.name,
              phone: userProfile.phone,
              email: userProfile.email,
              address: userProfile.address,
              city: userProfile.city,
              state: '',
              pincode: userProfile.pincode,
            }}
          />
        )}
        </Suspense>
      </main>

      {/* FOOTER */}
      <Footer setActiveTab={navigateToTab} />

      {/* Lazy-loaded overlays: their code is fetched only when opened. */}
      <Suspense fallback={null}>
        {selectedCarForModal && (
          <CarDetailModal
            car={selectedCarForModal}
            onClose={() => setSelectedCarForModal(null)}
            onAddToCart={handleAddToCart}
            onBookTestDrive={(car) => {
              openTestDrive(car);
            }}
            isInCart={cartItems.some((i) => i.car.id === selectedCarForModal.id)}
            onAddReview={handleAddCarReview}
          />
        )}

        {cartDrawerOpen && (
          <CartDrawer
            isOpen={cartDrawerOpen}
            onClose={() => setCartDrawerOpen(false)}
            cartItems={cartItems}
            onRemoveItem={handleRemoveFromCart}
            onProceedToCheckout={() => navigateToTab('checkout')}
          />
        )}

        {testDriveModalOpen && (
          <TestDriveModal
            isOpen={testDriveModalOpen}
            onClose={() => setTestDriveModalOpen(false)}
            cars={cars}
            selectedCarInitial={selectedCarForTestDrive}
            onBookTestDrive={handleBookTestDrive}
          />
        )}

        {completedOrderModal && (
          <OrderConfirmationModal
            order={completedOrderModal}
            onClose={() => setCompletedOrderModal(null)}
            onNavigateHome={() => navigateToTab('home')}
            onNavigateProfile={() => navigateToTab('profile')}
          />
        )}

        {authModalOpen && (
          <AuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
