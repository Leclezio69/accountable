import type { ReactNode } from 'react';
import { ModeToggle } from './ModeToggle';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: string;
  /** Shown after the title in muted type, such as a count. */
  meta?: ReactNode;
  /** Shown on the right of the same row, such as an Add button or figures, before the mode toggle. */
  children?: ReactNode;
}

/** The title row. The mode toggle is always last on the right, even while the page's data loads (spec 2.6). */
export function PageHeader({ title, meta, children }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <h1 className="page-title">{title}</h1>
        {meta !== undefined && <span className={styles.meta}>{meta}</span>}
      </div>
      <div className={styles.side}>
        {children}
        <ModeToggle />
      </div>
    </header>
  );
}
