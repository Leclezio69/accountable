import { Check, Clock } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { errorMessage } from '../../lib/api';
import { formatLongDate, formatMoney, plural } from '../../lib/format';
import styles from './Dashboard.module.css';
import { FollowUpsPanel } from './FollowUpsPanel';
import { FunnelChart } from './FunnelChart';
import { OpenPipelinePanel } from './OpenPipelinePanel';
import { useDashboard } from './queries';
import { RecentActivityPanel } from './RecentActivityPanel';
import { RevenueChart } from './RevenueChart';
import { WonChart } from './WonChart';

/** How sales are going at a glance, on a 12-column grid (spec 2.6, Dashboard). */
export function DashboardPage() {
  const { data: dashboard, isPending, error } = useDashboard();

  return (
    <>
      <PageHeader title="Dashboard">
        {dashboard && <p className="accent">{formatLongDate(dashboard.today)}</p>}
      </PageHeader>
      {/* A failed refresh keeps the last data, so it stays on screen (UI-4). */}
      {!dashboard ? (
        isPending ? (
          <p className="muted">Loading the dashboard…</p>
        ) : (
          <p role="alert">{errorMessage(error)}</p>
        )
      ) : (
        <div className={styles.grid}>
          <OpenPipelinePanel dashboard={dashboard} />
          <div className={styles.tiles}>
            <StatTile
              label="Won this month"
              figure={<span data-testid="won-this-month">{formatMoney(dashboard.won_this_month.value)}</span>}
              sub={`${plural(dashboard.won_this_month.count, 'deal')}, ${formatMoney(dashboard.won_last_month.value)} last month`}
              icon={<Check size={18} aria-hidden="true" />}
            />
            <StatTile
              label="Overdue follow-ups"
              figure={<span data-testid="overdue-count">{dashboard.follow_up_counts.overdue}</span>}
              sub={<span data-testid="due-today">{dashboard.follow_up_counts.due_today} more due today</span>}
              icon={<Clock size={18} aria-hidden="true" />}
              alert={dashboard.follow_up_counts.overdue > 0}
            />
          </div>
          <section className={`panel ${styles.revenue}`} aria-labelledby="revenue-title">
            <div className="panel-head">
              <h2 id="revenue-title" className="panel-title">
                Revenue won
              </h2>
              <span className="muted">Last 12 months</span>
            </div>
            <div data-testid="revenue-chart">
              <RevenueChart months={dashboard.won_by_month} />
            </div>
          </section>
          <section className={`panel ${styles.funnelPanel}`} aria-labelledby="funnel-title">
            <div className="panel-head">
              <h2 id="funnel-title" className="panel-title">
                Sales funnel
              </h2>
              <span className="muted">All deals</span>
            </div>
            <div data-testid="funnel-chart">
              <FunnelChart steps={dashboard.funnel} />
            </div>
          </section>
          <section className={`panel ${styles.third}`} aria-labelledby="won-title">
            <div className="panel-head">
              <h2 id="won-title" className="panel-title">
                Deals won
              </h2>
              <span className="muted">Last 12 months</span>
            </div>
            <div data-testid="won-chart">
              <WonChart months={dashboard.won_by_month} />
            </div>
          </section>
          <FollowUpsPanel dashboard={dashboard} />
          <RecentActivityPanel dashboard={dashboard} />
        </div>
      )}
    </>
  );
}
