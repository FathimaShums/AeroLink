import React, { useState } from 'react';
import { getBaggage as getBaggageApi, registerBaggage, updateBaggageStatus } from '../api/baggage';
import {
  BaggageClaim, Search, Weight, ShieldAlert,
  Check, PlusCircle, Tag, Scale, AlertCircle,
  ChevronRight, Loader2
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

const STATUS_STEPS = ['REGISTERED', 'CHECKED_IN', 'IN_TRANSIT', 'CLAIMED'];
const STATUS_LABELS = {
  REGISTERED: 'Registered',
  CHECKED_IN:  'Checked In',
  IN_TRANSIT:  'In Transit',
  CLAIMED:     'Claimed',
};
const STATUS_DESC = {
  REGISTERED: 'Luggage logged',
  CHECKED_IN:  'Screened at counter',
  IN_TRANSIT:  'Onboard plane',
  CLAIMED:     'Ready at carousel',
};

export default function BaggagePage({ token, role }) {
  const isStaffOrAdmin = role === 'staff' || role === 'admin';

  // Tracking state
  const [trackingBookingId, setTrackingBookingId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [bags, setBags] = useState([]);
  const [searched, setSearched] = useState(false);

  // Registration state (staff/admin)
  const [showRegister, setShowRegister] = useState(isStaffOrAdmin);
  const [regForm, setRegForm] = useState({ bookingId: '', weight: '', tagNumber: '' });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState(null);

  // Per-bag status-update state
  const [statusUpdating, setStatusUpdating] = useState({}); // { baggageId: true/false }
  const [statusErrors, setStatusErrors] = useState({});     // { baggageId: errMsg }

  // ── Track bags ──────────────────────────────────────────────────────────────
  const handleSearch = async (e) => {
    e.preventDefault();
    setError('');
    setBags([]);
    setLoading(true);
    setSearched(true);
    try {
      const data = await getBaggageApi(token, trackingBookingId);
      setBags(data);
    } catch (err) {
      setError(err.message || 'Failed to locate baggage record. Please verify booking ID.');
    } finally {
      setLoading(false);
    }
  };

  // ── Register bag (staff/admin) ───────────────────────────────────────────────
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess(null);
    setRegLoading(true);
    try {
      const result = await registerBaggage(
        token,
        regForm.bookingId,
        Number(regForm.weight),
        regForm.tagNumber
      );
      setRegSuccess(result);
      setRegForm({ bookingId: '', weight: '', tagNumber: '' });
    } catch (err) {
      setRegError(err.message || 'Baggage registration failed.');
    } finally {
      setRegLoading(false);
    }
  };

  // ── Advance bag status (staff/admin) ────────────────────────────────────────
  const handleAdvanceStatus = async (bag) => {
    const currentIdx = STATUS_STEPS.indexOf(bag.status);
    if (currentIdx === -1 || currentIdx >= STATUS_STEPS.length - 1) return;
    const nextStatus = STATUS_STEPS[currentIdx + 1];

    setStatusUpdating((prev) => ({ ...prev, [bag.baggageId]: true }));
    setStatusErrors((prev) => ({ ...prev, [bag.baggageId]: '' }));

    try {
      const updated = await updateBaggageStatus(token, bag.baggageId, nextStatus);
      setBags((prev) => prev.map((b) => b.baggageId === bag.baggageId ? { ...b, status: updated.status } : b));
    } catch (err) {
      setStatusErrors((prev) => ({ ...prev, [bag.baggageId]: err.message || 'Status update failed' }));
    } finally {
      setStatusUpdating((prev) => ({ ...prev, [bag.baggageId]: false }));
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-10 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {isStaffOrAdmin ? 'Baggage Management' : 'Track Baggage'}
          </h1>
          <p className="mt-2 text-slate-400 text-sm">
            {isStaffOrAdmin
              ? 'Register bags, track status, and advance items through the transit lifecycle'
              : 'Monitor your luggage weight, tags, and transit milestones in real time'}
          </p>
        </div>

        {/* Staff/Admin: toggle registration panel */}
        {isStaffOrAdmin && (
          <button
            onClick={() => { setShowRegister(!showRegister); setRegSuccess(null); setRegError(''); }}
            className={`inline-flex items-center space-x-2 font-bold px-5 py-2.5 rounded-xl border transition-all duration-200 shrink-0 ${
              showRegister
                ? 'bg-amber-500 text-aeronavy-950 border-amber-500 shadow-lg shadow-amber-500/20'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
            }`}
          >
            <PlusCircle className="h-4.5 w-4.5" />
            <span>{showRegister ? 'Hide Form' : 'Register Baggage'}</span>
          </button>
        )}
      </div>

      {/* ── Staff/Admin: Registration Form ─────────────────────────────────────── */}
      {isStaffOrAdmin && showRegister && (
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-3xl p-6 mb-8">
          <h3 className="text-base font-bold text-white mb-0.5">Register New Bag</h3>
          <p className="text-xs text-slate-500 mb-5">Attach a new baggage item to an existing booking</p>

          {regError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-sm px-4 py-2.5 rounded-xl flex items-center space-x-2 mb-4">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
              <span>{regError}</span>
            </div>
          )}
          {regSuccess && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-sm px-4 py-2.5 rounded-xl flex items-start space-x-2 mb-4">
              <Check className="h-4.5 w-4.5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Registered!</p>
                <p className="text-xs text-emerald-300 mt-0.5">
                  <span className="font-mono">{regSuccess.baggageId}</span> · Tag: <span className="font-mono">{regSuccess.tagNumber}</span> · {regSuccess.weight} kg
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleRegisterSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            {/* Booking ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Booking ID</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <span className="text-xs font-bold">BK</span>
                </div>
                <input type="text" name="bookingId" required value={regForm.bookingId}
                  onChange={(e) => setRegForm(p => ({ ...p, bookingId: e.target.value }))}
                  placeholder="BK-171..." className="block w-full pl-9 pr-3 py-3 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 text-sm" />
              </div>
            </div>

            {/* Tag Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Tag Number</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Tag className="h-4 w-4" />
                </div>
                <input type="text" name="tagNumber" required value={regForm.tagNumber}
                  onChange={(e) => setRegForm(p => ({ ...p, tagNumber: e.target.value }))}
                  placeholder="e.g. BAG-7821" className="block w-full pl-9 pr-3 py-3 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 text-sm" />
              </div>
            </div>

            {/* Weight */}
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Weight (kg)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Scale className="h-4 w-4" />
                </div>
                <input type="number" name="weight" required min="0.1" step="0.1" value={regForm.weight}
                  onChange={(e) => setRegForm(p => ({ ...p, weight: e.target.value }))}
                  placeholder="23.5" className="block w-full pl-9 pr-3 py-3 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 text-sm" />
              </div>
            </div>

            <div className="sm:col-span-3">
              <button type="submit" disabled={regLoading}
                className="inline-flex items-center space-x-2 bg-amber-500 hover:bg-amber-400 text-aeronavy-950 font-extrabold py-3 px-6 rounded-xl transition-all disabled:opacity-50">
                {regLoading ? <LoadingSpinner /> : <><PlusCircle className="h-4 w-4" /><span>Register Bag</span></>}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Search / Track ─────────────────────────────────────────────────────── */}
      <div className="bg-aeronavy-800/20 border border-aeronavy-800 rounded-3xl p-6 mb-8">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
          {isStaffOrAdmin ? 'Look Up Booking Bags' : 'Enter Your Booking ID'}
        </p>
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                <span className="text-xs font-bold">BK</span>
              </div>
              <input type="text" required value={trackingBookingId}
                onChange={(e) => setTrackingBookingId(e.target.value)}
                placeholder="BK-171..."
                className="block w-full pl-9 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-aeroblue/50 focus:border-aeroblue text-sm" />
            </div>
          </div>
          <button type="submit" disabled={loading}
            className="bg-aeroblue hover:bg-aeroblue-dark text-white font-bold py-3.5 px-6 rounded-xl flex items-center space-x-2 shrink-0 w-full sm:w-auto transition-all">
            {loading ? <LoadingSpinner /> : <><Search className="h-4.5 w-4.5" /><span>Track Bags</span></>}
          </button>
        </form>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm px-4 py-3 rounded-2xl flex items-center space-x-2 mb-8">
          <ShieldAlert className="h-5 w-5 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Results ────────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="py-12"><LoadingSpinner /></div>
      ) : searched && bags.length === 0 ? (
        <div className="text-center py-20 bg-aeronavy-800/10 rounded-3xl border border-dashed border-aeronavy-800/50">
          <BaggageClaim className="h-12 w-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-400">No baggage registered</h3>
          <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto">
            {isStaffOrAdmin
              ? 'Use the Register Baggage form above to add bags to this booking.'
              : 'This booking has no bags logged yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {bags.map((bag) => {
            const activeStep = STATUS_STEPS.indexOf(bag.status);
            const isFinal = activeStep === STATUS_STEPS.length - 1;
            const isUpdating = statusUpdating[bag.baggageId];
            const statusErr = statusErrors[bag.baggageId];

            return (
              <div key={bag.baggageId}
                className="bg-aeronavy-800/30 border border-aeronavy-800 rounded-3xl p-6 sm:p-8 space-y-6">

                {/* Bag header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-aeronavy-800/80">
                  <div className="flex items-center space-x-3">
                    <div className="bg-aeroblue/10 text-aeroblue p-3 rounded-2xl border border-aeroblue/20">
                      <BaggageClaim className="h-6 w-6" />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Tag Number</span>
                      <span className="font-mono text-base font-extrabold text-white">{bag.tagNumber}</span>
                      {isStaffOrAdmin && (
                        <span className="text-[10px] text-slate-500 font-mono block">ID: {bag.baggageId}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="bg-aeronavy-900/60 border border-aeronavy-800 px-4 py-2 rounded-xl flex items-center space-x-2 text-xs">
                      <Weight className="h-4 w-4 text-aeroblue" />
                      <span className="text-slate-400">Weight:</span>
                      <span className="text-white font-extrabold">{bag.weight} kg</span>
                    </div>

                    {/* Staff/Admin: advance status button */}
                    {isStaffOrAdmin && !isFinal && (
                      <button
                        onClick={() => handleAdvanceStatus(bag)}
                        disabled={isUpdating}
                        className="inline-flex items-center space-x-1.5 bg-amber-500/10 hover:bg-amber-500 border border-amber-500/30 text-amber-300 hover:text-aeronavy-950 font-bold text-xs px-3.5 py-2 rounded-xl transition-all duration-200 disabled:opacity-50"
                        title={`Advance to ${STATUS_LABELS[STATUS_STEPS[activeStep + 1]]}`}
                      >
                        {isUpdating
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <><span>→ {STATUS_LABELS[STATUS_STEPS[activeStep + 1]]}</span><ChevronRight className="h-3.5 w-3.5" /></>
                        }
                      </button>
                    )}
                    {isStaffOrAdmin && isFinal && (
                      <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 rounded-xl">
                        ✓ Complete
                      </span>
                    )}
                  </div>
                </div>

                {statusErr && (
                  <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-xs px-3 py-2 rounded-xl flex items-center space-x-2">
                    <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
                    <span>{statusErr}</span>
                  </div>
                )}

                {/* Progress stepper */}
                <div className="relative">
                  <div className="absolute top-4 left-4 right-4 h-0.5 bg-aeronavy-800 z-0 hidden md:block"></div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
                    {STATUS_STEPS.map((step, idx) => {
                      const isDone = idx <= activeStep;
                      const isCurrent = idx === activeStep;
                      return (
                        <div key={step} className="flex flex-col items-center text-center gap-2">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                            isDone
                              ? 'bg-aeroblue text-white border-aeroblue shadow-lg shadow-aeroblue/30'
                              : 'bg-aeronavy-900 text-slate-500 border-aeronavy-800'
                          }`}>
                            {isDone
                              ? <Check className="h-4 w-4 stroke-[3]" />
                              : <span className="text-xs font-black">{idx + 1}</span>
                            }
                          </div>
                          <div>
                            <span className={`text-[10px] font-extrabold uppercase tracking-wider block ${
                              isCurrent ? 'text-aeroblue' : isDone ? 'text-white' : 'text-slate-600'
                            }`}>{STATUS_LABELS[step]}</span>
                            <span className="text-[9px] text-slate-500">{STATUS_DESC[step]}</span>
                          </div>
                        </div>
                      );
                    })}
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
