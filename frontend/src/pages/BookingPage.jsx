import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { createBooking } from '../api/bookings';
import { getFlightDetails } from '../api/flights';
import { Plane, User, Users, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

export default function BookingPage({ token, selectedFlight, onNewBooking, onUpdateFlightSeats }) {
  const { flightId } = useParams();
  const navigate = useNavigate();
  
  const [flight, setFlight] = useState(selectedFlight || null);
  const [passengerName, setPassengerName] = useState('');
  const [seatCount, setSeatCount] = useState(1);
  const [loading, setLoading] = useState(false);
  const [fetchingFlight, setFetchingFlight] = useState(!selectedFlight);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);

  useEffect(() => {
    if (!flight && flightId) {
      setFetchingFlight(true);
      getFlightDetails(flightId)
        .then(setFlight)
        .catch((err) => setError('Failed to retrieve flight details. Ensure flight-service is online.'))
        .finally(() => setFetchingFlight(false));
    }
  }, [flightId, flight]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const bookingPayload = {
        flightId: flight.flightId,
        passengerName,
        seatCount: Number(seatCount)
      };

      const newBooking = await createBooking(token, bookingPayload);
      setSuccessData(newBooking);

      // Append to the list of bookings in parent React state so My Bookings displays it
      onNewBooking(newBooking);

      // Immediately fetch/refresh the flight details to update available seats in real time
      try {
        const updatedFlight = await getFlightDetails(flight.flightId);
        setFlight(updatedFlight);
        if (onUpdateFlightSeats) {
          onUpdateFlightSeats(updatedFlight);
        }
      } catch (err) {
        console.error('Failed to sync seat count:', err);
      }

    } catch (err) {
      setError(err.message || 'Saga orchestration failed: check backend services logs.');
    } finally {
      setLoading(false);
    }
  };

  if (fetchingFlight) {
    return (
      <div className="py-20">
        <LoadingSpinner />
      </div>
    );
  }

  if (!flight) {
    return (
      <div className="max-w-md mx-auto my-12 text-center px-4">
        <AlertCircle className="h-12 w-12 text-rose-500 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-white">Flight details missing</h3>
        <p className="text-slate-400 mt-2">Please go back to flights and choose a valid departure.</p>
        <button 
          onClick={() => navigate('/flights')} 
          className="mt-6 inline-flex items-center space-x-2 bg-aeronavy-800 text-white px-5 py-2.5 rounded-xl border border-aeronavy-700/50 hover:bg-aeronavy-800/80 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to flights</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Back link */}
      <button 
        onClick={() => navigate('/flights')} 
        className="inline-flex items-center space-x-1.5 text-slate-400 hover:text-white transition-colors duration-200 mb-8"
      >
        <ArrowLeft className="h-4.5 w-4.5" />
        <span className="text-sm font-semibold">Back to Flights</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left Column: Flight Summary Card */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-aeronavy-800/20 border border-aeronavy-800/80 rounded-3xl p-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-aeroblue/5 rounded-full filter blur-lg"></div>
            <h3 className="text-sm font-extrabold text-aeroblue tracking-wider uppercase mb-4">Flight Summary</h3>
            
            <div className="flex items-center justify-between mb-4">
              <span className="text-2xl font-black text-white">{flight.flightNumber}</span>
              <span className="bg-emerald-500/10 text-emerald-400 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-500/20">
                {flight.availableSeats} seats left
              </span>
            </div>

            <div className="space-y-4 my-6">
              <div>
                <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Departure</span>
                <span className="text-base font-bold text-white mt-1">{flight.origin}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Plane className="h-4 w-4 text-aeroblue rotate-90" />
                <span className="h-px bg-aeronavy-800 flex-1"></span>
              </div>
              <div>
                <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Destination</span>
                <span className="text-base font-bold text-white mt-1">{flight.destination}</span>
              </div>
            </div>

            <div className="border-t border-aeronavy-800/80 pt-4 flex justify-between items-center text-sm">
              <span className="text-slate-400">Price per passenger</span>
              <span className="text-white font-extrabold text-base">${flight.price}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Form or Success Card */}
        <div className="lg:col-span-3">
          {successData ? (
            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-3xl p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500"></div>
              <div className="inline-flex bg-emerald-500/15 text-emerald-400 p-4 rounded-full">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-white">Booking Confirmed!</h3>
                <p className="text-slate-400 mt-2">Your saga payment orchestration was successfully completed.</p>
              </div>

              <div className="bg-aeronavy-900/60 p-4 rounded-2xl border border-aeronavy-800/80 space-y-3.5 text-left max-w-sm mx-auto">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Booking ID:</span>
                  <span className="font-mono font-bold text-white bg-aeronavy-800 px-2 py-0.5 rounded border border-aeronavy-700/50">{successData.bookingId}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Passenger:</span>
                  <span className="font-semibold text-white">{successData.passengerName}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Seats Reserved:</span>
                  <span className="font-semibold text-white">{successData.seatCount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400">Total Charged:</span>
                  <span className="font-black text-emerald-400">${successData.price}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
                <button
                  onClick={() => navigate('/bookings')}
                  className="bg-aeroblue hover:bg-aeroblue-dark text-white font-bold px-6 py-3 rounded-xl transition-all duration-200"
                >
                  View My Bookings
                </button>
                <button
                  onClick={() => navigate('/flights')}
                  className="bg-aeronavy-850 hover:bg-aeronavy-800 text-slate-300 font-semibold px-6 py-3 rounded-xl border border-aeronavy-700/50 transition-colors"
                >
                  Book Another Flight
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-aeronavy-800/40 backdrop-blur-xl border border-aeronavy-750 rounded-3xl p-8 shadow-2xl">
              <h2 className="text-2xl font-extrabold text-white mb-6">Passenger Details</h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-sm px-4 py-3 rounded-xl flex items-center space-x-2">
                    <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Passenger Full Name</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <User className="h-5 w-5" />
                    </div>
                    <input
                      type="text"
                      required
                      value={passengerName}
                      onChange={(e) => setPassengerName(e.target.value)}
                      placeholder="e.g. Captain Samantha Miller"
                      className="block w-full pl-11 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-aeroblue/50 focus:border-aeroblue transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Number of Seats</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Users className="h-5 w-5" />
                    </div>
                    <input
                      type="number"
                      required
                      min="1"
                      max={Math.min(flight.availableSeats, 10)}
                      value={seatCount}
                      onChange={(e) => setSeatCount(e.target.value)}
                      placeholder="1"
                      className="block w-full pl-11 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-aeroblue/50 focus:border-aeroblue transition-all"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">Maximum booking cap is 10 seats per transaction.</p>
                </div>

                <div className="bg-aeronavy-900/40 p-4 rounded-2xl border border-aeronavy-800/80 flex justify-between items-center text-sm">
                  <span className="text-slate-400">Total Price Estimate</span>
                  <span className="text-white font-extrabold text-lg">${(flight.price * (Number(seatCount) || 0)).toLocaleString()}</span>
                </div>

                <button
                  type="submit"
                  disabled={loading || flight.availableSeats <= 0}
                  className="w-full flex items-center justify-center bg-aeroblue hover:bg-aeroblue-dark text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-200 hover:shadow-xl shadow-aeroblue/20 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <LoadingSpinner />
                  ) : (
                    <span>Confirm Saga Booking & Pay</span>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
