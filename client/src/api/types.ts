import type { Routes, Schemas } from './schema.ts';

// The things of the API, by the names the app uses for them
export type User = Schemas['User'];
export type Preferences = User['preferences'];
export type Avatar = NonNullable<User['avatar']>;
export type Category = Schemas['Category'];
export type CategorySummary = Schemas['CategorySummary'];
export type Transaction = Schemas['Transaction'];
export type Wallet = Schemas['Wallet'];
export type WalletSummary = Schemas['WalletSummary'];
export type Transfer = Schemas['Transfer'];
export type Budget = Schemas['Budget'];
export type Goal = Schemas['Goal'];
export type Contribution = Schemas['Contribution'];
export type Debt = Schemas['Debt'];
export type Template = Schemas['Template'];
export type RecurringRule = Schemas['RecurringRule'];
export type Notification = Schemas['Notification'];
export type Summary = Schemas['Summary'];
export type Daily = Schemas['Daily'];
export type Insight = Schemas['InsightList']['insights'][number];
export type MonthlyReport = Schemas['MonthlyReport'];
export type YearlyReport = Schemas['YearlyReport'];
export type AdminStats = Schemas['AdminStats'];
export type AdminUser = Schemas['AdminUser'];
export type AdminSite = Schemas['AdminSite'];
export type AdminLogEntry = Schemas['AdminLogEntry'];

export type Route = keyof Routes;
export type AnswerOf<R extends Route> = Routes[R]['data'];
export type MetaOf<R extends Route> = Routes[R] extends { meta: infer Meta } ? Meta : undefined;
export type BodyOf<R extends Route> = Routes[R] extends { body: infer Body } ? Body : never;

// In an address everything is text: a number or a yes can be given as it is, and undefined is left out
type InAddress<Value> = string extends NonNullable<Value> ? string | number | boolean | undefined : 'true' extends Value ? boolean | undefined : Value;
export type QueryOf<R extends Route> = Routes[R] extends { query: infer Query } ? { [Name in keyof Query]: InAddress<Query[Name]> } : never;

// One page of a list
export interface Page<Item, Meta> {
  items: Item[];
  meta: Meta;
}
