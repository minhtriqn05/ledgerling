import { Component, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import i18n from '../../i18n/index.ts';
import FullPageMessage from '../FullPageMessage/FullPageMessage.tsx';
import Button from '../Button/Button.tsx';

interface MessageProps {
  object: 'compass';
  titleAs: 'h1';
  title: string;
  text: string;
  children: ReactNode;
  onRetry: () => void;
}
interface ErrorBoundaryProps {
  as?: ComponentType<MessageProps>;
  children?: ReactNode;
}

// Catches an error thrown while any component below it renders, so the user sees a message instead of a blank page. What is
// around it stays: the menu around a page (PageArea), the other cards of a page (KeepApart). main.tsx has one for the rest.
// React only supports this with a class component.
// It does not catch errors in event handlers or in async code (try/catch + toast handle those).
// as: the component that shows the message in the room of what failed. onRetry() draws what failed once more.
export default class ErrorBoundary extends Component<ErrorBoundaryProps, { hasError: boolean }> {
  override state = { hasError: false };

  // React calls this when a child throws: switch to the fallback screen.
  static getDerivedStateFromError() {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unexpected error:', error, info.componentStack);
  }

  retry = () => this.setState({ hasError: false });

  override render() {
    const { as: Message = FullPageMessage, children } = this.props;
    if (!this.state.hasError) return children;

    return (
      <Message object="compass" titleAs="h1" title={i18n.t('errorPage.title')} text={i18n.t('errorPage.text')} onRetry={this.retry}>
        <Button icon="sprout" onClick={() => window.location.reload()}>
          {i18n.t('errorPage.reload')}
        </Button>
      </Message>
    );
  }
}
