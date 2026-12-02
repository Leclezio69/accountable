import { formatMoney, plural } from '../../lib/format';
import { STAGE_INFO } from '../../lib/stages';
import type { Dashboard } from './queries';
import styles from './Dashboard.module.css';

/** The open pipeline's value, count and expected revenue, and one bar split by stage (DASH-1, DASH-4). */
export function OpenPipelinePanel({ dashboard }: { dashboard: Dashboard }) {
  const { open_pipeline: open, by_stage: stages } = dashboard;
  return (
    <section className={`panel ${styles.hero}`} aria-label="Open pipeline">
      <div className={styles.heroFigures}>
        <div>
          <p className={styles.label}>Open pipeline</p>
          <p className={`num ${styles.heroNumber}`} data-testid="open-pipeline">
            {formatMoney(open.value)}
          </p>
          <p className={styles.sub}>{plural(open.count, 'open deal')}</p>
        </div>
        <div>
          <p className={styles.label}>Expected revenue</p>
          <p className={`num ${styles.heroSecond}`} data-testid="expected-revenue">
            {formatMoney(open.expected_revenue)}
          </p>
          <p className={styles.sub}>Value times probability of close</p>
        </div>
      </div>
      <div className={styles.split} role="img" aria-label="Open pipeline by stage" data-testid="stage-bar">
        {stages
          .filter((stage) => stage.value > 0)
          .map((stage) => (
            <div
              key={stage.stage}
              style={{ flex: stage.value, background: STAGE_INFO[stage.stage].color }}
              title={`${STAGE_INFO[stage.stage].name}: ${formatMoney(stage.value)} in ${plural(stage.count, 'deal')}, ${formatMoney(stage.expected_revenue)} expected`}
            />
          ))}
      </div>
      <dl className={styles.stages}>
        {stages.map((stage) => (
          <div key={stage.stage}>
            <dt className={styles.stageName}>
              <span
                className={styles.stageDot}
                style={{ background: STAGE_INFO[stage.stage].color }}
                aria-hidden="true"
              />
              {STAGE_INFO[stage.stage].name}
              <span className={`num ${styles.stageCount}`}>{stage.count}</span>
            </dt>
            <dd className={`num ${styles.stageValue}`}>{formatMoney(stage.value)}</dd>
            <dd className={`num ${styles.stageExpected}`}>{formatMoney(stage.expected_revenue)} expected</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
