import React, { useState } from 'react';
import { login, register } from '../api/auth';
import { Mail, Lock, User, Plane, ArrowRight } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

export default function LoginPage({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('passenger'); // Default role
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (isRegister) {
        await register(username, password, role);
        setSuccessMsg('Registration successful! Please sign in.');
        setIsRegister(false);
        setPassword('');
      } else {
        const response = await login(username, password);
        onLoginSuccess(response.data.token, response.data.username, response.data.role);
      }
    } catch (err) {
      setError(err.message || 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 sm:px-6 lg:px-8 py-12 relative overflow-hidden bg-gradient-to-b from-aeronavy-900 to-aeronavy-950">
      {/* Background Decorative Blur Circles */}
      <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-aeroblue/10 rounded-full filter blur-[100px] animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-blue-500/10 rounded-full filter blur-[100px] animate-pulse delay-700"></div>

      <div className="w-full max-w-md z-10">
        <div className="bg-aeronavy-800/40 backdrop-blur-xl border border-aeronavy-700/60 rounded-3xl p-8 shadow-2xl">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex bg-aeroblue/10 text-aeroblue p-3.5 rounded-2xl mb-4 border border-aeroblue/20 shadow-inner">
              <Plane className="h-7 w-7 rotate-45" />
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-white font-sans">
              {isRegister ? 'Join AeroLink' : 'Welcome back'}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {isRegister ? 'Create an account to book premium flights' : 'Access your global flight orchestrator'}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-sm px-4 py-3 rounded-xl flex items-center space-x-2">
                <span className="font-semibold">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-sm px-4 py-3 rounded-xl flex items-center space-x-2">
                <span className="font-semibold">✅</span>
                <span>{successMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Username</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <User className="h-5 w-5" />
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. pilot_jones"
                  className="block w-full pl-11 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-aeroblue/50 focus:border-aeroblue transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Lock className="h-5 w-5" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-11 pr-4 py-3.5 bg-aeronavy-900/60 border border-aeronavy-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-aeroblue/50 focus:border-aeroblue transition-all"
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Account Type / Role</label>
                <div className="grid grid-cols-3 gap-3">
                  {['passenger', 'staff', 'admin'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
                        role === r
                          ? 'bg-aeroblue text-white border-aeroblue shadow-lg shadow-aeroblue/20'
                          : 'bg-aeronavy-900/40 text-slate-400 border-aeronavy-700/50 hover:bg-aeronavy-800'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center bg-aeroblue hover:bg-aeroblue-dark text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-200 hover:shadow-xl shadow-aeroblue/20 focus:outline-none disabled:opacity-50"
            >
              {loading ? (
                <LoadingSpinner />
              ) : (
                <span className="flex items-center space-x-2">
                  <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </button>
          </form>

          {/* Form Toggle */}
          <div className="mt-8 text-center border-t border-aeronavy-700/30 pt-6">
            <button
              onClick={() => {
                setIsRegister(!isRegister);
                setError('');
                setSuccessMsg('');
              }}
              className="text-sm font-semibold text-aeroblue hover:text-aeroblue-light transition-colors"
            >
              {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
