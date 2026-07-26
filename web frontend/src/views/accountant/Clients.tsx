import React, { useState } from 'react';
import { UserPlus, Copy, Check, ExternalLink, Mail, Building2, Send, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../../components/Modal';

export const Clients: React.FC = () => {
  const { clients, addClient, searchQuery, showToast, setCurrentView, setActiveInviteToken } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Form State
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  
  // Result State
  const [generatedLink, setGeneratedLink] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !businessName || !email) {
      showToast('Please fill out all fields', 'error');
      return;
    }

    const token = addClient(name, businessName, email);
    // Simulate domain URL
    const url = `${window.location.origin}/invite/${token}`;
    setGeneratedLink(url);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedLink);
    setIsCopied(true);
    showToast('Invite link copied to clipboard!', 'success');
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    // Reset states
    setName('');
    setBusinessName('');
    setEmail('');
    setGeneratedLink('');
  };

  // Filter clients based on search query
  const filteredClients = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.businessName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSimulateInvite = (token: string) => {
    setActiveInviteToken(token);
    setCurrentView('client');
  };

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Clients</h1>
          <p className="text-slate-500 text-sm mt-1">Manage and onboard your clients to your digital ledger system.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/10 hover:shadow-indigo-600/20 active:scale-[0.98] transition-all"
        >
          <UserPlus className="w-4 h-4" />
          Add New Client
        </button>
      </div>

      {/* Clients Roster Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {filteredClients.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                  <th className="px-6 py-3.5">Client Details</th>
                  <th className="px-6 py-3.5">Business Name</th>
                  <th className="px-6 py-3.5">Email</th>
                  <th className="px-6 py-3.5">TIN & Tax Cat.</th>
                  <th className="px-6 py-3.5">Joined Date</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={client.avatar}
                          alt={client.name}
                          className="w-8.5 h-8.5 rounded-full border border-slate-200 object-cover bg-slate-50 flex-shrink-0"
                        />
                        <div>
                          <div className="font-semibold text-slate-800">{client.name}</div>
                          <span className="text-[9px] text-slate-400">ID: {client.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600 font-medium">{client.businessName}</td>
                    <td className="px-6 py-4 text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        {client.email}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      {client.status === 'Active' ? (
                        <div>
                          <span className="font-medium text-slate-700">TIN:</span> {client.tin}
                          <span className="ml-2 font-bold px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-md text-[9px]">
                            Cat {client.category}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Not set</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-400">{client.createdAt}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          client.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : 'bg-amber-50 text-amber-700 border border-amber-100'
                        }`}
                      >
                        {client.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {client.status === 'Invite Sent' ? (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => {
                              const url = `${window.location.origin}/invite/${client.token}`;
                              navigator.clipboard.writeText(url);
                              showToast('Invite link copied!', 'success');
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-colors"
                            title="Copy link again"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleSimulateInvite(client.token)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 text-indigo-600 font-bold hover:bg-indigo-100 transition-colors"
                          >
                            Simulate Invite
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-emerald-600 font-semibold">Active Client</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="px-6 py-16 text-center text-slate-400">
              No clients found matching "{searchQuery}"
            </div>
          )}
        </div>
      </div>

      {/* Add Client & Invite Modal */}
      <Modal isOpen={isModalOpen} onClose={handleClose} title="Add New Client">
        {!generatedLink ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="clientName" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Client / Owner Name
              </label>
              <input
                id="clientName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ato Kebede"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                required
              />
            </div>

            <div>
              <label htmlFor="businessName" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Business Name
              </label>
              <div className="relative">
                <Building2 className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  id="businessName"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., Kebede Mini-Mart"
                  className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-600 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g., kebede@mart.com"
                  className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                  required
                />
              </div>
            </div>

            <div className="pt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 border border-slate-200 text-slate-500 text-xs font-bold rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-lg shadow-indigo-600/10 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Generate Invite Link
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl flex gap-3 text-emerald-800 text-xs">
              <Check className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <div>
                <span className="font-bold">Client Generated Successfully!</span>
                <p className="text-emerald-700 mt-1">
                  Copy the active invite link below and send it to the client to begin onboarding.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Active Invite Link
              </label>
              <div className="flex items-center gap-2 bg-slate-50 p-2.5 border border-slate-200 rounded-xl">
                <code className="text-xs text-slate-600 font-mono select-all flex-1 truncate">
                  {generatedLink}
                </code>
                <button
                  onClick={handleCopy}
                  className={`p-1.5 rounded-lg transition-all ${
                    isCopied
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-500 hover:text-slate-700'
                  }`}
                  title="Copy to clipboard"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="pt-4 flex justify-between gap-3">
              <button
                onClick={() => {
                  const token = generatedLink.split('/').pop() || '';
                  handleSimulateInvite(token);
                  handleClose();
                }}
                className="px-4 py-2 text-indigo-600 text-xs font-bold bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Simulate Client Onboarding
              </button>
              <button
                onClick={handleClose}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-colors"
              >
                Close & View Table
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
