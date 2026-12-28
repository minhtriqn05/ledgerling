import { useState } from 'react';
import Button from '../../components/Button/Button.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import RemovableChip from '../../components/RemovableChip/RemovableChip.tsx';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';
import Select from '../../components/Select/Select.tsx';
import Chip from '../../components/Chip/Chip.tsx';
import Switch from '../../components/Switch/Switch.tsx';
import Row from './Row.tsx';

const VARIANTS = ['primary', 'secondary', 'danger'] as const;
const SIDES = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];
const CITIES = [
  { value: 'hue', label: 'Huế' },
  { value: 'sapa', label: 'Sa Pa' },
  { value: 'mucangchai', label: 'Mù Cang Chải' },
];
const nothing = () => {};

export default function Controls() {
  const [side, setSide] = useState('expense');
  const [city, setCity] = useState('hue');
  const [on, setOn] = useState(true);

  return (
    <>
      {VARIANTS.map((variant) => (
        <Row key={variant} name={`Button, ${variant}`}>
          <Button variant={variant}>Save</Button>
          <Button variant={variant} icon="plus">
            Add transaction
          </Button>
          <Button variant={variant} size="sm">
            Small
          </Button>
          <Button variant={variant} disabled>
            Locked
          </Button>
        </Row>
      ))}
      <Row name="Icon button">
        <IconButton icon="edit" label="Edit" />
        <IconButton icon="trash" danger label="Delete" />
        <IconButton icon="more" label="More" disabled />
      </Row>
      <Row name="Segmented control">
        <SegmentedControl label="Kind" options={SIDES} value={side} onChange={setSide} />
        <SegmentedControl label="Kind, locked" options={SIDES} value={side} onChange={nothing} disabled />
      </Row>
      <Row name="Select">
        <Select label="City" options={CITIES} value={city} onChange={setCity} />
        <Select label="City, as a pill" variant="pill" options={CITIES} value={city} onChange={setCity} />
        <Select label="City, locked" options={CITIES} value={city} onChange={nothing} disabled />
      </Row>
      <Row name="Switch and checkbox">
        <Switch aria-label="On or off" checked={on} onChange={setOn} />
        <Switch aria-label="The other way round" checked={!on} onChange={(checked) => setOn(!checked)} />
        <input type="checkbox" aria-label="Ticked or not" checked={on} onChange={(event) => setOn(event.target.checked)} />
        <input type="checkbox" aria-label="Locked" checked disabled readOnly />
      </Row>
      <Row name="Chips">
        <RemovableChip removeLabel="Remove the tag" onRemove={nothing}>
          #dalat
        </RemovableChip>
        <Chip chosen onClick={nothing}>
          Chosen
        </Chip>
        <Chip chosen={false} onClick={nothing}>
          Not chosen
        </Chip>
      </Row>
    </>
  );
}
