import React from 'react';
import { Users, Clock, ArrowUpRight, ArrowDownRight, CreditCard, ChevronRight, Landmark, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatCard } from '../../components/StatCard';

interface DashboardProps {
  setActiveSubView: (view: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ setActiveSubView }) => {
  const { clients, transactions, approveTransaction, flagTransaction } = useApp();

  // Calculations
  const activeClientsCount = clients.filter((c) => c.status === 'Active').length;
  const pendingInvitesCount = clients.filter((c) => c.status === 'Invite Sent').length;
  
  const totalVolume = transactions.reduce((acc, curr) => acc + curr.amount, 0);
  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((acc, curr) => acc + curr.amount, 0);
  const totalExpenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, curr) => acc + curr.amount, 0);

  // Recent transactions (up to 4)
  const recentTransactions = transactions.slice(0, 4);

  // Group by category for visual graph
  const categories = transactions.reduce((acc, curr) => {
    acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
    return acc;
  }, {} as Record<string, number>);

  const sortedCategories = Object.entries(categories)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Overview</h1>
          <p className="text-slate-500 text-sm mt-1">Here is what is happening across your client portfolios today.</p>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl transition-all shadow-sm active:scale-[0.98]"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Overview
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <StatCard
          title="Total Active Clients"
          value={activeClientsCount}
          icon={Users}
          description="Clients actively reporting ledger activity"
          color="indigo"
        />
        <StatCard
          title="Pending Onboardings"
          value={pendingInvitesCount}
          icon={Clock}
          description="Sent invites waiting for registration"
          color="amber"
        />
        <StatCard
          title="Total Volume Processed"
          value={`${totalVolume.toLocaleString()} ETB`}
          icon={Landmark}
          description="Cumulative transaction value tracked"
          color="emerald"
        />
      </div>

      {/* Visual Chart & Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Income vs Expense visual card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm lg:col-span-2 space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-slate-800 text-sm">Volume Distribution</h3>
            <span className="text-[11px] font-semibold text-slate-400 bg-slate-50 px-2.5 py-1 rounded-lg">Month-to-Date</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-emerald-50/30 border border-emerald-100/50 p-4 rounded-xl flex items-center gap-3">
              <div className="p-2 bg-emerald-500 rounded-lg text-white">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-medium uppercase">Gross Income</p>
                <p className="text-lg font-bold text-slate-800">{totalIncome.toLocaleString()} ETB</p>
              </div>
            </div>

            <div className="bg-rose-50/30 border border-rose-100/50 p-4 rounded-xl flex items-center gap-3">
              <div className="p-2 bg-rose-500 rounded-lg text-white">
                <ArrowDownRight className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-medium uppercase">Gross Expenses</p>
                <p className="text-lg font-bold text-slate-800">{totalExpenses.toLocaleString()} ETB</p>
              </div>
            </div>
          </div>

          {/* Visual Percentage Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-500 font-medium">
              <span>Income ({Math.round((totalIncome / (totalVolume || 1)) * 100)}%)</span>
              <span>Expenses ({Math.round((totalExpenses / (totalVolume || 1)) * 100)}%)</span>
            </div>
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
              <div
                className="bg-emerald-500 h-full transition-all duration-500"
                style={{ width: `${(totalIncome / (totalVolume || 1)) * 100}%` }}
              />
              <div
                className="bg-rose-500 h-full transition-all duration-500"
                style={{ width: `${(totalExpenses / (totalVolume || 1)) * 100}%` }}
              />
            </div>
          </div>

          {/* Top Categories Progress */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Volume by Category</h4>
            <div className="space-y-2.5">
              {sortedCategories.map(([cat, amt]) => {
                const percent = Math.round((amt / (totalVolume || 1)) * 100);
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-slate-600">
                      <span>{cat}</span>
                      <span>{amt.toLocaleString()} ETB ({percent}%)</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-50 rounded-full overflow-hidden">
                      <div className="bg-indigo-500 h-full" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Panel / Recent clients onboarding */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-slate-800 text-sm">Quick Actions</h3>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => setActiveSubView('clients')}
                className="w-full text-left p-3 border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/10 rounded-xl transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg group-hover:bg-indigo-100">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Add New Client</p>
                    <p className="text-[10px] text-slate-400">Generate client portal links</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                onClick={() => setActiveSubView('transactions')}
                className="w-full text-left p-3 border border-slate-100 hover:border-emerald-100 hover:bg-emerald-50/10 rounded-xl transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg group-hover:bg-emerald-100">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Review Transactions</p>
                    <p className="text-[10px] text-slate-400">Approve or flag client feeds</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          <div className="mt-6 p-4 bg-indigo-900 text-white rounded-xl space-y-2 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-800/40 rounded-full translate-x-4 -translate-y-4" />
            <h4 className="text-xs font-semibold">Simulate Client View</h4>
            <p className="text-[10px] text-indigo-200">
              Switch views in the top-right header to impersonate clients and upload receipts.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Transactions Feed */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-semibold text-slate-800 text-sm">Recent Activity</h3>
          <button
            onClick={() => setActiveSubView('transactions')}
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:underline flex items-center gap-0.5"
          >
            View all transactions
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                <th className="px-6 py-3">Client</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Description</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Category</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recentTransactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 font-semibold text-slate-700">{tx.clientName}</td>
                  <td className="px-6 py-4 text-slate-400">{tx.date}</td>
                  <td className="px-6 py-4 font-medium text-slate-600 truncate max-w-[200px]">{tx.description}</td>
                  <td className="px-6 py-4 font-bold text-slate-800">
                    <span className={tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}>
                      {tx.type === 'income' ? '+' : '-'} {tx.amount.toLocaleString()} ETB
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                      {tx.category}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        tx.status === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : tx.status === 'Flagged'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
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
                          className="px-2 py-1 rounded bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-[10px] transition-colors"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => flagTransaction(tx.id)}
                          className="px-2 py-1 rounded bg-rose-500 hover:bg-rose-600 text-white font-semibold text-[10px] transition-colors"
                        >
                          Flag
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Reviewed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
