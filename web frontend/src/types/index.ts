export interface Client {
  id: string;
  name: string;
  businessName: string;
  email: string;
  status: 'Invite Sent' | 'Active';
  token: string;
  tin: string;
  category: 'A' | 'B';
  avatar: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  clientId: string;
  clientName: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  date: string;
  status: 'Pending Review' | 'Approved' | 'Flagged';
  source: 'manual' | 'receipt' | 'voice' | 'mobile_payment';
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}
