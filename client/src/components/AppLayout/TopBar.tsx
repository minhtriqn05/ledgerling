import Breadcrumbs from '../Breadcrumbs/Breadcrumbs.tsx';
import NotificationBell from '../Notifications/NotificationBell.tsx';
import ThemeToggle from '../ThemeToggle/ThemeToggle.tsx';
import QuickAddButton from '../QuickAdd/QuickAddButton.tsx';
import SearchButton from './SearchButton.tsx';
import styles from './TopBar.module.css';

// The bar over the page on a wide screen: "Home / Reports / Monthly" (config/breadcrumbs.ts), the search, the theme, the bell
interface TopBarProps {
  showCrumbs: boolean;
  onQuickAdd: () => void;
  onSearch: () => void;
}

export default function TopBar({ showCrumbs, onQuickAdd, onSearch }: TopBarProps) {
  return (
    <header className={styles.topbar}>
      {showCrumbs && <Breadcrumbs />}
      <div className={styles.topbarActions}>
        <SearchButton onClick={onSearch} />
        <QuickAddButton onClick={onQuickAdd} />
        <ThemeToggle />
        <NotificationBell />
      </div>
    </header>
  );
}
