import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { Client, Transaction, ToastMessage } from '../types';

interface AppContextType {
  clients: Client[];
  transactions: Transaction[];
  currentView: 'accountant' | 'client';
  activeClientId: string | null;
  activeInviteToken: string | null;
  toasts: ToastMessage[];
  isSidebarCollapsed: boolean;
  searchQuery: string;
  isLoading: boolean;
  setSearchQuery: (query: string) => void;
  setIsSidebarCollapsed: (collapsed: boolean) => void;
  setCurrentView: (view: 'accountant' | 'client') => void;
  setActiveClientId: (id: string | null) => void;
  setActiveInviteToken: (token: string | null) => void;
  showToast: (message: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;
  refreshData: () => Promise<void>;
  addClient: (name: string, businessName: string, email: string) => Promise<string>;
  addTransaction: (tx: Omit<Transaction, 'id' | 'clientName' | 'status'>) => Promise<void>;
  approveTransaction: (id: string) => Promise<void>;
  flagTransaction: (id: string) => Promise<void>;
  completeOnboarding: (token: string, tin: string, category: 'A' | 'B', name: string, businessName: string, email: string, avatar: string) => Promise<string>;
  updateClientProfile: (clientId: string, profile: { name?: string; businessName?: string; email?: string; avatar?: string }) => Promise<void>;
  uploadFileTransaction: (fileBlob: Blob, fileName: string, type: 'receipt' | 'voice' | 'mobile_payment') => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [clients, setClients] = useState<Client[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [currentView, setCurrentView] = useState<'accountant' | 'client'>('accountant');
  const [activeClientId, setActiveClientId] = useState<string | null>(null);
  const [activeInviteToken, setActiveInviteToken] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Fetch all clients and transactions from database
  const refreshData = useCallback(async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Clients
      const clientsRes = await fetch('/api/clients');
      if (clientsRes.ok) {
        const clientsData = await clientsRes.json();
        // Convert integer database IDs to string for UI compatibility
        const formattedClients = clientsData.map((c: any) => ({
          ...c,
          id: String(c.id),
          businessName: c.business_name,
          createdAt: c.created_at.split(' ')[0]
        }));
        setClients(formattedClients);
        
        // Auto-set first active client if none selected
        if (!activeClientId && formattedClients.length > 0) {
          const firstActive = formattedClients.find((c: any) => c.status === 'Active');
          if (firstActive) {
            setActiveClientId(firstActive.id);
          } else {
            setActiveClientId(formattedClients[0].id);
          }
        }
      }

      // 2. Fetch Transactions
      const txsRes = await fetch('/api/transactions');
      if (txsRes.ok) {
        const txsData = await txsRes.json();
        const formattedTxs = txsData.map((t: any) => ({
          ...t,
          id: String(t.id)
        }));
        setTransactions(formattedTxs);
      }
    } catch (err) {
      console.error('Failed to load system data:', err);
      showToast('Connection error. Failed to reach Python API.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [activeClientId, showToast]);

  // Load backend data on startup
  useEffect(() => {
    refreshData();
  }, []);

  const addClient = async (name: string, businessName: string, email: string): Promise<string> => {
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, businessName, email })
      });
      
      if (!res.ok) {
        throw new Error('Server error adding client');
      }
      
      const newClientData = await res.json();
      await refreshData();
      showToast(`Client "${name}" registered. Invite link generated!`, 'success');
      return newClientData.token;
    } catch (err) {
      console.error(err);
      showToast('Failed to generate invite. Server offline.', 'error');
      return '';
    }
  };

  const addTransaction = async (tx: Omit<Transaction, 'id' | 'clientName' | 'status'>) => {
    try {
      const res = await fetch('/api/entry/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: parseInt(tx.clientId),
          type: tx.type,
          amount: tx.amount,
          category: tx.category,
          description: tx.description,
          date: tx.date
        })
      });
      
      if (!res.ok) {
        throw new Error('Failed to save manual ledger transaction');
      }
      
      await refreshData();
      showToast('Transaction logged successfully in the ledger.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to log transaction. Server error.', 'error');
    }
  };

  const approveTransaction = async (id: string) => {
    try {
      const txId = parseInt(id.replace('tx_', ''));
      const res = await fetch(`/api/transactions/${txId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Approved' })
      });
      
      if (!res.ok) {
        throw new Error('Server error approving transaction');
      }
      
      await refreshData();
      showToast('Transaction approved.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to approve transaction.', 'error');
    }
  };

  const flagTransaction = async (id: string) => {
    try {
      const txId = parseInt(id.replace('tx_', ''));
      const res = await fetch(`/api/transactions/${txId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Flagged' })
      });
      
      if (!res.ok) {
        throw new Error('Server error flagging transaction');
      }
      
      await refreshData();
      showToast('Transaction flagged for review.', 'warning');
    } catch (err) {
      console.error(err);
      showToast('Failed to flag transaction.', 'error');
    }
  };

  const completeOnboarding = async (
    token: string,
    tin: string,
    category: 'A' | 'B',
    name: string,
    businessName: string,
    email: string,
    avatar: string
  ): Promise<string> => {
    try {
      const res = await fetch('/api/clients/onboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, tin, category, name, businessName, email, avatar })
      });
      
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Server onboarding failed');
      }
      
      const resData = await res.json();
      await refreshData();
      showToast('Onboarding completed successfully! Account status is now Active.', 'success');
      return String(resData.clientId);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Onboarding failed.', 'error');
      return '';
    }
  };

  const updateClientProfile = async (
    clientId: string,
    profile: { name?: string; businessName?: string; email?: string; avatar?: string }
  ) => {
    try {
      const res = await fetch(`/api/clients/${clientId}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile)
      });
      
      if (!res.ok) {
        throw new Error('Server error updating profile');
      }
      
      await refreshData();
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Failed to update profile.', 'error');
    }
  };

  const uploadFileTransaction = async (
    fileBlob: Blob,
    fileName: string,
    type: 'receipt' | 'voice' | 'mobile_payment'
  ) => {
    if (!activeClientId) {
      showToast('No active client session to attach upload.', 'error');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('clientId', activeClientId);

      let uploadUrl = '/api/entry/receipt';
      if (type === 'receipt') {
        formData.append('photo', fileBlob, fileName);
      } else if (type === 'voice') {
        uploadUrl = '/api/entry/voice';
        formData.append('audio', fileBlob, fileName);
      } else if (type === 'mobile_payment') {
        uploadUrl = '/api/entry/mobile-payment';
        formData.append('photo', fileBlob, fileName);
      }

      const res = await fetch(uploadUrl, {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        throw new Error('AI parse upload failed');
      }

      await refreshData();
      showToast(`AI successfully processed and saved ${type} upload.`, 'success');
    } catch (err) {
      console.error(err);
      showToast('AI service upload failed.', 'error');
    }
  };

  // Automatically dismiss toasts after 3 seconds
  useEffect(() => {
    if (toasts.length > 0) {
      const timer = setTimeout(() => {
        removeToast(toasts[0].id);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [toasts]);

  return (
    <AppContext.Provider
      value={{
        clients,
        transactions,
        currentView,
        activeClientId,
        activeInviteToken,
        toasts,
        isSidebarCollapsed,
        searchQuery,
        isLoading,
        setSearchQuery,
        setIsSidebarCollapsed,
        setCurrentView,
        setActiveClientId,
        setActiveInviteToken,
        showToast,
        removeToast,
        refreshData,
        addClient,
        addTransaction,
        approveTransaction,
        flagTransaction,
        completeOnboarding,
        updateClientProfile,
        uploadFileTransaction
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
