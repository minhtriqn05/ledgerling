import { actionIcons } from './icons/actionIcons.jsx';
import { arrowIcons } from './icons/arrowIcons.jsx';
import { pageIcons } from './icons/pageIcons.jsx';
import { topicIcons } from './icons/topicIcons.jsx';

const drawings = { ...pageIcons, ...actionIcons, ...arrowIcons, ...topicIcons };

// Simple line icons drawn for Ledgerling (no icon library).
// Usage: <Icon name="dashboard" /> – the stroke color comes from the CSS `color` of the parent.
export default function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {drawings[name]}
    </svg>
  );
}
