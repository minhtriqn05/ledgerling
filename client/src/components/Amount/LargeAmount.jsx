import { formatNumber, vndGap, vndSymbol } from '../../utils/format.js';

// A line may break only after a group separator (20,|800,|000), so a very large amount wraps by groups of digits
// instead of leaving its card. An amount that fits stays on one line.
const breakAfterSeparators = (text) => text.split(/(?<=[^\d−])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

// An amount for a large font, with its unit in a smaller one (<small>, whose look each place has of its own)
export default function LargeAmount({ value }) {
  return (
    <>
      {breakAfterSeparators(formatNumber(value))}
      <small>
        {vndGap()}
        {vndSymbol()}
      </small>
    </>
  );
}
