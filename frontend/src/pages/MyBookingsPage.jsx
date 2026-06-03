import React, { useState } from 'react';
import { cancelBooking } from '../api/bookings';
import { getFlightDetails } from '../api/flights';
import { FileText, Calendar, Compass, Clock, Trash2, ShieldAlert } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

export default function MyBookingsPage({ token, bookings, onUpdateBookings, onUpdateFlightSeats }) {
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleCancel = async (bookingId, flightId) => {
    if (!window.confirm(`Are you sure you want to cancel booking ${bookingId}? This will trigger Saga compensating rollback transactions across payments and flight seat inventory.`)) {
      return;
    }

    setCancellingId(bookingId);
    setError('');
    setSuccessMsg('');

    try {
      // 1. Trigger deletion (which triggers SAGA Compensation Rollback)
      await cancelBooking(token, bookingId);

      setSuccessMsg(`Booking ${bookingId} cancelled. Compensating Saga executed successfully: Payment Refunded & Seats Released!`);

      // 2. Update the booking status to CANCELLED in local parent state
      const updatedBookings = bookings.map(b => 
        b.bookingId === bookingId ? { ...b, status: 'CANCELLED' } : b
      );
      onUpdateBookings(updatedBookings);

      // 3. Immediately re-fetch flight to show updated availableSeats
      try {
        const updatedFlight = await getFlightDetails(flightId);
        onUpdateFlightSeats(updatedFlight);
      } catch (err) {
        console.error('Failed to sync seat count after cancellation:', err);
      }

    } catch (err) {
      setError(err.message || 'Failed to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  const formatDate = (isoStr) => {
    try {
      const date = new Date(isoStr);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch (e) {
      return isoStr;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          My Bookings
        </h1>
        <p className="mt-2 text-slate-400 text-sm">
          Monitor transaction states and manage flight reservations
        </p>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm px-4 py-3 rounded-2xl flex items-center space-x-2 mb-8">
          <ShieldAlert className="h-5 w-5 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-sm px-4 py-3 rounded-2xl flex items-center space-x-2 mb-8">
          <span className="font-semibold text-base">🔄</span>
          <span>{successMsg}</span>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="text-center py-20 bg-aeronavy-800/20 rounded-3xl border border-aeronavy-800/80">
          <FileText className="h-12 w-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-300">No reservations found</h3>
          <p className="text-slate-500 mt-1">Book your first flight departure on the Flights search page.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {bookings.map((booking) => {
            const isCancelled = booking.status === 'CANCELLED';
            const isFailed = booking.status === 'FAILED';
            return (
              <div 
                key={booking.bookingId}
                className="bg-aeronavy-800/30 border border-aeronavy-800 rounded-3xl p-6 relative overflow-hidden transition-all duration-200 hover:border-aeronavy-750"
              >
                {/* Status bar */}
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                  isCancelled 
                    ? 'bg-rose-500' 
                    : isFailed 
                      ? 'bg-amber-500' 
                      : 'bg-emerald-400'
                }`}></div>

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  {/* Flight/Booking Details */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 flex-1">
                    <div>
                      <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Booking ID</span>
                      <span className="font-mono text-sm font-bold text-white block mt-1">{booking.bookingId}</span>
                    </div>

                    <div>
                      <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Flight Code</span>
                      <span className="text-sm font-bold text-white block mt-1 flex items-center space-x-1">
                        <Compass className="h-3.5 w-3.5 text-aeroblue" />
                        <span>{booking.flightId}</span>
                      </span>
                    </div>

                    <div>
                      <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Charged Price</span>
                      <span className="text-sm font-black text-white block mt-1">${booking.price}</span>
                    </div>

                    <div>
                      <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Booked On</span>
                      <span className="text-sm text-slate-300 block mt-1 flex items-center space-x-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>{formatDate(booking.createdAt)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: Status and Cancel trigger */}
                  <div className="flex items-center justify-between lg:justify-end gap-6 border-t border-aeronavy-800/80 pt-4 lg:pt-0 lg:border-none">
                    {/* Status Badge */}
                    <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border ${
                      isCancelled
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        : isFailed
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    }`}>
                      {booking.status}
                    </span>

                    {/* Action button */}
                    {!isCancelled && !isFailed && (
                      <button
                        onClick={() => handleCancel(booking.bookingId, booking.flightId)}
                        disabled={cancellingId === booking.bookingId}
                        className="inline-flex items-center space-x-2 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/20 px-4 py-2 rounded-xl text-xs font-extrabold tracking-wide transition-all duration-200"
                      >
                        {cancellingId === booking.bookingId ? (
                          <LoadingSpinner />
                        ) : (
                          <>
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Cancel Booking</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
