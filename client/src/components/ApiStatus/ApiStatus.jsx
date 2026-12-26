import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { checkHealth } from '../../api/health.js';
import StatusDot from '../StatusDot/StatusDot.jsx';
import styles from './ApiStatus.module.css';

// One-line check that the browser can reach the API (CORS and VITE_API_URL are set up correctly).
// Calls GET /health (api/health.js) and shows the result.
const TONES = { connected: 'income', unreachable: 'expense' };

export default function ApiStatus() {
  const { t } = useTranslation();
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    // The controller cancels the request if the component unmounts before the answer arrives.
    const controller = new AbortController();

    checkHealth({ signal: controller.signal, timeout: 5000 })
      .then((up) => setStatus(up ? 'connected' : 'unreachable'))
      .catch((error) => {
        if (error.code !== 'ERR_CANCELED') setStatus('unreachable');
      });

    return () => controller.abort();
  }, []);

  return (
    <p className={styles.status} role="status">
      <StatusDot tone={TONES[status]} />
      {t(`apiStatus.${status}`)}
    </p>
  );
}
