import { useState, useCallback, useRef, useEffect } from 'react';
import { ViewMode } from '../components/database-layouts/base/types';
import styles from '../components/database-layouts/base/DatabaseLayout.module.scss';

export interface UseDatabaseLayoutOptions {
  initialWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  onRefresh?: () => void;
  onDisconnect?: () => void;
}

export interface UseDatabaseLayoutReturn {
  // State
  sidebarWidth: number;
  viewMode: ViewMode;
  selectedItem: string | null;
  searchQuery: string;
  loading: boolean;
  error: string | null;
  
  // Refs
  containerRef: React.RefObject<HTMLDivElement | null>;
  sidebarRef: React.RefObject<HTMLDivElement | null>;
  mainViewRef: React.RefObject<HTMLDivElement | null>;
  dividerRef: React.RefObject<HTMLDivElement | null>;
  
  // Handlers
  handleMouseDown: (e: React.MouseEvent) => void;
  handleViewModeChange: (mode: ViewMode) => void;
  handleItemSelect: (item: string | null) => void;
  handleSearch: (query: string) => void;
  handleRefresh: () => Promise<void>;
  handleDisconnect: () => void;
}

export function useDatabaseLayout(options: UseDatabaseLayoutOptions = {}): UseDatabaseLayoutReturn {
  const {
    initialWidth = 300,
    minWidth = 200,
    maxWidth = 600,
    onRefresh,
    onDisconnect
  } = options;

  // State
  const [sidebarWidth, setSidebarWidth] = useState(initialWidth);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const mainViewRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);

  // Mouse handlers for resizing
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!containerRef.current || !sidebarRef.current || !mainViewRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    const newWidth = e.clientX - containerRect.left;

    if (newWidth >= minWidth && newWidth <= maxWidth) {
      // Direct DOM manipulation for immediate response
      sidebarRef.current.style.width = `${newWidth}px`;
      mainViewRef.current.style.width = `calc(100% - ${newWidth}px - 5px)`;
    }
  }, [minWidth, maxWidth]);

  const handleMouseUp = useCallback(() => {
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);

    // Remove dragging visual state
    if (dividerRef.current) {
      dividerRef.current.classList.remove(styles.dragging);
    }

    // Save the final width to state
    if (sidebarRef.current) {
      const finalWidth = parseInt(sidebarRef.current.style.width, 10);
      setSidebarWidth(finalWidth);
    }
  }, [handleMouseMove]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();

    // Immediately add listeners without any React state updates
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    // Mark as dragging only on divider element for visual feedback
    if (dividerRef.current) {
      dividerRef.current.classList.add(styles.dragging);
    }
  }, [handleMouseMove, handleMouseUp]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  // Other handlers
  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
  }, []);

  const handleItemSelect = useCallback((item: string | null) => {
    setSelectedItem(item);
  }, []);

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
  }, []);

  const handleRefresh = useCallback(async () => {
    if (onRefresh) {
      await onRefresh();
    }
  }, [onRefresh]);

  const handleDisconnect = useCallback(() => {
    if (onDisconnect) {
      onDisconnect();
    }
  }, [onDisconnect]);

  return {
    // State
    sidebarWidth,
    viewMode,
    selectedItem,
    searchQuery,
    loading,
    error,

    // Refs
    containerRef,
    sidebarRef,
    mainViewRef,
    dividerRef,

    // Handlers
    handleMouseDown,
    handleViewModeChange,
    handleItemSelect,
    handleSearch,
    handleRefresh,
    handleDisconnect
  };
}