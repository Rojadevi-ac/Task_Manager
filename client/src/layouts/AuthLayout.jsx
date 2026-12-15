import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export const AuthLayout = () => {
  const { isAuthenticated } = useAuthStore();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#f8fafc] dark:bg-[#0b132b] p-4 select-none relative overflow-hidden transition-colors duration-200">
      {/* Decorative visual flow background curves */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40 dark:opacity-20" xmlns="http://www.w3.org/2000/svg">
        <path d="M0,160 C320,300 420,0 740,120 C1060,240 1200,60 1440,100" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" className="text-blue-300 dark:text-blue-900" />
        <path d="M0,480 C360,320 600,600 900,420 C1200,240 1320,500 1440,460" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-indigo-200 dark:text-indigo-950" />
      </svg>

      {/* Decorative accent dots */}
      <div className="absolute top-24 left-1/4 w-3 h-3 rounded-full bg-amber-400 opacity-60 pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-2 h-2 rounded-full bg-blue-500 opacity-60 pointer-events-none" />
      <div className="absolute bottom-20 left-1/3 w-3 h-3 rounded-full bg-emerald-400 opacity-50 pointer-events-none" />

      {/* Auth Card Container */}
      <div className="w-full max-w-md bg-white dark:bg-[#162032] border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-xl p-8 z-10">
        <Outlet />
      </div>
    </div>
  );
};
