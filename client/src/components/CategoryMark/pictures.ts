import { GENERIC_ICON_NAME } from '../../utils/categoryIcons.ts';

// The glass thing of each category icon. The files have the names that are stored with the categories.
const files = import.meta.glob<string>('../../assets/app/categories/*.webp', { eager: true, query: '?url', import: 'default' });
const fileOf = (name: string) => files[`../../assets/app/categories/${name}.webp`];

export const categoryPicture = (name: string) => fileOf(name) ?? fileOf(GENERIC_ICON_NAME)!;
