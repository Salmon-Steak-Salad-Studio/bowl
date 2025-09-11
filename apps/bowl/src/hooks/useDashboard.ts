import { useCallback } from 'react';

export interface DashboardState {
  isOpen: boolean;
  selectedTable: string | null;
}

// Global state for dashboard navigation
let dashboardListeners: ((state: DashboardState) => void)[] = [];
let currentDashboardState: DashboardState = {
  isOpen: false,
  selectedTable: null,
};

const notifyListeners = (state: DashboardState) => {
  currentDashboardState = state;
  dashboardListeners.forEach(listener => listener(state));
};

export const useDashboard = () => {
  const openDashboard = useCallback(() => {
    notifyListeners({
      isOpen: true,
      selectedTable: null,
    });
  }, []);

  const closeDashboard = useCallback(() => {
    notifyListeners({
      isOpen: false,
      selectedTable: currentDashboardState.selectedTable,
    });
  }, []);

  const toggleDashboard = useCallback(() => {
    notifyListeners({
      isOpen: !currentDashboardState.isOpen,
      selectedTable: currentDashboardState.selectedTable,
    });
  }, []);

  const setSelectedTable = useCallback((tableName: string | null) => {
    notifyListeners({
      ...currentDashboardState,
      selectedTable: tableName,
    });
  }, []);

  return {
    openDashboard,
    closeDashboard,
    toggleDashboard,
    setSelectedTable,
    isOpen: currentDashboardState.isOpen,
    selectedTable: currentDashboardState.selectedTable,
  };
};

export const subscribeToDashboard = (listener: (state: DashboardState) => void) => {
  dashboardListeners.push(listener);
  return () => {
    dashboardListeners = dashboardListeners.filter(l => l !== listener);
  };
};

export const getDashboardState = () => currentDashboardState;