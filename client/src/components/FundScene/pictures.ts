import type { GoalScene } from '../../utils/goalScenes.ts';

const files = import.meta.glob<string>('../../assets/app/funds/*.webp', { eager: true, query: '?url', import: 'default' });

export const fundPicture = (scene: GoalScene, part: 'start' | 'full' | 'order' | 'small') => files[`../../assets/app/funds/${scene}-${part}.webp`]!;
