import { create } from 'zustand';

export type RightPanelView = 'table' | 'dashboard';

interface RightPanelState {
  view: RightPanelView;
  selectedTable: string | null;
  selectedSchema: string | undefined;
  setView: (view: RightPanelView) => void;
  showTable: (tableName: string, schema?: string) => void;
  showDashboard: () => void;
  reset: () => void;
}

export const useRightPanelStore = create<RightPanelState>((set) => ({
  view: 'table',
  selectedTable: null,
  selectedSchema: undefined,
  
  setView: (view) => set({ view }),
  
  showTable: (tableName, schema) => set({
    view: 'table',
    selectedTable: tableName,
    selectedSchema: schema,
  }),
  
  showDashboard: () => set({
    view: 'dashboard',
  }),
  
  reset: () => set({
    view: 'table',
    selectedTable: null,
    selectedSchema: undefined,
  }),
}));