import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_TAGS, isTag } from '../../utils/tags.js';
import RemovableChip from '../RemovableChip/RemovableChip.jsx';
import styles from './TagInput.module.css';

const MAX_SUGGESTIONS = 6;

// Typed text -> the tag it means: trimmed, lower case, without a leading #  ("#Work " -> "work")
export function cleanTag(text) {
  return text.trim().replace(/^#/, '').toLowerCase();
}

// The chosen tags, each with a button that takes it away
function ChosenTags({ tags, onRemove, disabled }) {
  const { t } = useTranslation();
  return tags.map((tag) => (
    <RemovableChip key={tag} removeLabel={t('tags.remove', { tag })} onRemove={() => onRemove(tag)} disabled={disabled}>
      #{tag}
    </RemovableChip>
  ));
}

// The tags used before that fit what is typed and are not chosen yet, each with how often it was used
function Suggestions({ suggestions, chosen, typed, onChoose, disabled }) {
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

// Tags of a transaction: the chosen ones as chips, a box to type a new one, and the tags used before as suggestions.
// value: array of tags, onChange(nextArray), suggestions: [{ tag, count }] from GET /tags (most used first).
// A tag is added with Enter, comma or space, or when the box loses focus (so a tag typed just before
// pressing Save is not lost). Backspace in the empty box removes the last tag.
export default function TagInput({ id, value, onChange, suggestions = [], disabled = false }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const full = value.length >= MAX_TAGS;

  function type(next) {
    setText(next);
    setError('');
  }

  function addTag(raw) {
    const tag = cleanTag(raw);
    if (!tag) return;
    if (!isTag(tag)) {
      setError(t('tags.invalid'));
      return;
    }
    type('');
    if (!full && !value.includes(tag)) onChange([...value, tag]);
  }

  const removeTag = (tag) => onChange(value.filter((other) => other !== tag));

  function handleKeyDown(event) {
    // Japanese, Korean and Chinese are typed through an input method: its Enter and Space choose a word
    if (event.nativeEvent.isComposing) return;
    if (['Enter', ',', ' '].includes(event.key)) {
      // Enter must not submit the form; comma and space are not part of a tag
      event.preventDefault();
      addTag(text);
    } else if (event.key === 'Backspace' && text === '' && value.length > 0) {
      removeTag(value.at(-1));
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.box}>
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
          disabled={disabled || full}
        />
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {!full && (
        <Suggestions suggestions={suggestions} chosen={value} typed={cleanTag(text)} onChoose={addTag} disabled={disabled} />
      )}
    </div>
  );
}
