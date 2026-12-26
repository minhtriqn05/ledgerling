import { Link } from 'react-router-dom';
import { Trans } from 'react-i18next';
import Hint from './Hint.tsx';

// "You have no expense categories yet. Create one": in the place of the chips, with a link to the Categories page
export default function NoCategories({ type }: { type: string }) {
  return (
    <Hint>
      <Trans i18nKey={`form.noCategories.${type}`} components={{ a: <Link to="/categories" /> }} />
    </Hint>
  );
}
