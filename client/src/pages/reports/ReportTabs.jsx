import { useTranslation } from 'react-i18next';
import Icon from '../../components/Icon.jsx';
import { TABS } from './useReportParams.js';
import styles from './ReportTabs.module.css';

// The tab list of the Reports page. The report of the selected tab is in the element with the id "reports-panel".
export default function ReportTabs({ selected, onSelect }) {
  const { t } = useTranslation();

  // Arrow keys move between the tabs (and focus), like a native tab list
  function handleKeyDown(event, index) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + TABS.length) % TABS.length;
    onSelect(TABS[next].id);
    event.currentTarget.parentElement.children[next].focus();
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label={t('reports.type')}>
      {TABS.map(({ id, icon }, index) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`reports-tab-${id}`}
          aria-selected={id === selected}
          aria-controls="reports-panel"
          tabIndex={id === selected ? 0 : -1}
          className={`${styles.tab} ${id === selected ? styles.selected : ''}`}
          onClick={() => onSelect(id)}
          onKeyDown={(event) => handleKeyDown(event, index)}
        >
          <Icon name={icon} size={16} />
          {t(`reports.tabs.${id}`)}
        </button>
      ))}
    </div>
  );
}
