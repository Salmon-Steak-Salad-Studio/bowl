import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark' | 'modern-dark' | 'modern-light';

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
  'modern-dark': {
    // Primary colors - GitKraken inspired teal/cyan
    primary: '#00d4aa',
    primaryHover: '#00b394',
    primaryActive: '#009c81',
    
    // Background colors - Deep dark with subtle depth
    bgPrimary: '#0d1117',
    bgSecondary: '#161b22',
    bgTertiary: '#1c2128',
    bgTitlebar: '#010409',
    bgHover: 'rgba(110, 118, 129, 0.1)',
    bgActive: 'rgba(110, 118, 129, 0.2)',
    
    // Text colors - High contrast for readability
    textPrimary: '#e6edf3',
    textSecondary: '#8b949e',
    textTertiary: '#6e7681',
    textMuted: '#484f58',
    
    // Border colors - Subtle boundaries
    borderPrimary: 'rgba(48, 54, 61, 0.6)',
    borderSecondary: 'rgba(48, 54, 61, 0.3)',
    borderFocus: '#00d4aa',
    
    // Status colors - Vibrant and clear
    success: '#3fb950',
    warning: '#d29922',
    error: '#f85149',
    info: '#58a6ff',
    
    // Accent colors
    accent: '#bc6ff1',
    accentHover: '#a254db',
    mention: '#f0c674',
    link: '#58a6ff',
    
    // Special colors
    sidebar: '#010409',
    sidebarHover: 'rgba(110, 118, 129, 0.1)',
    sidebarActive: '#00d4aa',
    sidebarText: '#8b949e',
    sidebarTextActive: '#e6edf3',
    
    // Table specific
    tableHeader: '#161b22',
    tableRowHover: 'rgba(110, 118, 129, 0.1)',
    editedCell: 'rgba(210, 153, 34, 0.2)',
    newRow: 'rgba(63, 185, 80, 0.2)',
  },
  
  'modern-light': {
    // Primary colors - GitKraken teal for light theme
    primary: '#00b48a',
    primaryHover: '#009c77',
    primaryActive: '#008566',
    
    // Background colors - Clean whites
    bgPrimary: '#ffffff',
    bgSecondary: '#f6f8fa',
    bgTertiary: '#f0f2f5',
    bgTitlebar: '#ffffff',
    bgHover: 'rgba(0, 0, 0, 0.04)',
    bgActive: 'rgba(0, 0, 0, 0.08)',
    
    // Text colors - Dark and readable
    textPrimary: '#24292f',
    textSecondary: '#57606a',
    textTertiary: '#6e7781',
    textMuted: '#8c959f',
    
    // Border colors - Light boundaries
    borderPrimary: 'rgba(31, 35, 40, 0.15)',
    borderSecondary: 'rgba(31, 35, 40, 0.08)',
    borderFocus: '#00b48a',
    
    // Status colors - Bright and friendly
    success: '#1a7f37',
    warning: '#bf8700',
    error: '#cf222e',
    info: '#0969da',
    
    // Accent colors
    accent: '#8250df',
    accentHover: '#6639ba',
    mention: '#bf8700',
    link: '#0969da',
    
    // Special colors
    sidebar: '#f6f8fa',
    sidebarHover: 'rgba(0, 0, 0, 0.04)',
    sidebarActive: '#00b48a',
    sidebarText: '#57606a',
    sidebarTextActive: '#24292f',
    
    // Table specific
    tableHeader: '#f6f8fa',
    tableRowHover: 'rgba(0, 0, 0, 0.04)',
    editedCell: 'rgba(191, 135, 0, 0.2)',
    newRow: 'rgba(26, 127, 55, 0.2)',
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
      theme: 'modern-dark',
      colors: themes['modern-dark'],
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
    isModernTheme: theme.startsWith('modern'),
    isDarkTheme: theme.includes('dark'),
  };
};