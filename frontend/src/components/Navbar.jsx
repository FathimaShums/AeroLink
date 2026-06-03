import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Plane, LogOut, User, Key, CheckSquare, BaggageClaim,
  PlusCircle, Shield, LayoutDashboard, Menu, X
} from 'lucide-react';

const ROLE_STYLES = {
  admin:     'bg-purple-500/15 text-purple-300 border-purple-500/30',
  staff:     'bg-amber-500/15 text-amber-300 border-amber-500/30',
  passenger: 'bg-aeroblue/10 text-aeroblue border-aeroblue/20',
};

/** Nav link style factory */
const navCls = (isActive, variant = 'blue') =>
  variant === 'amber'
    ? `px-3 py-2 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center space-x-1.5 ${
        isActive
          ? 'bg-amber-500 text-aeronavy-950 shadow-lg shadow-amber-500/20'
          : 'text-amber-300 hover:bg-amber-500/15 hover:text-amber-200 border border-amber-500/20'
      }`
    : `px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
        isActive
          ? 'bg-aeroblue text-white shadow-lg shadow-aeroblue/20'
          : 'text-slate-300 hover:bg-aeronavy-800 hover:text-white'
      }`;

export default function Navbar({ token, username, role, onLogout }) {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogoutClick = () => {
    onLogout();
    navigate('/login');
  };

  const isStaffOrAdmin = role === 'staff' || role === 'admin';
  const isPassenger = role === 'passenger';

  /* ── Nav link sets by role ── */
  const passengerLinks = [
    { to: '/flights',  label: 'Flights',     icon: <Plane className="h-4 w-4" /> },
    { to: '/bookings', label: 'My Bookings', icon: <Key className="h-4 w-4" /> },
    { to: '/checkin',  label: 'Check-in',    icon: <CheckSquare className="h-4 w-4" /> },
    { to: '/baggage',  label: 'Baggage',     icon: <BaggageClaim className="h-4 w-4" /> },
  ];

  const staffLinks = [
    { to: '/flights',       label: 'Flight Inventory', icon: <LayoutDashboard className="h-4 w-4" />, variant: 'blue' },
    { to: '/create-flight', label: 'Create Flight',    icon: <PlusCircle className="h-4 w-4" />,      variant: 'amber' },
    { to: '/checkin',       label: 'Check-in',         icon: <CheckSquare className="h-4 w-4" />,     variant: 'blue' },
    { to: '/baggage',       label: 'Baggage',          icon: <BaggageClaim className="h-4 w-4" />,    variant: 'blue' },
  ];

  const links = isStaffOrAdmin ? staffLinks : passengerLinks;

  return (
    <nav className="bg-aeronavy-900 border-b border-aeronavy-800 sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo */}
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2 text-white font-extrabold text-xl tracking-wider group">
              <div className="bg-aeroblue text-white p-2 rounded-lg transition-transform group-hover:rotate-12 duration-300">
                <Plane className="h-5 w-5 fill-current" />
              </div>
              <span className="bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
                AERO<span className="text-aeroblue">LINK</span>
              </span>
            </Link>
          </div>

          {/* Desktop Nav — role-specific */}
          {token && (
            <div className="hidden md:flex space-x-1 items-center">
              {links.map(({ to, label, icon, variant = 'blue' }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => navCls(isActive, variant)}
                >
                  {icon}
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          )}

          {/* Right: Role badge + user pill + mobile toggle */}
          <div className="flex items-center space-x-3">
            {token ? (
              <>
                {/* Role badge */}
                {role && (
                  <span className={`hidden sm:inline-flex items-center space-x-1.5 text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full border ${ROLE_STYLES[role] || ROLE_STYLES.passenger}`}>
                    <Shield className="h-3 w-3" />
                    <span>{role}</span>
                  </span>
                )}

                {/* User pill */}
                <div className="flex items-center space-x-2 bg-aeronavy-800/80 px-3 py-1.5 rounded-full border border-aeronavy-700/50">
                  <User className="h-4 w-4 text-aeroblue" />
                  <span className="text-slate-200 font-medium text-xs sm:text-sm">{username}</span>
                  <button
                    onClick={handleLogoutClick}
                    className="text-slate-400 hover:text-red-400 transition-colors duration-200 p-0.5"
                    title="Logout"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>

                {/* Mobile hamburger */}
                <button
                  className="md:hidden text-slate-400 hover:text-white transition-colors"
                  onClick={() => setMobileOpen(!mobileOpen)}
                >
                  {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="bg-aeroblue hover:bg-aeroblue-dark text-white font-semibold text-sm px-4 py-2 rounded-full transition-all duration-200 shadow-md hover:shadow-lg shadow-aeroblue/20"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Mobile dropdown menu — role-specific */}
        {token && mobileOpen && (
          <div className="md:hidden border-t border-aeronavy-800 py-3 space-y-1">
            {/* Role indicator strip */}
            <div className={`mx-1 mb-3 px-3 py-2 rounded-xl flex items-center space-x-2 text-xs font-bold uppercase tracking-wider border ${ROLE_STYLES[role] || ROLE_STYLES.passenger}`}>
              <Shield className="h-3.5 w-3.5" />
              <span>Signed in as {role}</span>
            </div>

            {links.map(({ to, label, icon, variant = 'blue' }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    variant === 'amber'
                      ? isActive
                        ? 'bg-amber-500 text-aeronavy-950 font-bold'
                        : 'text-amber-300 hover:bg-amber-500/10'
                      : isActive
                        ? 'bg-aeroblue text-white'
                        : 'text-slate-300 hover:bg-aeronavy-800'
                  }`
                }
              >
                {icon}
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
