import { Link } from 'react-router-dom';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher.tsx';
import Logo from '../Logo/Logo.tsx';
import styles from './PublicBar.module.css';

// What stands over the valley before somebody is in: the name of the app, which leads to the landing page, and the language
export default function PublicBar() {
  return (
    <header className={styles.bar}>
      <Link to="/welcome" className={styles.name}>
        <Logo size={30} showName={false} />
        <span aria-hidden="true">Ledgerling</span>
      </Link>
      <LanguageSwitcher className={styles.language} />
    </header>
  );
}
