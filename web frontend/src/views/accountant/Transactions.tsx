import React, { useState } from 'react';
import { Check, Flag, Filter, ArrowUpRight, ArrowDownRight, Calendar, HelpCircle, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const Transactions: React.FC = () => {
  const {
    transactions,
    clients,
    approveTransaction,
    flagTransaction,
    searchQuery
  } = useApp();

  // Filters State
  const [selectedClientId, setSelectedClientId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<'all' | 'income' | 'expense'>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Clear filters
  const resetFilters = () => {
    setSelectedClientId('all');
    setSelectedType('all');
    setStartDate('');
    setEndDate('');
  };

  // Filter application
  const filteredTransactions = transactions.filter((tx) => {
    // 1. Search Query (filters description, category, client name)
    const matchesSearch =
      searchQuery === '' ||
      tx.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.clientName.toLowerCase().includes(searchQuery.toLowerCase());

    // 2. Client filter
    const matchesClient = selectedClientId === 'all' || tx.clientId === selectedClientId;

    // 3. Type filter
    const matchesType = selectedType === 'all' || tx.type === selectedType;

    // 4. Date filters
    const matchesStartDate = !startDate || tx.date >= startDate;
    const matchesEndDate = !endDate || tx.date <= endDate;

    return matchesSearch && matchesClient && matchesType && matchesStartDate && matchesEndDate;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Transactions</h1>
          <p className="text-slate-500 text-sm mt-1">Review, approve, and categorise your clients' submitted activities.</p>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl transition-all shadow-sm active:scale-[0.98]"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Ledger
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-slate-700 font-semibold text-xs border-b border-slate-50 pb-2">
          <Filter className="w-4 h-4 text-indigo-600" />
          Filter Feed
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Client Filter */}
          <div>
            <label htmlFor="filterClient" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
              Client
            </label>
            <select
              id="filterClient"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Clients</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.businessName})
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <label htmlFor="filterType" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
              Transaction Type
            </label>
            <select
              id="filterType"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as any)}
              className="w-full text-xs px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Types</option>
              <option value="income">Income (Cash-in)</option>
              <option value="expense">Expense (Cash-out)</option>
            </select>
          </div>

          {/* Start Date */}
          <div>
            <label htmlFor="startDate" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
              Start Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* End Date */}
          <div>
            <label htmlFor="endDate" className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
              End Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
              <input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Clear filter buttons */}
        {(selectedClientId !== 'all' || selectedType !== 'all' || startDate !== '' || endDate !== '') && (
          <div className="flex justify-end pt-1">
            <button
              onClick={resetFilters}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100/70 px-3 py-1.5 rounded-lg transition-colors"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Live Transaction Feed Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {filteredTransactions.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                  <th className="px-6 py-3.5">Client</th>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-6 py-3.5">Description</th>
                  <th className="px-6 py-3.5">Amount</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Source</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Review Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTransactions.map((tx) => {
                  let badgeColor = 'bg-slate-100 text-slate-700';
                  if (tx.source === 'receipt') badgeColor = 'bg-indigo-50 text-indigo-700 border border-indigo-100';
                  else if (tx.source === 'voice') badgeColor = 'bg-violet-50 text-violet-700 border border-violet-100';
                  else if (tx.source === 'mobile_payment') badgeColor = 'bg-cyan-50 text-cyan-700 border border-cyan-100';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-semibold text-slate-800">{tx.clientName}</td>
                      <td className="px-6 py-4 text-slate-400 font-medium">{tx.date}</td>
                      <td className="px-6 py-4 text-slate-600 font-medium max-w-[240px] truncate" title={tx.description}>
                        {tx.description}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 font-bold">
                          {tx.type === 'income' ? (
                            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                          )}
                          <span className={tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}>
                            {tx.amount.toLocaleString()} ETB
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200/50">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${badgeColor}`}>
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
                      <td className="px-6 py-4 text-right">
                        {tx.status === 'Pending Review' ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => approveTransaction(tx.id)}
                              className="p-1 rounded bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-[10px] flex items-center gap-0.5 px-2 py-1 transition-colors"
                              title="Approve Transaction"
                            >
                              <Check className="w-3 h-3" />
                              Approve
                            </button>
                            <button
                              onClick={() => flagTransaction(tx.id)}
                              className="p-1 rounded bg-rose-500 hover:bg-rose-600 text-white font-semibold text-[10px] flex items-center gap-0.5 px-2 py-1 transition-colors"
                              title="Flag Transaction"
                            >
                              <Flag className="w-3 h-3" />
                              Flag
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">No action needed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="px-6 py-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
              <HelpCircle className="w-8 h-8 text-slate-300" />
              <p>No transactions found matching the selected filters.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
