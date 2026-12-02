import { Cell, Funnel, FunnelChart as RechartsFunnel, Trapezoid, type FunnelTrapezoidItem } from 'recharts';
import { formatMoney, plural } from '../../lib/format';
import { STAGE_INFO } from '../../lib/stages';
import type { FunnelStep } from './queries';
import styles from './Dashboard.module.css';

const STEP_HEIGHT = 64;
// Each step is drawn this much shorter than its row, centred, leaving a gap between steps as in the chosen mockup.
const STEP_GAP = 18;

function Step(props: FunnelTrapezoidItem) {
  return <Trapezoid {...props} y={props.y + STEP_GAP / 2} height={props.height - STEP_GAP} />;
}

/**
 * Tapered steps from New to Won, each as wide as its share of New's value, with each step's name, value, count
 * and share beside it (DASH-5). Recharts draws the steps; the labels are HTML at the same row heights (Risk 11).
 */
export function FunnelChart({ steps }: { steps: FunnelStep[] }) {
  const height = STEP_HEIGHT * steps.length;
  const data = steps.map((step) => ({ ...step, name: STAGE_INFO[step.stage].name, plotted: Math.max(step.value, 1) }));
  return (
    <div className={styles.funnel}>
      <div className={styles.funnelShapes} aria-hidden="true">
        <RechartsFunnel
          responsive
          width="100%"
          height={height}
          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          accessibilityLayer={false}
        >
          <Funnel
            dataKey="plotted"
            nameKey="name"
            data={data}
            lastShapeType="rectangle"
            isAnimationActive={false}
            stroke="none"
            shape={Step}
          >
            {data.map((step) => (
              <Cell key={step.stage} fill={STAGE_INFO[step.stage].color} />
            ))}
          </Funnel>
        </RechartsFunnel>
      </div>
      <ol className={styles.funnelLabels} style={{ gridTemplateRows: `repeat(${steps.length}, ${STEP_HEIGHT}px)` }}>
        {steps.map((step) => (
          <li key={step.stage}>
            <span className={styles.funnelName}>{STAGE_INFO[step.stage].name}</span>
            <span className="num">{formatMoney(step.value)}</span>
            <span className={`num ${styles.funnelMeta}`}>
              {plural(step.count, 'deal')}, {step.share}%
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
