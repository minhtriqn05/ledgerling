// The number on the icon of the installed app: the notifications nobody has read. Browsers without it (Firefox, Safari in a tab)
// do nothing, and a badge that is refused is not worth a word.
export function showBadge(count: number) {
  const change = count > 0 ? navigator.setAppBadge?.(count) : navigator.clearAppBadge?.();
  change?.catch(() => {});
}
