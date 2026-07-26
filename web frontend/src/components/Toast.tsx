import React from 'react';
import { CheckCircle, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full">
      {toasts.map((toast) => {
        let Icon = Info;
        let bgClass = 'bg-blue-50 text-blue-800 border-blue-200';
        let iconClass = 'text-blue-500';

        if (toast.type === 'success') {
          Icon = CheckCircle;
          bgClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
          iconClass = 'text-emerald-500';
        } else if (toast.type === 'warning') {
          Icon = AlertTriangle;
          bgClass = 'bg-amber-50 text-amber-800 border-amber-200';
          iconClass = 'text-amber-500';
        } else if (toast.type === 'error') {
          Icon = XCircle;
          bgClass = 'bg-rose-50 text-rose-800 border-rose-200';
          iconClass = 'text-rose-500';
        }

        return (
          <div
            key={toast.id}
            className={`flex items-start p-4 border rounded-xl shadow-lg transition-all duration-300 transform translate-y-0 animate-fade-in-up ${bgClass}`}
          >
            <div className="flex-shrink-0 mr-3">
              <Icon className={`w-5 h-5 ${iconClass}`} />
            </div>
            <div className="flex-1 text-sm font-medium pr-2">{toast.message}</div>
            <button
              onClick={() => removeToast(toast.id)}
              className="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
