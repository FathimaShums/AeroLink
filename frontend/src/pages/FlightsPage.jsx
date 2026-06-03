import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFlights } from '../api/flights';
import { Plane, Calendar, DollarSign, Users, AlertCircle, RefreshCw, Settings } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

export default function FlightsPage({ onSelectFlight, role }) {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isPolling] = useState(true);
  const navigate = useNavigate();

  const isStaffOrAdmin = role === 'staff' || role === 'admin';

  const fetchFlightsData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const data = await getFlights();
      setFlights(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to sync latest flights');
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchFlightsData(true);
    const interval = setInterval(() => {
      if (isPolling) fetchFlightsData(false);
    }, 3000);
    return () => clearInterval(interval);
  }, [isPolling]);

  const handleBook = (flight) => {
    onSelectFlight(flight);
    navigate(`/book/${flight.flightId}`);
  };

  const formatDate = (isoStr) => {
    try {
      return new Date(isoStr).toLocaleString('en-US', {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) { return isoStr; }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-10 space-y-4 md:space-y-0">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {isStaffOrAdmin ? 'Flight Inventory' : 'Available Flights'}
          </h1>
          <p className="mt-2 text-slate-400">
            {isStaffOrAdmin
              ? 'Manage flights, seat availability, and scheduling'
              : 'Real-time seat reservations powered by AeroLink Saga Orchestrator'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Staff/Admin: quick link to create flight */}
          {isStaffOrAdmin && (
            <button
              onClick={() => navigate('/create-flight')}
              className="inline-flex items-center space-x-2 bg-amber-500 hover:bg-amber-400 text-aeronavy-950 font-bold text-sm px-4 py-2.5 rounded-xl transition-all duration-200 shadow-lg shadow-amber-500/20"
            >
              <span>+ Add Flight</span>
            </button>
          )}

          {/* Polling Indicator */}
          <div className="flex items-center space-x-3 bg-aeronavy-800/60 border border-aeronavy-700/50 px-4 py-2 rounded-2xl">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-xs font-semibold text-slate-300">Live Seat Sync</span>
            <button
              onClick={() => fetchFlightsData(false)}
              className="text-slate-400 hover:text-white transition-colors duration-200"
              title="Refresh now"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-sm px-4 py-3 rounded-2xl flex items-center space-x-2 mb-8">
          <AlertCircle className="h-5 w-5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-20"><LoadingSpinner /></div>
      ) : flights.length === 0 ? (
        <div className="text-center py-20 bg-aeronavy-800/20 rounded-3xl border border-aeronavy-800/80">
          <Plane className="h-12 w-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-300">No flights scheduled</h3>
          <p className="text-slate-500 mt-1">
            {isStaffOrAdmin
              ? 'Use the "Add Flight" button above to schedule the first flight.'
              : 'Please wait for server initialization.'}
          </p>
          {isStaffOrAdmin && (
            <button
              onClick={() => navigate('/create-flight')}
              className="mt-6 inline-flex items-center space-x-2 bg-amber-500 hover:bg-amber-400 text-aeronavy-950 font-bold px-5 py-2.5 rounded-xl transition-all"
            >
              <span>+ Create First Flight</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {flights.map((flight) => {
            const hasSeats = flight.availableSeats > 0;
            const occupancyPct = flight.capacity > 0
              ? Math.round(((flight.capacity - flight.availableSeats) / flight.capacity) * 100)
              : 0;

            return (
              <div
                key={flight.flightId}
                className="bg-aeronavy-800/30 border border-aeronavy-800 hover:border-aeronavy-700/80 rounded-3xl p-6 transition-all duration-300 hover:shadow-2xl hover:shadow-aeroblue/5 flex flex-col justify-between group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-aeroblue/5 rounded-full filter blur-xl transition-all group-hover:bg-aeroblue/10"></div>

                <div>
                  {/* Top Row */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="bg-aeronavy-700/80 text-aeroblue text-xs font-extrabold px-3 py-1.5 rounded-full tracking-wider uppercase border border-aeronavy-600/30">
                      {flight.flightNumber}
                    </span>
                    <span className="text-xl font-black text-white flex items-center">
                      <DollarSign className="h-4.5 w-4.5 text-aeroblue" />
                      {flight.price}
                    </span>
                  </div>

                  {/* Route */}
                  <div className="flex items-center space-x-4 my-6">
                    <div className="flex-1">
                      <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Origin</div>
                      <div className="text-xl font-bold text-white mt-1">{flight.origin}</div>
                    </div>
                    <div className="text-slate-500 flex flex-col items-center">
                      <Plane className="h-5 w-5 text-aeroblue group-hover:translate-x-1 transition-transform" />
                      <span className="h-0.5 w-12 bg-aeronavy-700/80 my-1 block"></span>
                    </div>
                    <div className="flex-1 text-right">
                      <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Destination</div>
                      <div className="text-xl font-bold text-white mt-1">{flight.destination}</div>
                    </div>
                  </div>

                  {/* Departure time */}
                  <div className="flex items-center space-x-2 text-slate-300 text-sm mb-4 bg-aeronavy-900/50 p-3 rounded-2xl border border-aeronavy-800/80">
                    <Calendar className="h-4.5 w-4.5 text-aeroblue shrink-0" />
                    <span>{formatDate(flight.departureTime)}</span>
                  </div>

                  {/* Staff-only: occupancy bar */}
                  {isStaffOrAdmin && (
                    <div className="mb-2">
                      <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>Occupancy</span>
                        <span className="font-bold text-white">{occupancyPct}%</span>
                      </div>
                      <div className="h-1.5 bg-aeronavy-900 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            occupancyPct >= 90 ? 'bg-rose-500' :
                            occupancyPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-500 mt-1 font-mono">
                        ID: {flight.flightId}
                      </p>
                    </div>
                  )}
                </div>

                {/* Bottom Action Area */}
                <div className="border-t border-aeronavy-800/80 pt-4 mt-2 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Users className="h-4.5 w-4.5 text-slate-400" />
                    <div className="flex flex-col">
                      <span className="text-xs text-slate-400">
                        {isStaffOrAdmin ? 'Seats Free / Cap' : 'Available Seats'}
                      </span>
                      <span className={`text-base font-extrabold transition-all duration-300 ${
                        hasSeats ? 'text-emerald-400' : 'text-rose-500'
                      }`}>
                        {flight.availableSeats} / {flight.capacity}
                      </span>
                    </div>
                  </div>

                  {/* Passengers: Book Now | Staff/Admin: Manage */}
                  {isStaffOrAdmin ? (
                    <div className="flex gap-2">
                      <button
                        onClick={() => navigate('/create-flight')}
                        className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 transition-all"
                        title="Add new flight"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        <span>Manage</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleBook(flight)}
                      disabled={!hasSeats}
                      className={`px-5 py-2.5 rounded-2xl font-bold text-sm tracking-wide transition-all duration-200 ${
                        hasSeats
                          ? 'bg-aeroblue text-white hover:bg-aeroblue-dark hover:shadow-lg hover:shadow-aeroblue/20'
                          : 'bg-aeronavy-800 text-slate-500 border border-aeronavy-700/30 cursor-not-allowed'
                      }`}
                    >
                      {hasSeats ? 'Book Now' : 'Sold Out'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
