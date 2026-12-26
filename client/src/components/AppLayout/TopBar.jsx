import Breadcrumbs from '../Breadcrumbs/Breadcrumbs.jsx';
import NotificationBell from '../Notifications/NotificationBell.jsx';
import ThemeToggle from '../ThemeToggle/ThemeToggle.jsx';
import SearchButton from './SearchButton.jsx';
import styles from './TopBar.module.css';

// The bar over the page on a wide screen: "Home / Reports / Monthly" (config/breadcrumbs.js), the search, the theme, the bell
export default function TopBar({ showCrumbs, onSearch }) {
  return (
    <header className={styles.topbar}>
      {showCrumbs && <Breadcrumbs />}
      <div className={styles.topbarActions}>
        <SearchButton onClick={onSearch} />
        <ThemeToggle />
        <NotificationBell />
      </div>
    </header>
  );
}
