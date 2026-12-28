import { useTranslation } from 'react-i18next';
import { useCopy } from '../../hooks/useCopy.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { downloadFile } from '../../utils/downloadFile.ts';
import Button from '../Button/Button.tsx';
import CodeBox from './CodeBox.tsx';
import { recoveryPicture } from './recoveryPicture.ts';
import styles from './RecoveryCode.module.css';

// The code that opens an account whose password is forgotten, with the two ways to keep it. It is on screen this one time.
export default function RecoveryCode({ code, email }: { code: string; email: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { copied, copy } = useCopy();

  async function savePicture() {
    try {
      downloadFile(await recoveryPicture({ title: t('auth.code'), code, email, note: t('auth.codeNote') }), 'ledgerling-recovery-code.png');
    } catch {
      toast.error(t('auth.noPicture'));
    }
  }

  return (
    <>
      <CodeBox>{code}</CodeBox>
      <div className={styles.ways}>
        <Button variant="secondary" onClick={() => copy(code)}>
          {t(copied ? 'common.copied' : 'auth.copyCode')}
        </Button>
        <Button variant="secondary" onClick={savePicture}>
          {t('auth.savePicture')}
        </Button>
      </div>
    </>
  );
}
