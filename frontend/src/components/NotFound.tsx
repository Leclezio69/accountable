import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { ModeToggle } from './ModeToggle';
import styles from './NotFound.module.css';

interface NotFoundProps {
  /** Such as "organization". */
  kind: string;
  backTo: string;
  backLabel: string;
}

/** Shown for a link to a record that doesn't exist (UI-5). */
export function NotFound({ kind, backTo, backLabel }: NotFoundProps) {
  return (
    <section className={`panel ${styles.notFound}`} aria-labelledby="not-found-title">
      <div className={styles.titleRow}>
        <h1 id="not-found-title" className="page-title">
          Not found
        </h1>
        <ModeToggle />
      </div>
      <p className="muted">That {kind} doesn't exist. It may have been deleted.</p>
      <Link to={backTo} className="button button-secondary">
        <ArrowLeft size={18} aria-hidden="true" />
        {backLabel}
      </Link>
    </section>
  );
}
