import { formatNumber, vndGap, vndSymbol } from '../../utils/format.js';

// An amount for a large font, with its unit in a smaller one (<small>, whose look each place has of its own)
export default function LargeAmount({ value }) {
  return (
    <>
      {formatNumber(value)}
      <small>
        {vndGap()}
        {vndSymbol()}
      </small>
    </>
  );
}
