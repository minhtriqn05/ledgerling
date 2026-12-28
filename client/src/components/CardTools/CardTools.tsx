import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOnline } from '../../hooks/useOnline.ts';
import ActionMenu, { atPoint, type MenuPlace } from '../ActionMenu/ActionMenu.tsx';
import MenuItem from '../ActionMenu/MenuItem.tsx';
import type { IconName } from '../Icon.tsx';
import IconButton from '../IconButton/IconButton.tsx';

// One thing to do with what a card stands for
export interface Tool {
  icon: IconName;
  text: string;
  danger?: boolean;
  needsNetwork?: boolean;
  onClick: () => void;
}

interface CardToolsProps {
  name: string;
  tools: (Tool | false)[];
  button?: boolean;
}

// Everything that can be done with a card (or a row of a list), as a menu for a right click anywhere on it. It finds its card by
// data-tools. button: a card without another way to these things has a button that opens the menu too.
export default function CardTools({ name, tools, button = false }: CardToolsProps) {
  const { t } = useTranslation();
  const online = useOnline();
  const ref = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<MenuPlace | null>(null);
  const label = t('common.moreFor', { name });

  useEffect(() => {
    const card = ref.current?.closest<HTMLElement>('[data-tools]');
    if (!card) return undefined;
    function handleContextMenu(event: MouseEvent) {
      // Shift keeps the menu of the browser, as everywhere on the web
      if (event.shiftKey) return;
      event.preventDefault();
      // Nothing can be done with what is being saved (utils/locked.ts)
      if (card!.getAttribute('aria-busy') !== 'true') setPlace(atPoint(event.clientX, event.clientY));
    }
    card.addEventListener('contextmenu', handleContextMenu);
    return () => card.removeEventListener('contextmenu', handleContextMenu);
  }, []);

  return (
    <span ref={ref} style={{ display: 'contents' }}>
      {button && <IconButton icon="more" aria-haspopup="menu" label={label} onClick={(event) => setPlace(event.currentTarget)} />}
      <ActionMenu place={place} label={label} onClose={() => setPlace(null)}>
        {tools
          .filter((tool) => tool !== false)
          .map(({ icon, text, danger, needsNetwork, onClick }) => (
            <MenuItem key={icon} icon={icon} danger={danger} disabled={needsNetwork && !online} onClick={onClick}>
              {text}
            </MenuItem>
          ))}
      </ActionMenu>
    </span>
  );
}
