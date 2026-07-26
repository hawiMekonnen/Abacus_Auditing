import React, { useState } from 'react';
import { Bell, Search, ChevronDown, Monitor, UserCheck, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Header: React.FC = () => {
  const { currentView, setCurrentView, searchQuery, setSearchQuery, clients } = useApp();

  const [activeAccountant, setActiveAccountant] = useState({
    name: 'Malkam Tesfaye',
    role: 'Senior Partner',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=80&h=80&fit=crop&crop=face'
  });

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const mockAccountants = [
    { name: 'Malkam Tesfaye', role: 'Senior Partner', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=80&h=80&fit=crop&crop=face' },
    { name: 'Bekele Zewdu', role: 'Staff Accountant', avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=80&h=80&fit=crop&crop=face' }
  ];

  const pendingInvites = clients.filter(c => c.status === 'Invite Sent').length;

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6 sticky top-0 z-20">
      {/* Search Bar */}
      <div className="w-96 relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-4.5 w-4.5 text-text-subtle" />
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search clients, transactions, categories..."
          className="w-full pl-10 pr-4 py-2 border border-border rounded-xl text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-colors bg-surface"
        />
      </div>

      {/* Action Center */}
      <div className="flex items-center gap-4">
        {/* Dual View Switcher */}
        <div className="flex bg-surface p-1 rounded-xl items-center mr-2 border border-border">
          <button
            onClick={() => setCurrentView('accountant')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              currentView === 'accountant'
                ? 'bg-brand-700 text-white shadow-[var(--shadow-card)]'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Accountant View
          </button>
          <button
            onClick={() => setCurrentView('client')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              currentView === 'client'
                ? 'bg-brand-700 text-white shadow-[var(--shadow-card)]'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            Client Portal Preview
          </button>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 text-text-muted hover:text-text-primary hover:bg-surface rounded-xl transition-all relative"
          >
            <Bell className="w-5 h-5" />
            {pendingInvites > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-warning text-white rounded-full flex items-center justify-center text-[9px] font-bold border border-white">
                {pendingInvites}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-card border border-border rounded-2xl shadow-[var(--shadow-elevated)] py-2 z-50 animate-scale-in">
              <div className="px-4 py-2 border-b border-border font-bold text-sm text-text-primary flex justify-between">
                <span>Alerts & Notifications</span>
                <span className="text-warning font-semibold text-[11px] bg-warning-soft px-2 py-0.5 rounded-md">
                  {pendingInvites} Actionable
                </span>
              </div>
              <div className="max-h-60 overflow-y-auto">
                {pendingInvites > 0 ? (
                  clients.filter((c) => c.status === 'Invite Sent').map((c) => (
                    <div key={c.id} className="px-4 py-3 hover:bg-surface border-b border-border/50 flex gap-3 text-xs">
                      <div className="w-8 h-8 rounded-full bg-warning-soft flex items-center justify-center text-warning flex-shrink-0 mt-0.5">
                        <ShieldAlert className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-text-primary">Invite Pending</p>
                        <p className="text-text-muted mt-0.5">
                          <span className="font-medium text-text-primary">{c.name}</span> has not onboarded yet. Token: <code className="bg-surface px-1 rounded">{c.token}</code>
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="px-4 py-8 text-center text-text-subtle text-xs">
                    All caught up! No pending client onboardings.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className="flex items-center gap-2 hover:bg-surface p-1.5 rounded-xl transition-all"
          >
            <img src={activeAccountant.avatar} alt={activeAccountant.name} className="w-8 h-8 rounded-full border border-border" />
            <div className="text-left hidden md:block">
              <p className="text-xs font-semibold text-text-primary leading-3">{activeAccountant.name}</p>
              <span className="text-[10px] text-text-subtle">{activeAccountant.role}</span>
            </div>
            <ChevronDown className="w-4 h-4 text-text-subtle hidden md:block" />
          </button>

          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-card border border-border rounded-2xl shadow-[var(--shadow-elevated)] py-2 z-50 animate-scale-in">
              <div className="px-4 py-1.5 border-b border-border text-[10px] uppercase font-bold tracking-wider text-text-subtle">
                Switch Accountant Profile
              </div>
              {mockAccountants.map((acc, index) => (
                <button
                  key={index}
                  onClick={() => { setActiveAccountant(acc); setIsProfileOpen(false); }}
                  className={`w-full text-left px-4 py-2.5 hover:bg-surface flex items-center gap-3 transition-colors ${
                    activeAccountant.name === acc.name ? 'bg-brand-500/5' : ''
                  }`}
                >
                  <img src={acc.avatar} alt={acc.name} className="w-8 h-8 rounded-full" />
                  <div>
                    <p className="text-xs font-semibold text-text-primary">{acc.name}</p>
                    <p className="text-[10px] text-text-subtle">{acc.role}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};