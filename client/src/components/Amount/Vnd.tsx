import { formatVnd } from '../../utils/format.ts';
import Skeleton from '../Skeleton/Skeleton.tsx';

// An amount in a line of text. While it is on its way (undefined) its place is kept.
export default function Vnd({ value }: { value?: number }) {
  return value === undefined ? <Skeleton inline width="6em" /> : formatVnd(value);
}
