import { actionIcons } from './icons/actionIcons.tsx';
import { arrowIcons } from './icons/arrowIcons.tsx';
import { pageIcons } from './icons/pageIcons.tsx';
import { topicIcons } from './icons/topicIcons.tsx';

const drawings = { ...pageIcons, ...actionIcons, ...arrowIcons, ...topicIcons };

export type IconName = keyof typeof drawings;

// Simple line icons, most of them drawn like those of lucide.
// Usage: <Icon name="dashboard" /> – the stroke color comes from the CSS `color` of the parent.
export default function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {drawings[name]}
    </svg>
  );
}
