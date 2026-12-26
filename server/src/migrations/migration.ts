// A change to data that is already there. The app works before and after it, so nobody has to hurry.
export interface Migration {
  title: string;
  // What it would do, without writing anything
  preview: () => Promise<string>;
  // Does it, and says what it did. Doing it twice is safe.
  apply: () => Promise<string>;
}
