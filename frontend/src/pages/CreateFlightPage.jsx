import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createFlight } from '../api/flights';
import {
  Plane, MapPin, Calendar, DollarSign,
  Users, Hash, CheckCircle2, AlertCircle, ArrowLeft, PlusCircle
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

export default function CreateFlightPage({ token }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);

  const [form, setForm] = useState({
    flightNumber: '',
    origin: '',
    destination: '',
    departureTime: '',
    capacity: '',
    price: '',
  });

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload = {
        ...form,
        capacity: Number(form.capacity),
        price: Number(form.price),
      };
      const created = await createFlight(token, payload);
      setSuccessData(created);
    } catch (err) {
      setError(err.message || 'Failed to create flight. Ensure your role is staff or admin.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAnother = () => {
    setSuccessData(null);
    setForm({ flightNumber: '', origin: '', destination: '', departureTime: '', capacity: '', price: '' });
  };

  if (successData) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-3xl p-10 text-center space-y-6 shadow-2xl relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
          <div className="inline-flex bg-emerald-500/15 text-emerald-400 p-4 rounded-full">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Flight Created!</h2>
            <p className="text-slate-400 mt-2">The flight has been added to the system and is now bookable.</p>
          </div>

          <div className="bg-aeronavy-900/60 p-5 rounded-2xl border border-aeronavy-800/80 text-left space-y-3 max-w-sm mx-auto">
            {[
              ['Flight ID', successData.flightId],
              ['Flight Number', successData.flightNumber],
              ['Origin', successData.origin],
              ['Destination', successData.destination],
              ['Capacity', `${successData.capacity} seats`],
              ['Price', `$${successData.price}`],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between text-sm">
                <span className="text-slate-400">{label}:</span>
                <span className="font-semibold text-white font-mono">{value}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
            <button
              onClick={() => navigate('/flights')}
              className="bg-aeroblue hover:bg-aeroblue-dark text-white font-bold px-6 py-3 rounded-xl transition-all duration-200"
            >
              View All Flights
            </button>
            <button
              onClick={handleCreateAnother}
              className="bg-aeronavy-800 hover:bg-aeronavy-700 text-slate-300 font-semibold px-6 py-3 rounded-xl border border-aeronavy-700/50 transition-colors"
            >
              Create Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Back */}
      <button
        onClick={() => navigate('/flights')}
        className="inline-flex items-center space-x-1.5 text-slate-400 hover:text-white transition-colors duration-200 mb-8"
      >
        <ArrowLeft className="h-4.5 w-4.5" />
        <span className="text-sm font-semibold">Back to Flights</span>
      </button>

      {/* Header */}
      <div className="mb-10">
        <div className="flex items-center space-x-3 mb-2">
          <div className="bg-amber-500/10 text-amber-400 p-2.5 rounded-xl border border-amber-500/20">
            <Plane className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Create New Flight</h1>
        </div>
        <p className="text-slate-400 text-sm ml-1">
          Staff &amp; Admin only — Add a new flight to the AeroLink inventory
        </p>
      </div>

      <div className="bg-aeronavy-800/40 backdrop-blur-xl border border-aeronavy-750 rounded-3xl p-8 shadow-2xl">
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-sm px-4 py-3 rounded-xl flex items-center space-x-2 mb-6">
            <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Flight Number + Price — side by side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Flight Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Hash className="h-4.5 w-4.5" />
                </div>
                <input
                  type="text"
                  name="flightNumber"
                  required
                  value={form.flightNumber}
                  onChange={handleChange}
                  placeholder="e.g. AL-204"
                  className="block w-full pl-10 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Price per Seat (USD)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <DollarSign className="h-4.5 w-4.5" />
                </div>
                <input
                  type="number"
                  name="price"
                  required
                  min="1"
                  value={form.price}
                  onChange={handleChange}
                  placeholder="e.g. 299"
                  className="block w-full pl-10 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Origin + Destination */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Origin
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <MapPin className="h-4.5 w-4.5" />
                </div>
                <input
                  type="text"
                  name="origin"
                  required
                  value={form.origin}
                  onChange={handleChange}
                  placeholder="e.g. New York (JFK)"
                  className="block w-full pl-10 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Destination
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <MapPin className="h-4.5 w-4.5" />
                </div>
                <input
                  type="text"
                  name="destination"
                  required
                  value={form.destination}
                  onChange={handleChange}
                  placeholder="e.g. London (LHR)"
                  className="block w-full pl-10 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Departure Time + Capacity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Departure Time
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Calendar className="h-4.5 w-4.5" />
                </div>
                <input
                  type="datetime-local"
                  name="departureTime"
                  required
                  value={form.departureTime}
                  onChange={handleChange}
                  className="block w-full pl-10 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all [color-scheme:dark]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Seat Capacity
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Users className="h-4.5 w-4.5" />
                </div>
                <input
                  type="number"
                  name="capacity"
                  required
                  min="1"
                  max="1000"
                  value={form.capacity}
                  onChange={handleChange}
                  placeholder="e.g. 180"
                  className="block w-full pl-10 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Preview summary */}
          {form.origin && form.destination && form.price && form.capacity && (
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4 flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-slate-500 block text-xs uppercase tracking-wider">Route</span>
                <span className="text-white font-bold mt-0.5 block">{form.origin} → {form.destination}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-xs uppercase tracking-wider">Revenue potential</span>
                <span className="text-amber-400 font-bold mt-0.5 block">
                  ${(Number(form.price) * Number(form.capacity)).toLocaleString()}
                </span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center bg-amber-500 hover:bg-amber-400 text-aeronavy-950 font-extrabold py-3.5 px-4 rounded-xl transition-all duration-200 hover:shadow-xl shadow-amber-500/20 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <LoadingSpinner /> : (
              <span className="flex items-center space-x-2">
                <PlusCircle className="h-5 w-5" />
                <span>Publish Flight to System</span>
              </span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
