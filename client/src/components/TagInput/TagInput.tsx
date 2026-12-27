import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { AnswerOf } from '../../api/types.ts';
import { MAX_TAGS, isTag } from '../../utils/tags.ts';
import FieldProblem from '../Form/FieldProblem.tsx';
import { problemId } from '../Form/useField.ts';
import RemovableChip from '../RemovableChip/RemovableChip.tsx';
import styles from './TagInput.module.css';

const MAX_SUGGESTIONS = 6;

// Typed text -> the tag it means: trimmed, lower case, without a leading #  ("#Work " -> "work")
export function cleanTag(text: string) {
  return text.trim().replace(/^#/, '').toLowerCase();
}

// The whole box looks like one field, so a press beside the text goes to the text
function handleBoxPress(event: MouseEvent<HTMLDivElement>) {
  if (event.target !== event.currentTarget) return;
  event.preventDefault();
  event.currentTarget.querySelector('input')!.focus();
}

// The chosen tags, each with a button that takes it away
function ChosenTags({ tags, onRemove, disabled }: { tags: string[]; onRemove: (tag: string) => void; disabled: boolean }) {
  const { t } = useTranslation();
  return tags.map((tag) => (
    <RemovableChip key={tag} removeLabel={t('tags.remove', { tag })} onRemove={() => onRemove(tag)} disabled={disabled}>
      #{tag}
    </RemovableChip>
  ));
}

interface SuggestionsProps {
  suggestions: AnswerOf<'GET /tags'>;
  chosen: string[];
  typed: string;
  onChoose: (tag: string) => void;
  disabled: boolean;
}

// The tags used before that fit what is typed and are not chosen yet, each with how often it was used
function Suggestions({ suggestions, chosen, typed, onChoose, disabled }: SuggestionsProps) {
  const { t } = useTranslation();
  const shown = suggestions.filter(({ tag }) => !chosen.includes(tag) && tag.includes(typed)).slice(0, MAX_SUGGESTIONS);
  if (shown.length === 0) return null;

  return (
    <div className={styles.suggestions} role="group" aria-label={t('tags.suggestions')}>
      {shown.map(({ tag, count }) => (
        <button
          key={tag}
          type="button"
          className={styles.suggestion}
          // onMouseDown: the box must not lose focus (and add the half-typed text) before the click lands
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChoose(tag)}
          disabled={disabled}
        >
          #{tag}
          <span>{count}</span>
        </button>
      ))}
    </div>
  );
}

interface TagInputProps {
  id: string;
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions?: AnswerOf<'GET /tags'>;
  disabled?: boolean;
}

// Tags of a transaction: the chosen ones as chips, a box to type a new one, and the tags used before as suggestions.
// value: array of tags, onChange(nextArray), suggestions: [{ tag, count }] from GET /tags (most used first).
// A tag is added with Enter, comma or space, or when the box loses focus (so a tag typed just before
// pressing Save is not lost). Backspace in the empty box removes the last tag.
export default function TagInput({ id, value, onChange, suggestions = [], disabled = false }: TagInputProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const full = value.length >= MAX_TAGS;

  function type(next: string) {
    setText(next);
    setError('');
  }

  function addTag(raw: string) {
    const tag = cleanTag(raw);
    if (!tag) return;
    if (!isTag(tag)) {
      setError(t('tags.invalid'));
      return;
    }
    type('');
    if (!full && !value.includes(tag)) onChange([...value, tag]);
  }

  const removeTag = (tag: string) => onChange(value.filter((other) => other !== tag));

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Japanese, Korean and Chinese are typed through an input method: its Enter and Space choose a word
    if (event.nativeEvent.isComposing) return;
    if (['Enter', ',', ' '].includes(event.key)) {
      // Enter must not submit the form; comma and space are not part of a tag
      event.preventDefault();
      addTag(text);
    } else if (event.key === 'Backspace' && text === '' && value.length > 0) {
      removeTag(value.at(-1)!);
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={error ? `${styles.box} ${styles.wrong}` : styles.box} onMouseDown={handleBoxPress}>
        <ChosenTags tags={value} onRemove={removeTag} disabled={disabled} />
        <input
          id={id}
          className={styles.input}
          value={text}
          onChange={(event) => type(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => addTag(text)}
          placeholder={full ? t('tags.upTo', { max: MAX_TAGS }) : value.length === 0 ? t('tags.placeholder') : ''}
          maxLength={21}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? problemId(id) : undefined}
          disabled={disabled || full}
        />
      </div>

      {error && <FieldProblem fieldId={id}>{error}</FieldProblem>}

      {!full && (
        <Suggestions suggestions={suggestions} chosen={value} typed={cleanTag(text)} onChoose={addTag} disabled={disabled} />
      )}
    </div>
  );
}
