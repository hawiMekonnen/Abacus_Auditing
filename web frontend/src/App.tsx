import React, { useState } from 'react';
import { useApp } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ToastContainer } from './components/Toast';
import { Dashboard } from './views/accountant/Dashboard';
import { Clients } from './views/accountant/Clients';
import { Transactions } from './views/accountant/Transactions';
import { InviteLanding } from './views/client/InviteLanding';
import { ClientPortal } from './views/client/ClientPortal';
import { ArrowRight, Laptop, CheckCircle } from 'lucide-react';

function AppContent() {
  const {
    currentView,
    setCurrentView,
    activeClientId,
    setActiveClientId,
    activeInviteToken,
    setActiveInviteToken,
    clients,
    isSidebarCollapsed,
    showToast
  } = useApp();

  const [linkInput, setLinkInput] = useState('');

  const handleAccessPortal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;

    let token = linkInput.trim();
    if (token.includes('/invite/')) {
      token = token.split('/invite/').pop() || '';
    } else if (token.includes('token=')) {
      token = token.split('token=').pop() || '';
    }

    try {
      const res = await fetch(`/api/clients/by-token/${token}`);
      if (!res.ok) {
        showToast('Invalid invite link or token. Please verify.', 'error');
        return;
      }
      
      const client = await res.json();
      if (client.status === 'Invite Sent') {
        setActiveInviteToken(token);
        setActiveClientId(String(client.id));
      } else {
        setActiveClientId(String(client.id));
        setActiveInviteToken(null);
      }
      showToast(`Access granted! Welcome, ${client.business_name || client.name}!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Could not verify invite link. Server error.', 'error');
    }
  };

  const [activeSubView, setActiveSubView] = useState<string>('dashboard');

  // Find active client for portal view
  const currentClient = clients.find((c) => c.id === activeClientId) || clients[0];

  // Accountant View Render
  if (currentView === 'accountant') {
    return (
      <div className="min-h-screen bg-slate-50/50 flex">
        <Sidebar activeSubView={activeSubView} setActiveSubView={setActiveSubView} />
        
        <div
          className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ${
            isSidebarCollapsed ? 'pl-20' : 'pl-64'
          }`}
        >
          <Header />
          <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
            {activeSubView === 'dashboard' && <Dashboard setActiveSubView={setActiveSubView} />}
            {activeSubView === 'clients' && <Clients />}
            {activeSubView === 'transactions' && <Transactions />}
            {activeSubView === 'settings' && <MockSettings />}
          </main>
        </div>
      </div>
    );
  }

  // Client View Render
  // 1. If we have an active invite token and the client has not completed onboarding
  const matchingInviteClient = clients.find((c) => c.token === activeInviteToken);
  if (activeInviteToken && matchingInviteClient && matchingInviteClient.status === 'Invite Sent') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <div className="flex-1 flex items-center justify-center py-12">
          <InviteLanding
            onSuccess={(clientId) => {
              setActiveClientId(clientId);
              setActiveInviteToken(null);
            }}
          />
        </div>
        <footer className="py-4 text-center text-xs text-slate-400 bg-white border-t border-slate-100 flex justify-center gap-4 items-center">
          <span>LedgerAI System Prototype</span>
          <button
            onClick={() => {
              setActiveInviteToken(null);
              setCurrentView('accountant');
            }}
            className="text-indigo-600 font-bold hover:underline"
          >
            Return to Accountant Dashboard
          </button>
        </footer>
      </div>
    );
  }

  // 2. If client onboarding is done or we chose a client to view
  if (activeClientId && currentClient.status === 'Active') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <div className="flex-1 p-4">
          <ClientPortal
            clientId={activeClientId}
            onBackToAccountant={() => {
              setCurrentView('accountant');
            }}
          />
        </div>
        <footer className="py-4 text-center text-xs text-slate-400 bg-white border-t border-slate-100 flex justify-center gap-4 items-center mt-12">
          <span>LedgerAI System Prototype</span>
          <button
            onClick={() => setCurrentView('accountant')}
            className="text-indigo-600 font-bold hover:underline"
          >
            Return to Accountant Dashboard
          </button>
        </footer>
      </div>
    );
  }

  // 3. Fallback: Client Portal link entry screen
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white p-8 border border-slate-100 rounded-3xl shadow-xl space-y-6 animate-scale-in">
          
          <div className="flex justify-between items-center pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="bg-emerald-600 p-2 rounded-xl text-white">
                <Laptop className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-800">Client Portal Entry</h2>
            </div>
            <button
              onClick={() => setCurrentView('accountant')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors"
            >
              Go to Accountant View
            </button>
          </div>

          <div className="text-center space-y-2 py-2">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Access Restricted</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Client access is by invitation only. Please paste the unique link or token provided by your accountant to log in securely.
            </p>
          </div>

          <form onSubmit={handleAccessPortal} className="space-y-4">
            <div>
              <label htmlFor="inviteLink" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Invite Link or Token
              </label>
              <input
                id="inviteLink"
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="Paste token_xxxx or invite URL..."
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500 transition-colors font-mono"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/10 active:scale-[0.98] transition-all"
            >
              Access Portal
            </button>
          </form>

          {/* Sandbox Drawer Helper (Collapsible) */}
          <div className="border-t border-slate-100 pt-4">
            <details className="group">
              <summary className="text-[10px] uppercase font-bold text-slate-400 tracking-wider cursor-pointer list-none flex justify-between items-center select-none hover:text-slate-600">
                <span>Demo Sandbox Simulator</span>
                <span className="text-xs transition-transform group-open:rotate-180">▼</span>
              </summary>
              <div className="mt-4 space-y-4 text-xs animate-scale-in">
                <p className="text-[10px] text-slate-400 bg-slate-50 p-2.5 rounded-xl border border-slate-200/50">
                  Select a client token to auto-populate the field, or quick-enter a client's workspace portal directly.
                </p>
                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Simulate Registered Client Portal</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {clients
                      .filter((c) => c.status === 'Active')
                      .map((client) => (
                        <button
                          key={client.id}
                          onClick={() => {
                            setActiveClientId(client.id);
                            setActiveInviteToken(null);
                          }}
                          className="p-3 border border-slate-100 rounded-xl hover:border-emerald-500 hover:bg-emerald-50/10 text-left flex justify-between items-center group transition-all"
                        >
                          <div className="flex items-center gap-2">
                            <img src={client.avatar} alt="" className="w-6 h-6 rounded-full" />
                            <div>
                              <h4 className="font-bold text-slate-800 text-[11px] group-hover:text-emerald-700 transition-colors">
                                {client.businessName}
                              </h4>
                              <p className="text-[9px] text-slate-400">TIN: {client.tin} | Category {client.category}</p>
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                        </button>
                      ))}
                  </div>

                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Simulate Invite Links</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {clients
                      .filter((c) => c.status === 'Invite Sent')
                      .map((client) => (
                        <button
                          key={client.id}
                          onClick={() => {
                            setLinkInput(client.token);
                          }}
                          className="p-3 border border-slate-100 rounded-xl hover:border-indigo-500 hover:bg-indigo-50/10 text-left flex justify-between items-center group transition-all"
                        >
                          <div className="flex items-center gap-2">
                            <img src={client.avatar} alt="" className="w-6 h-6 rounded-full" />
                            <div>
                              <h4 className="font-bold text-slate-800 text-[11px] group-hover:text-indigo-700 transition-colors">
                                {client.name} (Invite Link)
                              </h4>
                              <p className="text-[9px] text-slate-400 font-mono">Token: {client.token}</p>
                            </div>
                          </div>
                          <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">Use Token</span>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            </details>
          </div>

        </div>
      </main>
      <footer className="py-4 text-center text-xs text-slate-400 bg-white border-t border-slate-100">
        LedgerAI System Prototype
      </footer>
    </div>
  );
}

// Mock Settings View
function MockSettings() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Settings</h1>
        <p className="text-slate-500 text-sm mt-1">Configure your accounting profile and notification routes.</p>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm max-w-2xl space-y-6">
        <div className="space-y-4">
          <h3 className="font-semibold text-slate-800 text-sm border-b border-slate-100 pb-2">Firm Preferences</h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Accounting Standard</label>
              <select className="w-full text-xs px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-700">
                <option>IFRS (Ethiopia Standard)</option>
                <option>GAAP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Reporting Currency</label>
              <select className="w-full text-xs px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-700">
                <option>ETB - Ethiopian Birr</option>
                <option>USD - US Dollar</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="font-semibold text-slate-800 text-sm border-b border-slate-100 pb-2">Auto-Categorization Rules</h3>
          <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100 flex gap-3 text-xs text-indigo-900">
            <CheckCircle className="w-5 h-5 text-indigo-600 flex-shrink-0" />
            <div>
              <span className="font-bold">AI Helper Active</span>
              <p className="text-indigo-800 mt-0.5">
                OCR and voice note inputs will be parsed automatically. Transactions with &gt; 90% confidence will bypass review queue.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <React.StrictMode>
      <AppContent />
      <ToastContainer />
    </React.StrictMode>
  );
}
