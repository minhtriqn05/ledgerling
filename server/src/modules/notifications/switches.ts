// The switches of User.preferences.notifications, and what each one is before anybody has pressed it. One that an older account
// does not have counts the same.
export const SWITCHES = {
  entries: true,
  recurring: true,
  debts: true,
  budget: true,
  goals: true,
  weekly: true,
  monthly: false,
  // Not a kind of notification: nothing goes out to a device at night
  quiet: true,
} as const;
export type Switch = keyof typeof SWITCHES;

// At which hour of the evening the app asks for what was forgotten
export const ENTRY_HOURS = [19, 20, 21] as const;
export const USUAL_ENTRY_HOUR = 21;

interface Preferences {
  notifications?: Partial<Record<Switch, boolean | null>> | null;
}
export const isSwitchedOn = (preferences: Preferences | null | undefined, name: Switch): boolean =>
  preferences?.notifications?.[name] ?? SWITCHES[name];
