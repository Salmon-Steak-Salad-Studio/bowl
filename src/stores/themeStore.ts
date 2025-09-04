import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark' | 'slack-dark' | 'slack-light';

interface ThemeColors {
  // Primary colors
  primary: string;
  primaryHover: string;
  primaryActive: string;
  
  // Background colors
  bgPrimary: string;
  bgSecondary: string;
  bgTertiary: string;
  bgTitlebar: string;
  bgHover: string;
  bgActive: string;
  
  // Text colors
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textMuted: string;
  
  // Border colors
  borderPrimary: string;
  borderSecondary: string;
  borderFocus: string;
  
  // Status colors
  success: string;
  warning: string;
  error: string;
  info: string;
  
  // Accent colors
  accent: string;
  accentHover: string;
  mention: string;
  link: string;
  
  // Special colors
  sidebar: string;
  sidebarHover: string;
  sidebarActive: string;
  sidebarText: string;
  sidebarTextActive: string;
  
  // Table specific
  tableHeader: string;
  tableRowHover: string;
  editedCell: string;
  newRow: string;
}

const themes: Record<ThemeMode, ThemeColors> = {
  'slack-dark': {
    // Primary colors
    primary: '#1d9bd1',
    primaryHover: '#1a8fc2',
    primaryActive: '#1681b0',
    
    // Background colors
    bgPrimary: '#1a1d21',
    bgSecondary: '#222529',
    bgTertiary: '#2c2f33',
    bgTitlebar: '#0e0d10',
    bgHover: 'rgba(255, 255, 255, 0.04)',
    bgActive: 'rgba(255, 255, 255, 0.08)',
    
    // Text colors
    textPrimary: '#d1d2d3',
    textSecondary: '#ababad',
    textTertiary: '#868688',
    textMuted: '#616061',
    
    // Border colors
    borderPrimary: 'rgba(255, 255, 255, 0.08)',
    borderSecondary: 'rgba(255, 255, 255, 0.04)',
    borderFocus: '#1d9bd1',
    
    // Status colors
    success: '#2ea664',
    warning: '#de9e31',
    error: '#e01e5a',
    info: '#1d9bd1',
    
    // Accent colors
    accent: '#e01e5a',
    accentHover: '#c9184a',
    mention: '#ecb22e',
    link: '#1d9bd1',
    
    // Special colors
    sidebar: '#19171d',
    sidebarHover: 'rgba(255, 255, 255, 0.04)',
    sidebarActive: '#1164a3',
    sidebarText: '#bcabbc',
    sidebarTextActive: '#ffffff',
    
    // Table specific
    tableHeader: '#222529',
    tableRowHover: 'rgba(255, 255, 255, 0.04)',
    editedCell: 'rgba(222, 158, 49, 0.15)',
    newRow: 'rgba(46, 166, 100, 0.15)',
  },
  
  'slack-light': {
    // Primary colors
    primary: '#1264a3',
    primaryHover: '#0d5d9e',
    primaryActive: '#0a4f87',
    
    // Background colors
    bgPrimary: '#ffffff',
    bgSecondary: '#f8f8f8',
    bgTertiary: '#f1f1f1',
    bgTitlebar: '#350d36',
    bgHover: 'rgba(0, 0, 0, 0.04)',
    bgActive: 'rgba(0, 0, 0, 0.08)',
    
    // Text colors
    textPrimary: '#1d1c1d',
    textSecondary: '#616061',
    textTertiary: '#868688',
    textMuted: '#a0a0a2',
    
    // Border colors
    borderPrimary: 'rgba(0, 0, 0, 0.08)',
    borderSecondary: 'rgba(0, 0, 0, 0.04)',
    borderFocus: '#1264a3',
    
    // Status colors
    success: '#2ea664',
    warning: '#de9e31',
    error: '#e01e5a',
    info: '#1264a3',
    
    // Accent colors
    accent: '#e01e5a',
    accentHover: '#c9184a',
    mention: '#ecb22e',
    link: '#1264a3',
    
    // Special colors
    sidebar: '#4a154b',
    sidebarHover: 'rgba(255, 255, 255, 0.1)',
    sidebarActive: 'rgba(255, 255, 255, 0.2)',
    sidebarText: '#ffffff',
    sidebarTextActive: '#ffffff',
    
    // Table specific
    tableHeader: '#f8f8f8',
    tableRowHover: 'rgba(0, 0, 0, 0.04)',
    editedCell: 'rgba(222, 158, 49, 0.2)',
    newRow: 'rgba(46, 166, 100, 0.2)',
  },
  
  'dark': {
    // Primary colors
    primary: '#5865f2',
    primaryHover: '#4752c4',
    primaryActive: '#3c45a5',
    
    // Background colors
    bgPrimary: '#1e1f22',
    bgSecondary: '#2b2d31',
    bgTertiary: '#313338',
    bgTitlebar: '#1e1f22',
    bgHover: 'rgba(79, 84, 92, 0.16)',
    bgActive: 'rgba(79, 84, 92, 0.32)',
    
    // Text colors
    textPrimary: '#f2f3f5',
    textSecondary: '#b5bac1',
    textTertiary: '#949ba4',
    textMuted: '#72767d',
    
    // Border colors
    borderPrimary: 'rgba(255, 255, 255, 0.06)',
    borderSecondary: 'rgba(255, 255, 255, 0.03)',
    borderFocus: '#5865f2',
    
    // Status colors
    success: '#43b581',
    warning: '#faa61a',
    error: '#ed4245',
    info: '#5865f2',
    
    // Accent colors
    accent: '#5865f2',
    accentHover: '#4752c4',
    mention: '#f0b232',
    link: '#00aff4',
    
    // Special colors
    sidebar: '#2b2d31',
    sidebarHover: 'rgba(79, 84, 92, 0.16)',
    sidebarActive: '#5865f2',
    sidebarText: '#b5bac1',
    sidebarTextActive: '#ffffff',
    
    // Table specific
    tableHeader: '#2b2d31',
    tableRowHover: 'rgba(79, 84, 92, 0.16)',
    editedCell: 'rgba(250, 166, 26, 0.1)',
    newRow: 'rgba(67, 181, 129, 0.1)',
  },
  
  'light': {
    // Primary colors
    primary: '#5865f2',
    primaryHover: '#4752c4',
    primaryActive: '#3c45a5',
    
    // Background colors
    bgPrimary: '#ffffff',
    bgSecondary: '#f2f3f5',
    bgTertiary: '#ebedef',
    bgTitlebar: '#ffffff',
    bgHover: 'rgba(0, 0, 0, 0.05)',
    bgActive: 'rgba(0, 0, 0, 0.1)',
    
    // Text colors
    textPrimary: '#060607',
    textSecondary: '#4e5058',
    textTertiary: '#6d6f78',
    textMuted: '#949ba4',
    
    // Border colors
    borderPrimary: 'rgba(0, 0, 0, 0.08)',
    borderSecondary: 'rgba(0, 0, 0, 0.04)',
    borderFocus: '#5865f2',
    
    // Status colors
    success: '#3ba55c',
    warning: '#faa61a',
    error: '#ed4245',
    info: '#5865f2',
    
    // Accent colors
    accent: '#5865f2',
    accentHover: '#4752c4',
    mention: '#f0b232',
    link: '#00aff4',
    
    // Special colors
    sidebar: '#f2f3f5',
    sidebarHover: 'rgba(0, 0, 0, 0.05)',
    sidebarActive: '#5865f2',
    sidebarText: '#4e5058',
    sidebarTextActive: '#060607',
    
    // Table specific
    tableHeader: '#f2f3f5',
    tableRowHover: 'rgba(0, 0, 0, 0.05)',
    editedCell: 'rgba(250, 166, 26, 0.15)',
    newRow: 'rgba(67, 181, 129, 0.15)',
  },
};

interface ThemeState {
  theme: ThemeMode;
  colors: ThemeColors;
  setTheme: (theme: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'slack-dark',
      colors: themes['slack-dark'],
      setTheme: (theme) => set({ 
        theme, 
        colors: themes[theme] 
      }),
    }),
    {
      name: 'bowl-theme',
    }
  )
);

// Helper function to apply theme to CSS variables
export const applyTheme = (colors: ThemeColors) => {
  const root = document.documentElement;
  
  Object.entries(colors).forEach(([key, value]) => {
    const cssVarName = `--${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`;
    root.style.setProperty(cssVarName, value);
  });
};

// Export hook for easy access
export const useTheme = () => {
  const { theme, colors, setTheme } = useThemeStore();
  
  return {
    theme,
    colors,
    setTheme,
    isSlackTheme: theme.startsWith('slack'),
    isDarkTheme: theme.includes('dark'),
  };
};