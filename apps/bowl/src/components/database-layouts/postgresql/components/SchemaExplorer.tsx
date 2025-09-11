import React, { useState, useMemo } from 'react';
import { SidebarStructure, SidebarSection } from '@/components/database-layouts/base/types';
import { FiSearch, FiChevronDown, FiChevronRight } from 'react-icons/fi';
import styles from './SchemaExplorer.module.scss';

interface SchemaExplorerProps {
  structure: SidebarStructure;
  searchQuery: string;
  onSearch: (query: string) => void;
  onItemSelect: (itemId: string | null) => void;
  collapsed: boolean;
  selectedItemId?: string | null;
}

const SchemaExplorer: React.FC<SchemaExplorerProps> = ({
  structure,
  searchQuery,
  onSearch,
  onItemSelect,
  collapsed,
  selectedItemId,
}) => {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['schemas'])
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
    console.log('filterSections', sections, query);
    if (!query) return sections;

    const lowerQuery = query.toLowerCase();

    return sections.map(section => ({
      ...section,
      children: section.children?.filter(child =>
        child.title.toLowerCase().includes(lowerQuery) ||
        child.children?.some(subChild =>
          subChild.title.toLowerCase().includes(lowerQuery)
        )
      ).map(child => ({
        ...child,
        children: child.children?.filter(subChild =>
          subChild.title.toLowerCase().includes(lowerQuery)
        )
      }))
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

    const isSelected = selectedItemId === section.id;
    
    return (
      <div key={section.id} className={styles.section}>
        <div
          className={`${styles.sectionHeader} ${styles[`level${level}`]} ${isSelected ? styles.selected : ''}`}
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
        {isExpanded && hasChildren && (
          <div className={styles.sectionChildren}>
            {section.children!.map(child => renderSection(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={styles.schemaExplorer}>
      <div className={styles.sections}>
        {filteredSections.map(section => renderSection(section))}
      </div>
      <div className={styles.searchContainer}>
        <FiSearch className={styles.searchIcon} />
        <input
          type="text"
          placeholder="Search..."
          value={searchQuery}
          onChange={e => onSearch(e.target.value)}
          className={styles.searchInput}
        />
      </div>
    </div>
  );
};

export default SchemaExplorer;