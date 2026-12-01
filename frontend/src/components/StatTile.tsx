import type { ReactNode } from 'react';
import styles from './StatTile.module.css';

interface StatTileProps {
  label: string;
  figure: ReactNode;
  sub: ReactNode;
  icon: ReactNode;
  /** Turns the figure and the mark to the alert colour. */
  alert?: boolean;
}

export function StatTile({ label, figure, sub, icon, alert = false }: StatTileProps) {
  return (
    <section className={`${styles.tile} ${alert ? styles.alert : ''}`} aria-label={label}>
      <div>
        <p className={styles.label}>{label}</p>
        <p className={`num ${styles.figure}`}>{figure}</p>
        <p className={styles.sub}>{sub}</p>
      </div>
      <span className={styles.mark} aria-hidden="true">
        {icon}
      </span>
    </section>
  );
}
