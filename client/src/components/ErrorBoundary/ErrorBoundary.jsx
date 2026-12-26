import { Component } from 'react';
import i18n from '../../i18n/index.js';
import FullPageMessage from '../FullPageMessage/FullPageMessage.jsx';
import Button from '../Button/Button.jsx';

// Catches an error thrown while any component below it renders, so the user sees a message instead of a blank page. What is
// around it stays: the menu around a page (PageArea), the numbers around a chart (lazyChart). main.jsx has one for the rest.
// React only supports this with a class component.
// It does not catch errors in event handlers or in async code (try/catch + toast handle those).
// as: the component that shows the message in the room of what failed.
export default class ErrorBoundary extends Component {
  state = { hasError: false };

  // React calls this when a child throws: switch to the fallback screen.
  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Unexpected error:', error, info.componentStack);
  }

  render() {
    const { as: Message = FullPageMessage, children } = this.props;
    if (!this.state.hasError) return children;

    return (
      <Message icon="alert" titleAs="h1" title={i18n.t('errorPage.title')} text={i18n.t('errorPage.text')}>
        <Button icon="sprout" onClick={() => window.location.reload()}>
          {i18n.t('errorPage.reload')}
        </Button>
      </Message>
    );
  }
}
