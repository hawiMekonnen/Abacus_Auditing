import React, { useState, useEffect } from 'react';
import { Landmark, ArrowRight, ShieldCheck, CheckCircle2, User, Building, Mail } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface InviteLandingProps {
  onSuccess: (clientId: string) => void;
}

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=80&h=80&fit=crop&crop=face'
];

export const InviteLanding: React.FC<InviteLandingProps> = ({ onSuccess }) => {
  const { clients, activeInviteToken, completeOnboarding, showToast } = useApp();

  // Find client matching activeInviteToken
  const client = clients.find((c) => c.token === activeInviteToken) || clients[2]; // Fallback to seed client

  // Editable Form State
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [avatar, setAvatar] = useState(AVATAR_PRESETS[0]);
  const [tin, setTin] = useState('');
  const [category, setCategory] = useState<'A' | 'B'>('A');
  const [step, setStep] = useState<1 | 2>(1);

  // Sync state with loaded client details
  useEffect(() => {
    if (client) {
      setName(client.name || '');
      setBusinessName(client.businessName || '');
      setEmail(client.email || '');
      setAvatar(client.avatar || AVATAR_PRESETS[0]);
    }
  }, [client]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name || !businessName || !email) {
      showToast('Please fill out all contact fields', 'error');
      return;
    }

    if (tin.length !== 10 || !/^\d+$/.test(tin)) {
      showToast('Ethiopian TIN must be exactly 10 digits', 'error');
      return;
    }

    const registeredId = await completeOnboarding(client.token, tin, category, name, businessName, email, avatar);
    if (registeredId) {
      setStep(2);
    }
  };

  const handleEnterPortal = () => {
    onSuccess(client.id);
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 bg-slate-50/50">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden p-8 space-y-6 animate-scale-in">
        {/* Brand */}
        <div className="flex items-center gap-2.5 justify-center">
          <div className="bg-emerald-600 p-2.5 rounded-2xl text-white">
            <Landmark className="w-6 h-6" />
          </div>
          <span className="font-extrabold text-slate-800 text-xl tracking-wide">
            Ledger<span className="text-emerald-600">AI</span> Client Portal
          </span>
        </div>

        {step === 1 ? (
          <>
            {/* Header info */}
            <div className="text-center space-y-2">
              <h2 className="text-lg font-bold text-slate-800">Complete Your Registration</h2>
              <p className="text-xs text-slate-500">
                Configure your public business profile and enter your tax registration metadata.
              </p>
            </div>

            <form onSubmit={handleRegister} className="space-y-4">
              {/* Profile Avatar Selection */}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2">
                  Select Profile Avatar
                </label>
                <div className="flex justify-between items-center gap-2">
                  {AVATAR_PRESETS.map((presetUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAvatar(presetUrl)}
                      className={`relative rounded-full transition-all border-2 overflow-hidden ${
                        avatar === presetUrl
                          ? 'border-emerald-500 scale-110 shadow-md ring-2 ring-emerald-500/10'
                          : 'border-transparent opacity-60 hover:opacity-100 hover:scale-105'
                      }`}
                    >
                      <img src={presetUrl} alt={`Preset ${idx + 1}`} className="w-10 h-10 object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Owner Name */}
              <div>
                <label htmlFor="ownerName" className="block text-xs font-semibold text-slate-600 mb-1">
                  Owner Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    id="ownerName"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Owner's Full Name"
                    className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              {/* Business Name */}
              <div>
                <label htmlFor="bizName" className="block text-xs font-semibold text-slate-600 mb-1">
                  Business Name
                </label>
                <div className="relative">
                  <Building className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    id="bizName"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Business Name"
                    className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500 font-bold"
                    required
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label htmlFor="bizEmail" className="block text-xs font-semibold text-slate-600 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    id="bizEmail"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Contact Email"
                    className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              {/* TIN Field */}
              <div>
                <label htmlFor="tin" className="block text-xs font-semibold text-slate-600 mb-1 flex justify-between">
                  <span>Ethiopian TIN (Tax ID Number)</span>
                  <span className="text-slate-400 text-[10px]">10 Digits</span>
                </label>
                <input
                  id="tin"
                  type="text"
                  maxLength={10}
                  value={tin}
                  onChange={(e) => setTin(e.target.value)}
                  placeholder="e.g., 0012345678"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500 font-mono tracking-widest text-center"
                  required
                />
              </div>

              {/* Tax Category Field */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Tax Category
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCategory('A')}
                    className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      category === 'A'
                        ? 'border-emerald-500 bg-emerald-50/30 text-emerald-950 shadow-sm ring-1 ring-emerald-500'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-bold text-xs uppercase">Category A</span>
                    <span className="text-[9px] text-slate-400 mt-1 leading-normal">Net profit basis, requires invoices & audit records</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCategory('B')}
                    className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      category === 'B'
                        ? 'border-emerald-500 bg-emerald-50/30 text-emerald-950 shadow-sm ring-1 ring-emerald-500'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-bold text-xs uppercase">Category B</span>
                    <span className="text-[9px] text-slate-400 mt-1 leading-normal">Presumptive tax basis, flat percentage of sales</span>
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/10 active:scale-[0.98] transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                Complete Onboarding
              </button>
            </form>
          </>
        ) : (
          <div className="text-center space-y-6 py-4 animate-scale-in">
            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 mx-auto border border-emerald-100">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-lg font-bold text-slate-800">Onboarding Complete!</h2>
              <p className="text-xs text-slate-500">
                Your business <strong className="text-slate-700">{businessName}</strong> has been registered with TIN <strong className="text-slate-700">{tin}</strong>.
              </p>
            </div>

            <button
              onClick={handleEnterPortal}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all"
            >
              Enter Client Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
