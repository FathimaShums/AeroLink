import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import FlightsPage from './pages/FlightsPage';
import BookingPage from './pages/BookingPage';
import MyBookingsPage from './pages/MyBookingsPage';
import CheckinPage from './pages/CheckinPage';
import BaggagePage from './pages/BaggagePage';
import CreateFlightPage from './pages/CreateFlightPage';
import { getBooking } from './api/bookings';

const BOOKING_IDS_KEY = 'aerolink_booking_ids';

export default function App() {
  const [token, setToken] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('');           // FIX: store role from login response
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [bookings, setBookings] = useState([]);

  // ---------- Booking ID persistence ----------
  // Save a new bookingId to localStorage whenever a booking is created
  const persistBookingId = (bookingId) => {
    const existing = JSON.parse(localStorage.getItem(BOOKING_IDS_KEY) || '[]');
    if (!existing.includes(bookingId)) {
      localStorage.setItem(BOOKING_IDS_KEY, JSON.stringify([bookingId, ...existing]));
    }
  };

  // Remove a bookingId from localStorage (on permanent cancellation)
  const removeBookingId = (bookingId) => {
    const existing = JSON.parse(localStorage.getItem(BOOKING_IDS_KEY) || '[]');
    localStorage.setItem(BOOKING_IDS_KEY, JSON.stringify(existing.filter((id) => id !== bookingId)));
  };

  // Re-hydrate bookings from localStorage after login / on mount with token
  const rehydrateBookings = useCallback(async (authToken) => {
    const ids = JSON.parse(localStorage.getItem(BOOKING_IDS_KEY) || '[]');
    if (!ids.length) return;

    const results = await Promise.allSettled(
      ids.map((id) => getBooking(authToken, id))
    );

    const loaded = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value);

    if (loaded.length) setBookings(loaded);
  }, []);

  // ---------- Auth ----------
  const handleLoginSuccess = async (userToken, name, userRole) => {
    setToken(userToken);
    setUsername(name);
    setRole(userRole); // FIX: store role
    await rehydrateBookings(userToken); // FIX: restore bookings from localStorage
  };

  const handleLogout = () => {
    setToken('');
    setUsername('');
    setRole('');
    setSelectedFlight(null);
    setBookings([]);
    // NOTE: we intentionally keep localStorage so bookings re-hydrate on next login
  };

  // ---------- Bookings ----------
  const handleNewBooking = (booking) => {
    setBookings((prev) => [booking, ...prev]);
    persistBookingId(booking.bookingId); // FIX: persist to localStorage
  };

  // Cancellation: mark as CANCELLED in state (keep in list so user can see history)
  const handleUpdateBookings = (updatedBookings) => {
    setBookings(updatedBookings);
    // If any booking became CANCELLED, clean it from the active IDs
    updatedBookings.forEach((b) => {
      if (b.status === 'CANCELLED') removeBookingId(b.bookingId);
    });
  };

  // FIX: flight seat sync callback passed to MyBookingsPage (was missing → runtime crash)
  const handleUpdateFlightSeats = (updatedFlight) => {
    // If a flight details page is open and it matches, sync the seat count
    if (selectedFlight && selectedFlight.flightId === updatedFlight.flightId) {
      setSelectedFlight(updatedFlight);
    }
  };

  return (
    <Router>
      <div className="flex flex-col min-h-screen bg-aeronavy-950 text-slate-100">
        <Navbar token={token} username={username} role={role} onLogout={handleLogout} />

        <main className="flex-grow">
          <Routes>
            {/* Redirect root to flights */}
            <Route path="/" element={<Navigate to="/flights" replace />} />

            {/* Login / Register page */}
            <Route
              path="/login"
              element={
                token ? (
                  <Navigate to="/flights" replace />
                ) : (
                  <LoginPage onLoginSuccess={handleLoginSuccess} />
                )
              }
            />

            {/* Protected Routes — all roles */}
            <Route
              path="/flights"
              element={
                <ProtectedRoute token={token} role={role}>
                  <FlightsPage onSelectFlight={setSelectedFlight} role={role} />
                </ProtectedRoute>
              }
            />

            <Route
              path="/book/:flightId"
              element={
                <ProtectedRoute token={token} role={role} requiredRole={['passenger']}>
                  <BookingPage
                    token={token}
                    selectedFlight={selectedFlight}
                    onNewBooking={handleNewBooking}
                  />
                </ProtectedRoute>
              }
            />

            <Route
              path="/bookings"
              element={
                <ProtectedRoute token={token} role={role} requiredRole={['passenger']}>
                  <MyBookingsPage
                    token={token}
                    bookings={bookings}
                    onUpdateBookings={handleUpdateBookings}
                    onUpdateFlightSeats={handleUpdateFlightSeats}
                  />
                </ProtectedRoute>
              }
            />

            <Route
              path="/checkin"
              element={
                <ProtectedRoute token={token} role={role}>
                  <CheckinPage token={token} role={role} />
                </ProtectedRoute>
              }
            />

            <Route
              path="/baggage"
              element={
                <ProtectedRoute token={token} role={role}>
                  <BaggagePage token={token} role={role} /> {/* FIX: token/role were not passed */}
                </ProtectedRoute>
              }
            />

            {/* Staff / Admin only */}
            <Route
              path="/create-flight"
              element={
                <ProtectedRoute token={token} role={role} requiredRole={['staff', 'admin']}>
                  <CreateFlightPage token={token} />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/flights" replace />} />
          </Routes>
        </main>

        <footer className="bg-aeronavy-900 border-t border-aeronavy-800 py-6 text-center text-xs text-slate-500">
          <p>© 2026 AeroLink Microservice Airlines. Dynamic Sagas compensation systems active.</p>
        </footer>
      </div>
    </Router>
  );
}
