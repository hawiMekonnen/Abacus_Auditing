import React, { useState, useEffect } from 'react';
import { ArrowUpRight, ArrowDownRight, Plus, Camera, Mic, Image, Save, ArrowLeft, Loader2, Sparkles, ReceiptText, User, Building, Mail, Settings, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ClientPortalProps {
  clientId: string;
  onBackToAccountant: () => void;
}

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=80&h=80&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=80&h=80&fit=crop&crop=face'
];

export const ClientPortal: React.FC<ClientPortalProps> = ({ clientId, onBackToAccountant }) => {
  const { clients, transactions, addTransaction, updateClientProfile, uploadFileTransaction, showToast } = useApp();

  // Find active client
  const client = clients.find((c) => c.id === clientId) || clients[0];

  // Tab State
  const [activeTab, setActiveTab] = useState<'workspace' | 'profile'>('workspace');

  // Profile Form State
  const [pName, setPName] = useState('');
  const [pBusinessName, setPBusinessName] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pAvatar, setPAvatar] = useState(AVATAR_PRESETS[0]);

  // Sync profile form when client loads
  useEffect(() => {
    if (client) {
      setPName(client.name || '');
      setPBusinessName(client.businessName || '');
      setPEmail(client.email || '');
      setPAvatar(client.avatar || AVATAR_PRESETS[0]);
    }
  }, [client]);

  // Client transactions
  const clientTransactions = transactions.filter((t) => t.clientId === client.id);

  // Stats
  const incomeVal = clientTransactions
    .filter((t) => t.type === 'income')
    .reduce((acc, curr) => acc + curr.amount, 0);
  const expenseVal = clientTransactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, curr) => acc + curr.amount, 0);
  const profitVal = incomeVal - expenseVal;

  // New Transaction Form State
  const [entryMethod, setEntryMethod] = useState<'manual' | 'receipt' | 'voice' | 'mobile_payment'>('manual');
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Inventory/COGS');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  // Simulated AI Scanner State
  const [isScanning, setIsScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState('');

  const resetForm = () => {
    setAmount('');
    setDescription('');
    setDate(new Date().toISOString().split('T')[0]);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !description || !date) return;

    addTransaction({
      clientId: client.id,
      type: txType,
      amount: parseFloat(amount),
      category,
      description,
      date,
      source: 'manual'
    });
    resetForm();
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName || !pBusinessName || !pEmail) {
      showToast('Please complete all contact details', 'error');
      return;
    }

    await updateClientProfile(client.id, {
      name: pName,
      businessName: pBusinessName,
      email: pEmail,
      avatar: pAvatar
    });
  };

  // Simulate receipt scanning
  const simulateReceiptScan = () => {
    setIsScanning(true);
    setScanMessage('Uploading photo to AI Service...');
    
    setTimeout(() => {
      setScanMessage('Extracting text and itemizing fields...');
      setTimeout(async () => {
        const blob = new Blob(["mock-receipt-data"], { type: "image/jpeg" });
        await uploadFileTransaction(blob, "receipt_photo.jpg", "receipt");
        setIsScanning(false);
        setEntryMethod('manual');
      }, 1500);
    }, 1500);
  };

  // Simulate mobile payment screenshot extraction
  const simulateMobilePaymentScan = () => {
    setIsScanning(true);
    setScanMessage('Scanning Telebirr payment receipt...');
    
    setTimeout(() => {
      setScanMessage('Validating transaction ID and vendor...');
      setTimeout(async () => {
        const blob = new Blob(["mock-screenshot-data"], { type: "image/jpeg" });
        await uploadFileTransaction(blob, "telebirr_screenshot.png", "mobile_payment");
        setIsScanning(false);
        setEntryMethod('manual');
      }, 1500);
    }, 1500);
  };

  // Simulate voice note recording
  const simulateVoiceRecording = () => {
    setIsScanning(true);
    setScanMessage('Recording voice note (Listening...)');
    
    setTimeout(() => {
      setScanMessage('Transcribing speech-to-text...');
      setTimeout(() => {
        setScanMessage('AI parsing: "Spent 450 ETB for office supplies today"');
        setTimeout(async () => {
          const blob = new Blob(["mock-audio-data"], { type: "audio/wav" });
          await uploadFileTransaction(blob, "voice_recording.wav", "voice");
          setIsScanning(false);
          setEntryMethod('manual');
        }, 1500);
      }, 1500);
    }, 1500);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-6 px-4">
      {/* Top controls */}
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToAccountant}
            className="flex items-center gap-1 text-slate-500 hover:text-slate-700 font-semibold text-xs border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Accountant
          </button>
          <span className="h-5 w-px bg-slate-200" />
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-xs text-slate-500 font-medium">Interactive Portal Preview</span>
          </div>
        </div>
      </div>

      {/* Header Info */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 md:p-8 rounded-3xl text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent pointer-events-none" />
        <div className="flex items-center gap-4">
          <img
            src={client.avatar || pAvatar}
            alt=""
            className="w-16 h-16 rounded-full border-2 border-slate-700 object-cover bg-slate-800 flex-shrink-0"
          />
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="bg-emerald-500/20 px-2.5 py-0.5 rounded-full text-emerald-400 text-[10px] font-bold uppercase tracking-wider border border-emerald-500/10">
                Active Client
              </div>
              <span className="text-xs text-slate-400">Ethiopian Tax Cat. {client.category}</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight">{client.businessName}</h1>
            <p className="text-xs text-slate-400 mt-1">
              Owner: <span className="font-semibold text-slate-200">{client.name}</span> | TIN: <span className="font-mono text-emerald-400 font-bold">{client.tin || 'Not Registered'}</span>
            </p>
          </div>
        </div>

        <div className="flex gap-4 md:gap-8 bg-slate-800/40 backdrop-blur-sm p-4 rounded-2xl border border-slate-700/50 w-full md:w-auto justify-around">
          <div className="text-center md:text-left">
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">Income</span>
            <span className="text-md font-bold text-emerald-400">+{incomeVal.toLocaleString()} ETB</span>
          </div>
          <div className="w-px bg-slate-700" />
          <div className="text-center md:text-left">
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">Expenses</span>
            <span className="text-md font-bold text-rose-400">-{expenseVal.toLocaleString()} ETB</span>
          </div>
          <div className="w-px bg-slate-700" />
          <div className="text-center md:text-left">
            <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">Taxable Profit</span>
            <span className={`text-md font-bold ${profitVal >= 0 ? 'text-indigo-300' : 'text-rose-400'}`}>
              {profitVal.toLocaleString()} ETB
            </span>
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveTab('workspace')}
          className={`pb-2.5 font-bold text-sm transition-all relative ${
            activeTab === 'workspace'
              ? 'text-indigo-600 border-b-2 border-indigo-600'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          Bookkeeping Workspace
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`pb-2.5 font-bold text-sm transition-all relative ${
            activeTab === 'profile'
              ? 'text-indigo-600 border-b-2 border-indigo-600'
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          Profile Settings
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'workspace' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Log Transaction Column */}
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                  <Plus className="w-4.5 h-4.5 text-emerald-600" />
                  Log Transaction
                </h3>
                <span className="text-[9px] font-bold text-slate-400 bg-slate-50 px-2 py-0.5 rounded uppercase tracking-wider">
                  Proto-AI Engine
                </span>
              </div>

              {/* Entry Method Selector */}
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/50">
                <button
                  type="button"
                  onClick={() => setEntryMethod('manual')}
                  className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                    entryMethod === 'manual'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  Manual
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEntryMethod('receipt');
                    simulateReceiptScan();
                  }}
                  className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                    entryMethod === 'receipt'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5 text-indigo-500" />
                  Receipt
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEntryMethod('voice');
                    simulateVoiceRecording();
                  }}
                  className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                    entryMethod === 'voice'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5 text-violet-500 animate-pulse" />
                  Voice
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEntryMethod('mobile_payment');
                    simulateMobilePaymentScan();
                  }}
                  className={`py-2 px-1 rounded-lg text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                    entryMethod === 'mobile_payment'
                      ? 'bg-white text-slate-800 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <Image className="w-3.5 h-3.5 text-cyan-500" />
                  Payment
                </button>
              </div>

              {/* Simulated Scanning Loader */}
              {isScanning ? (
                <div className="py-12 flex flex-col items-center justify-center text-center gap-3 bg-slate-50 border border-slate-100 rounded-2xl animate-pulse">
                  <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
                  <div>
                    <p className="text-xs font-bold text-slate-700 flex items-center justify-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-bounce" />
                      AI Assistant Running
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1 max-w-[180px] leading-relaxed">
                      {scanMessage}
                    </p>
                  </div>
                </div>
              ) : (
                /* Transaction Form */
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  {/* Type Selection */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Flow Type
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTxType('expense')}
                        className={`py-2 border rounded-xl font-semibold text-xs flex items-center justify-center gap-1 transition-all ${
                          txType === 'expense'
                            ? 'border-rose-500 bg-rose-50/50 text-rose-700 ring-1 ring-rose-500'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <ArrowDownRight className="w-4.5 h-4.5" />
                        Expense
                      </button>
                      <button
                        type="button"
                        onClick={() => setTxType('income')}
                        className={`py-2 border rounded-xl font-semibold text-xs flex items-center justify-center gap-1 transition-all ${
                          txType === 'income'
                            ? 'border-emerald-500 bg-emerald-50/50 text-emerald-700 ring-1 ring-emerald-500'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <ArrowUpRight className="w-4.5 h-4.5" />
                        Income
                      </button>
                    </div>
                  </div>

                  {/* Amount */}
                  <div>
                    <label htmlFor="amount" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Amount (ETB)
                    </label>
                    <input
                      id="amount"
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500 font-bold"
                      required
                    />
                  </div>

                  {/* Category */}
                  <div>
                    <label htmlFor="category" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Category
                    </label>
                    <select
                      id="category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                    >
                      {txType === 'expense' ? (
                        <>
                          <option value="Inventory/COGS">Inventory / COGS</option>
                          <option value="Rent">Rent</option>
                          <option value="Utilities">Utilities & Bills</option>
                          <option value="Salaries">Staff Salaries</option>
                          <option value="Office Supplies">Office Supplies</option>
                          <option value="Logistics">Logistics & Fuel</option>
                          <option value="Other">Other Expenses</option>
                        </>
                      ) : (
                        <>
                          <option value="Sales">Sales Revenue</option>
                          <option value="Mobile Payment">Mobile Payment Received</option>
                          <option value="Service Fee">Service Revenue</option>
                          <option value="Other Income">Other Income</option>
                        </>
                      )}
                    </select>
                  </div>

                  {/* Description */}
                  <div>
                    <label htmlFor="description" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Description
                    </label>
                    <textarea
                      id="description"
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe transaction details..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>

                  {/* Date */}
                  <div>
                    <label htmlFor="txDate" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Transaction Date
                    </label>
                    <input
                      id="txDate"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>

                  {/* Submit button */}
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                  >
                    <Save className="w-4 h-4" />
                    Log Transaction
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Transaction History Column */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden h-full">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-1.5">
                <ReceiptText className="w-5 h-5 text-slate-400" />
                <h3 className="font-bold text-slate-800 text-sm">Transaction Ledger</h3>
              </div>

              <div className="overflow-x-auto">
                {clientTransactions.length > 0 ? (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/50 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                        <th className="px-6 py-3.5">Date</th>
                        <th className="px-6 py-3.5">Description</th>
                        <th className="px-6 py-3.5">Amount</th>
                        <th className="px-6 py-3.5">Category</th>
                        <th className="px-6 py-3.5">Source</th>
                        <th className="px-6 py-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {clientTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 text-slate-400 font-medium">{tx.date}</td>
                          <td className="px-6 py-4 text-slate-700 font-semibold max-w-[200px] truncate" title={tx.description}>
                            {tx.description}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {tx.type === 'income' ? '+' : '-'} {tx.amount.toLocaleString()} ETB
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200/50">
                              {tx.category}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="px-1.5 py-0.5 bg-slate-50 text-slate-500 rounded text-[9px] uppercase font-bold tracking-wider">
                              {tx.source.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                tx.status === 'Approved'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                  : tx.status === 'Flagged'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-100'
                                  : 'bg-amber-50 text-amber-700 border border-amber-100'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="px-6 py-16 text-center text-slate-400">
                    No transactions logged yet. Use the left panel to submit files or manually write transactions!
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Profile Settings Tab */
        <div className="bg-white p-6 md:p-8 rounded-2xl border border-slate-100 shadow-sm max-w-2xl animate-scale-in">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-100 mb-6">
            <Settings className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-800 text-base">Profile Settings</h3>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-6">
            {/* Preset Avatar Selection */}
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3">
                Change Profile Avatar
              </label>
              <div className="flex gap-3 items-center">
                {AVATAR_PRESETS.map((presetUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPAvatar(presetUrl)}
                    className={`relative rounded-full transition-all border-2 overflow-hidden ${
                      pAvatar === presetUrl
                        ? 'border-indigo-600 scale-110 shadow-md ring-2 ring-indigo-500/10'
                        : 'border-transparent opacity-60 hover:opacity-100 hover:scale-105'
                    }`}
                  >
                    <img src={presetUrl} alt="" className="w-12 h-12 object-cover" />
                    {pAvatar === presetUrl && (
                      <div className="absolute inset-0 bg-indigo-600/10 flex items-center justify-center text-white">
                        <Check className="w-4 h-4" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Owner Name */}
              <div>
                <label htmlFor="ownerNameInput" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Owner Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    id="ownerNameInput"
                    type="text"
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Owner's Name"
                    className="w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>
              </div>

              {/* Business Name */}
              <div>
                <label htmlFor="bizNameInput" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Business Name
                </label>
                <div className="relative">
                  <Building className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    id="bizNameInput"
                    type="text"
                    value={pBusinessName}
                    onChange={(e) => setPBusinessName(e.target.value)}
                    placeholder="Business Name"
                    className="w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500 font-semibold"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Email Address */}
            <div>
              <label htmlFor="emailInput" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  id="emailInput"
                  type="email"
                  value={pEmail}
                  onChange={(e) => setPEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            {/* Read-only Tax Metadata */}
            <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200/50 rounded-2xl text-xs">
              <div>
                <span className="font-semibold text-slate-500">Ethiopian TIN:</span>
                <span className="ml-2 font-mono font-bold text-slate-800">{client.tin || 'Unassigned'}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">Tax Category:</span>
                <span className="ml-2 font-bold px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-md text-[10px]">
                  Category {client.category}
                </span>
              </div>
            </div>

            {/* Submit */}
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 shadow-lg shadow-indigo-600/10 active:scale-[0.98] transition-all"
              >
                <Save className="w-4 h-4" />
                Save Profile Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
