import { useTranslation } from 'react-i18next';
import type { NewCode } from '../../context/useSignIn.ts';
import Doorway from '../../components/AuthLayout/Doorway.tsx';
import Button from '../../components/Button/Button.tsx';
import RecoveryCode from '../../components/RecoveryCode/RecoveryCode.tsx';
import styles from './AuthForm.module.css';

// Between the form and the app: the recovery code, once. The app opens when somebody says that they have kept it.
export default function KeepCode({ code: { recoveryCode, email, enter } }: { code: NewCode }) {
  const { t } = useTranslation();
  return (
    <Doorway title={t('auth.keepCode')} object="key">
      <div className={styles.stack} role="status">
        <p>{t('auth.keepCodeText')}</p>
        <RecoveryCode code={recoveryCode} email={email} />
        <div className={styles.ways}>
          <Button block onClick={enter}>
            {t('auth.codeKept')}
          </Button>
        </div>
      </div>
    </Doorway>
  );
}
