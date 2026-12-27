import { createContext, useContext, useId } from 'react';

// What is wrong in the form around, by the names of its fields: { amount: 'Please enter an amount greater than 0.' }. It is
// empty until somebody tries to send the form (Form.tsx).
export type FieldProblems = Record<string, string | undefined>;
export const Problems = createContext<FieldProblems>({});

// The message below a field; its control points at it
export const problemId = (fieldId: string) => `${fieldId}-problem`;

// What a field of a form needs. name: the one the form uses in its `problems`.
// - field: for the frame around the control (Field, FieldGroup): the id, which the label needs too, and what is wrong. The id
//   comes from useId(), never from a name: while a form is being saved, the same form can be opened again, and a label belongs
//   to the first element with its id.
// - control: for the control itself. With it a screen reader says the message together with the field.
export function useField(name: string | undefined, givenId?: string) {
  const ownId = useId();
  const id = givenId ?? ownId;
  // A field without a name finds no message
  const problem = useContext(Problems)[name as string];
  const invalid = problem ? { 'aria-invalid': true, 'aria-describedby': problemId(id) } : null;
  return { field: { id, problem }, control: { id, ...invalid } };
}
