import React from 'react';
import { BarChart3, Users, CreditCard, Settings, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from './Logo';

interface SidebarProps {
  activeSubView: string;
  setActiveSubView: (view: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeSubView, setActiveSubView }) => {
  const { isSidebarCollapsed, setIsSidebarCollapsed } = useApp();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: CreditCard },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside
      className={`fixed top-0 left-0 h-screen bg-brand-900 border-r border-brand-800/60 text-slate-300 flex flex-col z-30 transition-all duration-300 ${
        isSidebarCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center px-5 border-b border-white/10">
        <Logo collapsed={isSidebarCollapsed} variant="light" />
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSubView === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveSubView(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all font-medium text-sm group ${
                isActive
                  ? 'bg-brand-600 text-white shadow-[var(--shadow-card)]'
                  : 'hover:bg-white/5 hover:text-white text-slate-400'
              }`}
            >
              <Icon
                className={`w-5 h-5 flex-shrink-0 transition-transform ${
                  isActive ? 'text-accent-400 scale-110' : 'group-hover:scale-110'
                }`}
              />
              {!isSidebarCollapsed && (
                <span className="whitespace-nowrap truncate">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Collapse Toggle Footer */}
      <div className="p-3 border-t border-white/10 flex justify-end">
        <button
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isSidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
};