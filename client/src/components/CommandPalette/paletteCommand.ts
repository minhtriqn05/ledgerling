import type { ReactNode } from 'react';
import type { Category } from '../../api/types.ts';
import type { Command } from '../../utils/commands.ts';

// A row: what Command says, and what the list and the palette need to draw and run it
export interface PaletteCommand extends Command {
  run: () => void;
  keepOpen?: boolean;
  lang?: string;
  category?: Pick<Category, 'name' | 'icon'>; // its picture, for what has no glass thing
  detail?: ReactNode; // small, below the name
  amount?: string;
  incoming?: boolean; // the amount is money that came in
  checked?: boolean;
}
