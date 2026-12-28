import Alert from '../../components/Alert/Alert.tsx';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import type { ObjectName } from '../../components/GlassObject/objects.ts';
import CardFailed from '../../components/ErrorBoundary/CardFailed.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import Skeleton from '../../components/Skeleton/Skeleton.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import Row from './Row.tsx';
import styles from './Messages.module.css';

const nothing = () => {};

export default function Messages() {
  const toast = useToast();
  return (
    <>
      <Row name="Toast">
        <Button variant="secondary" onClick={() => toast.success('Saved')}>
          Success
        </Button>
        <Button variant="secondary" onClick={() => toast.error('It could not be saved')}>
          Error
        </Button>
      </Row>
      <Row name="Alert">
        <Alert>The server could not be reached.</Alert>
      </Row>
      <Row name="Waiting">
        <span className={styles.wide}>
          <Skeleton height="20px" />
          <LoadingState skeleton="rows" count={2} />
        </span>
      </Row>
      <Row name="Failed">
        <ErrorState message="The budgets could not be loaded." onRetry={nothing} />
        <span className={styles.wide}>
          <CardFailed onRetry={nothing} />
        </span>
      </Row>
      <Row name="Empty">
        {(['piggy', 'search'] satisfies ObjectName[]).map((object) => (
          <EmptyState key={object} object={object} titleAs="h3" title={`Nothing here (${object})`} text="What to do next stands here.">
            <Button icon="plus">Add</Button>
          </EmptyState>
        ))}
      </Row>
    </>
  );
}
