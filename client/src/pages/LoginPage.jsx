import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { useToast } from '../components/ui/Toast';
import { Eye, EyeOff, Lock, Mail, CheckSquare, ShieldCheck } from 'lucide-react';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const { setAuth } = useAuthStore();
  const navigate = useNavigate();
  const toast = useToast();

  const handleLogin = async (e, customEmail = null, customPassword = null) => {
    if (e && e.preventDefault) e.preventDefault();
    setError('');
    setIsLoading(true);

    const targetEmail = (customEmail || email).trim().toLowerCase();
    const targetPassword = customPassword || password;

    try {
      const res = await api.post('/auth/login', { email: targetEmail, password: targetPassword });
      const { user, accessToken, refreshToken, activeWorkspace } = res.data.data;

      setAuth({ user, accessToken, refreshToken, activeWorkspace });
      toast.success(`Welcome back, ${user.name}!`);
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid email or password. Please try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickViewerLogin = () => {
    setEmail('viewer@tasks.com');
    setPassword('Password@123');
    handleLogin(null, 'viewer@tasks.com', 'Password@123');
  };

  return (
    <div className="space-y-4">
      {/* Brand Header */}
      <div className="text-center flex flex-col items-center">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
            <CheckSquare className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            TaskManager
          </span>
        </div>
        <h2 className="text-xs font-medium text-slate-500 dark:text-slate-400 max-w-xs mt-1">
          Work shouldn't feel chaotic.<br />Let's get things flowing.
        </h2>

        {/* Cute Mascot Line Art Illustration */}
        <div className="my-2.5">
          <svg className="w-20 h-16 text-slate-700 dark:text-slate-200" viewBox="0 0 100 80" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Soft cloud / cup base */}
            <path d="M25,65 Q35,70 50,70 Q65,70 75,65 Q80,50 78,40 Q75,35 68,35 Q60,35 50,37 Q40,35 32,35 Q25,35 22,40 Q20,50 25,65 Z" fill="#eff6ff" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            {/* Cute cat head */}
            <path d="M35,42 Q30,28 35,24 Q40,28 44,36 Q56,36 60,24 Q65,28 60,42 Q65,52 50,52 Q35,52 35,42 Z" fill="#ffffff" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            {/* Cat ears inner */}
            <path d="M36,29 Q34,26 36,25 Q38,27 39,31" stroke="#f43f5e" strokeWidth="1.5" />
            <path d="M59,29 Q61,26 59,25 Q57,27 56,31" stroke="#f43f5e" strokeWidth="1.5" />
            {/* Cat eyes & nose */}
            <circle cx="43" cy="40" r="1.5" fill="currentColor" />
            <circle cx="53" cy="40" r="1.5" fill="currentColor" />
            <ellipse cx="48" cy="43" rx="1.5" ry="1" fill="#f43f5e" />
            <path d="M48,44 Q46,47 44,46 M48,44 Q50,47 52,46" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            {/* Plant leaf in background */}
            <path d="M68,35 Q76,20 80,18 Q82,26 74,36" fill="#10b981" stroke="#059669" strokeWidth="1.5" />
            <path d="M72,28 Q68,26 65,28" stroke="#059669" strokeWidth="1" />
          </svg>
        </div>
      </div>

      {error && (
        <div className="p-2.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-300 text-center">
          {error}
        </div>
      )}

      {/* Read-Only Demo Access Banner */}
      <div className="p-3 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-blue-900 dark:text-blue-200">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Read-Only Viewer Mode</span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-200/60 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 font-bold">
            Demo
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-blue-700 dark:text-blue-300 font-mono">
          <span>viewer@tasks.com</span>
          <span>Password@123</span>
        </div>
        <button
          type="button"
          onClick={handleQuickViewerLogin}
          disabled={isLoading}
          className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Sign In as Viewer (Read-Only)</span>
        </button>
      </div>

      <div className="relative flex items-center justify-center my-2">
        <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
        <span className="bg-white dark:bg-[#162032] px-2.5 text-[11px] text-slate-400 uppercase tracking-wider font-medium shrink-0">
          or sign in with email
        </span>
      </div>

      <form onSubmit={handleLogin} className="space-y-3">
        {/* Email Address */}
        <div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Mail className="w-4 h-4" />
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full h-10 pl-9 pr-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-sans"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Lock className="w-4 h-4" />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full h-10 pl-9 pr-10 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-sans"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors focus:outline-none"
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Remember me */}
        <div className="flex items-center justify-between text-xs pt-1">
          <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
            />
            <span>Remember me</span>
          </label>
        </div>

        {/* Sign In Button */}
        <button
          type="submit"
          disabled={isLoading || !email || !password}
          className="w-full h-10 mt-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-md shadow-blue-500/10 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
        >
          {isLoading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </div>
  );
};
