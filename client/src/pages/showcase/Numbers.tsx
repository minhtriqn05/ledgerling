import { useState } from 'react';
import { formatSignedVnd, formatVnd } from '../../utils/format.ts';
import Amount from '../../components/Amount/Amount.tsx';
import FittingNumber from '../../components/Amount/FittingNumber.tsx';
import Avatar from '../../components/Avatar/Avatar.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import Pager from '../../components/Pager/Pager.tsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.tsx';
import Row from './Row.tsx';
import styles from './Numbers.module.css';

const ICONS = ['utensils', 'bus', 'house', 'gift'];

export default function Numbers() {
  const [page, setPage] = useState(2);

  return (
    <>
      <Row name="Amount">
        <Amount tone="income">{formatSignedVnd(18500000, 'income')}</Amount>
        <Amount tone="expense">{formatSignedVnd(45000, 'expense')}</Amount>
        <Amount tone="expense" vivid>
          {formatSignedVnd(45000, 'expense')}
        </Amount>
      </Row>
      <Row name="A number that fits">
        {[45000, 1250000000, 999999999999].map((value) => (
          <span key={value} className={styles.box}>
            <FittingNumber value={formatVnd(value)} />
          </span>
        ))}
        <span className={styles.box}>
          <FittingNumber value={undefined} />
        </span>
      </Row>
      <Row name="Progress">
        {[0, 45, 100].map((percent) => (
          <span key={percent} className={styles.box} data-hue={percent === 100 ? 'expense' : 'income'}>
            <ProgressBar percent={percent} aria-label={`${percent}%`} />
          </span>
        ))}
      </Row>
      <Row name="Category">
        {ICONS.map((icon) => (
          <CategoryMark key={icon} category={{ name: icon, icon }} />
        ))}
      </Row>
      <Row name="Person">
        <Avatar name="Mai" />
        <Avatar name="Linh" avatar={{ type: 'preset', value: 'letter-3' }} />
        <Avatar name="An" avatar={{ type: 'preset', value: 'beach' }} size="lg" />
        <Avatar name="An" avatar={{ type: 'preset', value: 'coffee' }} size="lg" />
      </Row>
      <Row name="Pager">
        <Pager meta={{ page, total: 137, totalPages: 7 }} onPage={setPage} />
      </Row>
    </>
  );
}
