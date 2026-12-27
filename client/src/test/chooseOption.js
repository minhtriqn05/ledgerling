import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Picks an option in the Select labelled `label`, like a user: open the list, click the option (its text, or a regular
// expression that matches one). Returns the texts of every option of the list, to check what was offered, with usual
// spaces (an amount has a non-breaking one), as getByText() reads them.
export async function chooseOption(label, option, user = userEvent) {
  await user.click(screen.getByRole('combobox', { name: label }));
  const list = await screen.findByRole('listbox');
  const texts = within(list).getAllByRole('option').map((item) => item.textContent.replace(/\s+/g, ' '));
  await user.click(within(list).getByRole('option', { name: option }));
  return texts;
}
