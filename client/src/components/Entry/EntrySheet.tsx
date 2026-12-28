import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { useOnline } from '../../hooks/useOnline.ts';
import { isAboutDebt } from '../../utils/debtWords.ts';
import { isDebtOpening } from '../../utils/transactionKinds.ts';
import Button from '../Button/Button.tsx';
import Chip from '../Chip/Chip.tsx';
import DemoHint from '../DemoHint/DemoHint.tsx';
import BigAmount from '../Form/BigAmount.tsx';
import DateField from '../Form/DateField.tsx';
import FieldRow from '../Form/FieldRow.tsx';
import Form from '../Form/Form.tsx';
import Hint from '../Form/Hint.tsx';
import NoCategories from '../Form/NoCategories.tsx';
import NoteField from '../Form/NoteField.tsx';
import WaitForCategories from '../Form/WaitForCategories.tsx';
import Icon from '../Icon.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';
import OverAvailableNote from '../OverAvailableNote/OverAvailableNote.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import TextField from '../TextField/TextField.tsx';
import CategoryPicker from './CategoryPicker.tsx';
import DebtChoice from './DebtChoice.tsx';
import styles from './Entry.module.css';
import { DayChoice, GoalChoice, WalletChoice } from './EntryChoices.tsx';
import EntryDetails from './EntryDetails.tsx';
import EntryResult from './EntryResult.tsx';
import KindSwitch, { KindChips } from './KindSwitch.tsx';
import { takenOutOf } from './entryDefaults.ts';
import { effectOf, groupOf, isLoan, isMoneyIn, isPayment, isUsual, type EntryKind } from './entryKinds.ts';
import { useEntry, type Entry, type EntryOptions } from './useEntry.ts';

const STEPS = [10_000, 50_000, 100_000, 500_000];
const SMALL_STEPS = [50_000, 100_000];

// "coffee 35k yesterday #work" fills in everything below it (utils/quickAdd.ts)
function LineField({ entry: { fields, text, changeText, saving } }: { entry: Entry }) {
  const { t } = useTranslation();
  return (
    <label className={styles.line}>
      <Icon name="edit" size={18} />
      <SrOnly>{t('entry.line')}</SrOnly>
      <input
        value={text}
        placeholder={t(`entry.lineExample.${fields.kind as 'expense' | 'income'}`)}
        maxLength={200}
        autoComplete="off"
        disabled={saving}
        onChange={(event) => changeText(event.target.value)}
      />
    </label>
  );
}

function EntryAmount({ entry, autoFocus }: { entry: Entry; autoFocus: boolean }) {
  const { t } = useTranslation();
  const { fields, own, most, wallet, change, saving } = entry;
  const { kind, amount, interest } = fields;
  const hasAll = Number.isFinite(most) && most > 0 && kind !== 'deposit';
  const goesOut = !isMoneyIn(kind) && kind !== 'deposit';
  return (
    <BigAmount
      name="amount"
      label={t('common.amount')}
      value={amount}
      steps={hasAll ? SMALL_STEPS : STEPS}
      disabled={saving}
      data-autofocus={autoFocus || undefined}
      before={
        hasAll && (
          <Chip disabled={saving} onClick={() => change({ amount: String(most) })}>
            {t(kind === 'withdraw' ? 'entry.takeAll' : 'entry.payAll')}
          </Chip>
        )
      }
      onChange={(digits) => change({ amount: digits })}
    >
      <OverAvailableNote
        wallet={wallet}
        amount={goesOut ? Number(amount) + Number(interest) : 0}
        takenBefore={takenOutOf(fields.walletId, own, effectOf(own))}
      />
    </BigAmount>
  );
}

