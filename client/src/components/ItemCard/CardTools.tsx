import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOnline } from '../../hooks/useOnline.ts';
import ActionMenu, { atPoint, type MenuPlace } from '../ActionMenu/ActionMenu.tsx';
import MenuItem from '../ActionMenu/MenuItem.tsx';
import type { IconName } from '../Icon.tsx';
import IconButton from '../IconButton/IconButton.tsx';

// One thing to do with what a card stands for. text: the word in the menu. label: what the button is called, with the name of
// the thing in it. menuOnly: it has a button of its own somewhere on the card.
export interface Tool {
  icon: IconName;
  text: string;
  label?: string;
  danger?: boolean;
  needsNetwork?: boolean;
  menuOnly?: boolean;
  onClick: () => void;
}

interface CardToolsProps {
  name: string;
  tools: (Tool | false)[];
  size?: number;
}

// The icon buttons of a card (or of a row of a list), and the same things as a menu for a right click anywhere on it.
// It finds its card by data-tools, so it can stand wherever the buttons belong.
export default function CardTools({ name, tools, size }: CardToolsProps) {
  const { t } = useTranslation();
  const online = useOnline();
  const ref = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<MenuPlace | null>(null);
  const offered = tools.filter((tool) => tool !== false);

  useEffect(() => {
    const card = ref.current?.closest<HTMLElement>('[data-tools]');
    if (!card) return undefined;
    function handleContextMenu(event: MouseEvent) {
      // Shift keeps the menu of the browser, as everywhere on the web
      if (event.shiftKey) return;
      event.preventDefault();
      setPlace(atPoint(event.clientX, event.clientY));
    }
    card.addEventListener('contextmenu', handleContextMenu);
    return () => card.removeEventListener('contextmenu', handleContextMenu);
  }, []);

  return (
    <span ref={ref} style={{ display: 'contents' }}>
      {offered.filter((tool) => !tool.menuOnly).map(({ icon, text, label = text, danger, needsNetwork, onClick }) => (
        <IconButton key={icon} icon={icon} size={size} label={label} danger={danger} needsNetwork={needsNetwork} onClick={onClick} />
      ))}
      <ActionMenu place={place} label={t('common.moreFor', { name })} onClose={() => setPlace(null)}>
        {offered.map(({ icon, text, danger, needsNetwork, onClick }) => (
          <MenuItem key={icon} icon={icon} danger={danger} disabled={needsNetwork && !online} onClick={onClick}>
            {text}
          </MenuItem>
        ))}
      </ActionMenu>
    </span>
  );
}
