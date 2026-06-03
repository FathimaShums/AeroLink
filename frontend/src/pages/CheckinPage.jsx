import React, { useState } from 'react';
import { checkinPassenger, getCheckinDetails } from '../api/checkin';
import { ShieldCheck, User, Compass, ArrowRight, AlertCircle, Sparkles } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

export default function CheckinPage({ token, role }) {
  const isStaffOrAdmin = role === 'staff' || role === 'admin';
  const [bookingId, setBookingId] = useState('');
  const [seatNumber, setSeatNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [boardingPass, setBoardingPass] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBoardingPass(null);
    setLoading(true);

    try {
      const response = await checkinPassenger(token, bookingId, seatNumber);
      setBoardingPass(response);
    } catch (err) {
      setError(err.message || 'Check-in failed. Please verify the booking ID and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {isStaffOrAdmin ? 'Passenger Check-in' : 'Web Check-in'}
        </h1>
        <p className="mt-2 text-slate-400 text-sm">
          {isStaffOrAdmin
            ? 'Process a passenger\'s check-in and issue a boarding pass at the gate'
            : 'Select your seat and generate your boarding pass'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left Form */}
        <div className="lg:col-span-2">
          <div className="bg-aeronavy-800/40 border border-aeronavy-800 rounded-3xl p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-6">
              {isStaffOrAdmin ? 'Passenger Details' : 'Your Details'}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-xs px-3.5 py-2.5 rounded-xl flex items-center space-x-2">
                  <AlertCircle className="h-4.5 w-4.5 text-red-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Booking ID</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <span className="text-xs font-bold">BK</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={bookingId}
                    onChange={(e) => setBookingId(e.target.value)}
                    placeholder="BK-171..."
                    className="block w-full pl-9 pr-3 py-3 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-aeroblue/50 focus:border-aeroblue text-sm transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Seat Choice</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <Compass className="h-4.5 w-4.5" />
                  </div>
                  <input
                    type="text"
                    required
                    value={seatNumber}
                    onChange={(e) => setSeatNumber(e.target.value)}
                    placeholder="e.g. 12A, 14C"
                    className="block w-full pl-9 pr-3 py-3 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-aeroblue/50 focus:border-aeroblue text-sm transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center bg-aeroblue hover:bg-aeroblue-dark text-white font-bold py-3 px-4 rounded-xl transition-all duration-200 hover:shadow-xl shadow-aeroblue/20 focus:outline-none disabled:opacity-50"
              >
                {loading ? <LoadingSpinner /> : 'Check In Passenger'}
              </button>
            </form>
          </div>
        </div>

        {/* Boarding Pass Result Ticket */}
        <div className="lg:col-span-3">
          {boardingPass ? (
            <div className="bg-gradient-to-r from-aeronavy-800 to-aeronavy-900 border border-aeronavy-700/50 rounded-3xl overflow-hidden shadow-2xl relative">
              {/* Top accent */}
              <div className="bg-aeroblue h-2 w-full"></div>

              {/* Ticket Content */}
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-white font-extrabold tracking-wider">
                    <span className="bg-aeroblue/10 text-aeroblue p-1.5 rounded-lg text-xs">✈️</span>
                    <span className="text-sm">AEROLINK PASS</span>
                  </div>
                  <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-bold px-2.5 py-1 rounded-full border border-emerald-500/20 uppercase tracking-widest flex items-center space-x-1">
                    <Sparkles className="h-3 w-3" />
                    <span>Active Pass</span>
                  </span>
                </div>

                <div className="border-t border-dashed border-aeronavy-700/60 my-6"></div>

                <div className="grid grid-cols-2 gap-y-6 gap-x-4">
                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-wider block">Booking reference</span>
                    <span className="font-mono text-sm font-bold text-white mt-1 block">{boardingPass.bookingId}</span>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-wider block">Assigned Seat</span>
                    <span className="text-sm font-black text-white mt-1 block uppercase">{boardingPass.seatNumber}</span>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-wider block">Assigned flight</span>
                    <span className="text-sm font-bold text-white mt-1 block">{boardingPass.flightId || 'N/A'}</span>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-wider block">Passenger Type</span>
                    <span className="text-sm text-slate-300 mt-1 block">Standard Cabin</span>
                  </div>
                </div>

                <div className="border-t border-dashed border-aeronavy-700/60 my-6"></div>

                {/* Boarding Code Display */}
                <div className="bg-aeronavy-950 p-6 rounded-2xl border border-aeronavy-800 text-center">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest block mb-2">Gate Scanning Code</span>
                  <span className="font-mono font-black text-xl sm:text-2xl text-aeroblue bg-aeronavy-900 px-4 py-2 rounded-xl border border-aeronavy-850/80 inline-block shadow-inner">
                    {boardingPass.boardingPass}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center py-20 px-6 border-2 border-dashed border-aeronavy-800 rounded-3xl text-center bg-aeronavy-800/5">
              <ShieldCheck className="h-12 w-12 text-slate-700 mb-3" />
              <h4 className="text-base font-bold text-slate-400">Boarding Pass Ready to Issue</h4>
              <p className="text-xs text-slate-600 mt-1 max-w-xs">Verify booking ID details and submit check-in to generate barcode scan references.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
