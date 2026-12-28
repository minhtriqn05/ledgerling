// Settings is one page with five parts. What somebody may look for has an address of its own, /settings/<id>, which leads to its part;
// the search lists them. The text is in the translations: settings.sections.<id>.
// hideForDemo: the shared demo account cannot use it (the API answers 403), so the demo never sees it.
export type SettingsPart = 'appearance' | 'account' | 'notifications' | 'data' | 'app';

export const SETTINGS_SECTIONS: { id: string; part: SettingsPart; hideForDemo?: boolean }[] = [
  { id: 'appearance', part: 'appearance' },
  { id: 'preferences', part: 'appearance' },
  { id: 'profile', part: 'account' },
  { id: 'security', part: 'account', hideForDemo: true },
  { id: 'notifications', part: 'notifications' },
  { id: 'data', part: 'data' },
  { id: 'danger', part: 'data', hideForDemo: true },
  { id: 'app', part: 'app' },
];

export const settingsPath = (id: string) => `/settings/${id}`;
export const settingsLabelKey = (id: string) => `settings.sections.${id}`;

// The sections this person can open
export function visibleSections(user?: { isDemo?: boolean } | null) {
  return SETTINGS_SECTIONS.filter((section) => !section.hideForDemo || !user?.isDemo);
}
