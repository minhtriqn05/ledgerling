import { formatVnd } from '../../utils/format.js';
import Skeleton from '../Skeleton/Skeleton.jsx';

// An amount in a line of text. While it is on its way (undefined) its place is kept.
export default function Vnd({ value }) {
  return value === undefined ? <Skeleton inline width="6em" /> : formatVnd(value);
}
