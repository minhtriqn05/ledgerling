import { Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import ChartTooltip from '../../components/Chart/ChartTooltip.jsx';
import { TOOLTIP_PROPS, useChartAnimation } from '../../components/Chart/chartParts.js';

// A screen without hover: a phone or a tablet, used with a finger
const TOUCH_SCREEN = '(hover: none)';

// The ring of CategoryDonut, in the style of docs/ui-style.md §9.
// The card of a segment follows the mouse over the segment. With a finger it opens on a tap (trigger "click"): right
// after a tap Chrome moves its idea of the mouse away from the segment, and the card of a hover went away again at once.
export default function DonutRing({ data, tooltipActive }) {
  const animation = useChartAnimation('dashboard-donut', data);
  const touch = useMediaQuery(TOUCH_SCREEN);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data.map((c) => ({ ...c, fill: c.color }))}
          dataKey="total"
          nameKey="name"
          innerRadius="74%"
          outerRadius="100%"
          paddingAngle={data.length > 1 ? 4 : 0}
          cornerRadius={9}
          startAngle={90}
          endAngle={-270}
          stroke="none"
          {...animation}
        />
        <Tooltip {...TOOLTIP_PROPS} trigger={touch ? 'click' : 'hover'} active={tooltipActive} content={<ChartTooltip hideLabel center />} />
      </PieChart>
    </ResponsiveContainer>
  );
}
