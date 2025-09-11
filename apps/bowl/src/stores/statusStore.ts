import { create } from 'zustand';

interface StatusState {
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  setStatus: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  clearStatus: () => void;
}

export const useStatusStore = create<StatusState>((set) => ({
  message: 'Ready',
  type: 'info',
  setStatus: (message, type = 'info') => set({ message, type }),
  clearStatus: () => set({ message: 'Ready', type: 'info' }),
}));

// Convenience hook for setting status
export const useStatus = () => {
  const setStatus = useStatusStore(state => state.setStatus);
  
  return {
    setInfo: (message: string) => setStatus(message, 'info'),
    setSuccess: (message: string) => setStatus(message, 'success'),
    setWarning: (message: string) => setStatus(message, 'warning'),
    setError: (message: string) => setStatus(message, 'error'),
    clear: () => setStatus('Ready', 'info'),
  };
};