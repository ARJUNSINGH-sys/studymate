import React from 'react';
import { Sparkles, LayoutDashboard, Clock, RotateCcw, User } from 'lucide-react';
import { motion } from 'framer-motion';

interface NavbarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, setCurrentView }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'time-scheduler', label: 'Time Scheduler', icon: Clock },
    { id: 'revision', label: 'Revision Queue', icon: RotateCcw },
  ];

  return (
    <header className="sticky top-0 z-50 bg-slate-950/80 backdrop-blur-xl border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div 
          onClick={() => setCurrentView('dashboard')}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center font-extrabold text-white text-lg shadow-lg shadow-indigo-500/30 group-hover:scale-105 transition-transform">
            S
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-extrabold text-white tracking-tight">StudyMate</span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-400" /> AI LMS
            </span>
          </div>
        </div>

        {/* Animated Nav Tabs */}
        <nav className="flex items-center gap-1 bg-slate-900/60 p-1 rounded-xl border border-white/10">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentView(item.id)}
                className={`relative px-4 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/30"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* User Pill */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 border-l border-white/10 pl-4">
          <User className="w-3.5 h-3.5 text-slate-500" />
          <span>User:</span>
          <code className="font-mono bg-slate-900 text-emerald-400 px-2 py-1 rounded border border-emerald-500/30">
            local_admin
          </code>
        </div>
      </div>
    </header>
  );
};
