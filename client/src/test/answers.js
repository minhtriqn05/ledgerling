// What useAnswer (data/useAnswer.ts) gives a component for a list: it is there, it is on its way, or it could not be loaded.
//   <RuleFormDialog categories={answered([food, salary])} />
const answer = (changes) => ({ data: null, loading: false, error: '', changing: false, reload: () => {}, ...changes });

export const answered = (data) => answer({ data });
export const onItsWay = () => answer({ loading: true });
export const notLoaded = (reload) => answer({ error: 'Cannot reach the server. Please try again.', reload });