// The categories of an income or an expense. The last button is the payment of a debt, which is neither.
function CategoryChoice({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { fields, categories, data, own, change, changeKind, saving } = entry;
  const kind = fields.kind as 'expense' | 'income';
  const payment = kind === 'expense' ? ('repay' as const) : ('collect' as const);
  const more = { label: t(`entry.kinds.${payment}`), icon: kind === 'expense' ? 'arrow-out' : 'arrow-in', onPress: () => changeKind(payment) };
  return (
    <WaitForCategories answer={data.categories}>
      {categories.length > 0 ? (
        <CategoryPicker categories={categories} chosen={fields.categoryId} onChoose={(categoryId) => change({ categoryId })} disabled={saving} more={own ? undefined : more} />
      ) : (
        <NoCategories type={kind} />
      )}
    </WaitForCategories>
  );
}

// Money that is lent or borrowed is no expense
function LoanHint({ entry: { fields, own, changeKind } }: { entry: Entry }) {
  const { t } = useTranslation();
  if (own || !isUsual(fields.kind) || !isAboutDebt(fields.note)) return null;
  return (
    <button type="button" className={styles.loanHint} onClick={() => changeKind('borrow')}>
      {t('entry.isDebt')}
      <Icon name="chevronRight" size={16} />
    </button>
  );
}

function PersonFields({ entry: { fields, change, saving } }: { entry: Entry }) {
  const { t } = useTranslation();
  const kind = fields.kind as 'borrow' | 'lend';
  return (
    <FieldRow>
      <TextField
        name="person"
        label={t(`entry.person.${kind}`)}
        placeholder={t('common.name')}
        autoComplete="off"
        maxLength={60}
        value={fields.person}
        disabled={saving}
        onChange={(event) => change({ person: event.target.value })}
      />
      <DateField name="dueDate" label={t('entry.due')} clearable min={fields.date} value={fields.dueDate} onChange={(dueDate) => change({ dueDate })} disabled={saving} />
    </FieldRow>
  );
}

function DayAndNote({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { fields, change, saving } = entry;
  const { kind, note } = fields;
  return (
    <div className={styles.dayAndNote}>
      <DayChoice entry={entry} />
      {groupOf(kind) !== 'saving' && (
        <NoteField value={note} placeholder={t(`entry.noteExample.${isUsual(kind) ? kind : 'other'}`)} onChange={(text) => change({ note: text })} disabled={saving} />
      )}
    </div>
  );
}

// "This transaction opened the debt with Anh Nam."
function DebtNote({ entry: { own } }: { entry: Entry }) {
  const { t } = useTranslation();
  if (!own?.debt) return null;
  return <Hint>{t(isDebtOpening(own) ? 'transactions.debt.openingOf' : 'transactions.debt.paymentOf', { person: own.debt.person })}</Hint>;
}

const titleOf = (kind: EntryKind, isEdit: boolean) =>
  isEdit ? 'entry.edit' : isPayment(kind) || kind === 'withdraw' ? `entry.kinds.${kind}` : 'entry.title';

function EntryFieldsArea({ entry, autoFocus }: { entry: Entry; autoFocus: boolean }) {
  const { fields, own } = entry;
  const { kind } = fields;
  return (
    <ModalBody>
      {!own && <KindSwitch entry={entry} />}
      {!own && isUsual(kind) && <LineField entry={entry} />}
      <DebtNote entry={entry} />
      <EntryAmount entry={entry} autoFocus={autoFocus} />
      {isUsual(kind) ? <CategoryChoice entry={entry} /> : !own && <KindChips entry={entry} />}
      <LoanHint entry={entry} />
      {isPayment(kind) && <DebtChoice entry={entry} />}
      {isLoan(kind) && !own && <PersonFields entry={entry} />}
      {groupOf(kind) === 'saving' && <GoalChoice entry={entry} />}
      <WalletChoice entry={entry} />
      <DayAndNote entry={entry} />
      <EntryDetails entry={entry} />
      <DemoHint />
    </ModalBody>
  );
}

// The one place where money is written down, whatever it is: an expense, an income, savings, a debt or its payment. It opens from the +
// of the menu, the N key, a goal, a debt or a transaction that is edited.
export default function EntrySheet({ onClose, ...options }: EntryOptions & { onClose: () => void }) {
  const { t } = useTranslation();
  const entry = useEntry(options, onClose);
  const online = useOnline();
  // On a phone the keys would cover half of the sheet before anybody has seen it
  const hasMouse = useMediaQuery('(pointer: fine)');
  const { fields, own, problems, needsNetwork, submit, saving, away, data } = entry;
  const isReady = !Object.values(problems).some(Boolean);

  return (
    <Modal title={t(titleOf(fields.kind, Boolean(own)))} onClose={onClose} busy={saving} away={away}>
      <Form problems={problems} onSubmit={submit} data-kind={fields.kind}>
        <EntryFieldsArea entry={entry} autoFocus={hasMouse} />
        <div className={styles.foot}>
          {needsNetwork && !online && <Hint>{t('offline.debtWhy')}</Hint>}
          <EntryResult entry={entry} />
          {/* It looks locked while something is missing, but a press says what it is */}
          <Button
            type="submit"
            block
            data-save=""
            className={styles.save}
            needsNetwork={needsNetwork}
            disabled={saving || data.categories.loading}
            aria-disabled={!isReady || undefined}
          >
            {saving ? t('common.saving') : t(own ? 'common.saveChanges' : 'entry.save')}
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
