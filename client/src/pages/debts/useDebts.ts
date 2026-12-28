import { allDebts } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';

// The debts, open ones first
export const useDebts = () => useAnswer(allDebts);
