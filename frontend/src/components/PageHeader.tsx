import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: string;
  /** Shown after the title in muted type, such as a count. */
  meta?: ReactNode;
  /** Shown on the right of the same row, such as an Add button or figures. */
  children?: ReactNode;
}

export function PageHeader({ title, meta, children }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.titleRow}>
        <h1 className="page-title">{title}</h1>
        {meta !== undefined && <span className={styles.meta}>{meta}</span>}
      </div>
      {children && <div className={styles.side}>{children}</div>}
    </header>
  );
}
