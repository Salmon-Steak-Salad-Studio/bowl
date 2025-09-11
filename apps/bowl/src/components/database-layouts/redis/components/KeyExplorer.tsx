import React, { useState, useMemo } from 'react';
import { SidebarStructure, SidebarSection } from '@/components/database-layouts/base/types';
import { FiSearch, FiChevronDown, FiChevronRight } from 'react-icons/fi';
import styles from './KeyExplorer.module.scss';

interface KeyExplorerProps {
  structure: SidebarStructure;
  searchQuery: string;
  onSearch: (query: string) => void;
  onItemSelect: (itemId: string | null) => void;
  collapsed: boolean;
}

const KeyExplorer: React.FC<KeyExplorerProps> = ({
  structure,
  searchQuery,
  onSearch,
  onItemSelect,
  collapsed,
}) => {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['databases'])
  );

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const filterSections = (sections: SidebarSection[], query: string): SidebarSection[] => {
    if (!query) return sections;
    
    const lowerQuery = query.toLowerCase();
    
    return sections.map(section => ({
      ...section,
      children: section.children?.filter(child => 
        child.title.toLowerCase().includes(lowerQuery)
      )
    })).filter(section => 
      section.children?.length || 
      section.title.toLowerCase().includes(lowerQuery)
    );
  };

  const filteredSections = useMemo(
    () => filterSections(structure.sections, searchQuery),
    [structure.sections, searchQuery]
  );

  const renderSection = (section: SidebarSection, level: number = 0) => {
    const isExpanded = expandedSections.has(section.id);
    const hasChildren = section.children && section.children.length > 0;
    const canExpand = section.expandable && hasChildren;

    return (
      <div key={section.id} className={styles.section}>
        <div
          className={`${styles.sectionHeader} ${styles[`level${level}`]}`}
          onClick={() => {
            if (canExpand) {
              toggleSection(section.id);
            }
            if (section.onClick) {
              section.onClick();
            }
            onItemSelect(section.id);
          }}
          style={{ paddingLeft: `${12 + level * 16}px` }}
        >
          {canExpand && (
            <span className={styles.expandIcon}>
              {isExpanded ? <FiChevronDown /> : <FiChevronRight />}
            </span>
          )}
          <span className={styles.sectionIcon}>{section.icon}</span>
          {!collapsed && (
            <>
              <span className={styles.sectionTitle}>{section.title}</span>
              {section.badge !== undefined && (
                <span className={styles.sectionBadge}>{section.badge}</span>
              )}
            </>
          )}
        </div>
        {isExpanded && hasChildren && !collapsed && (
          <div className={styles.sectionChildren}>
            {section.children!.map(child => renderSection(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`${styles.keyExplorer} ${collapsed ? styles.collapsed : ''}`}>
      {!collapsed && (
        <div className={styles.searchContainer}>
          <FiSearch className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search keys..."
            value={searchQuery}
            onChange={e => onSearch(e.target.value)}
            className={styles.searchInput}
          />
        </div>
      )}
      
      <div className={styles.sections}>
        {filteredSections.map(section => renderSection(section))}
      </div>
    </div>
  );
};

export default KeyExplorer;