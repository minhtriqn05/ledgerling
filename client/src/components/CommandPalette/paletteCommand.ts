import type { Command } from '../../utils/commands.ts';

// A row: what Command says, and what the list and the palette need to draw and run it
export interface PaletteCommand extends Command {
  run: () => void;
  keepOpen?: boolean;
  lang?: string;
  hint?: string;
  detail?: string;
  checked?: boolean;
}
