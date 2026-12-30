import { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  /** rendered to the left of the title, e.g. a back button */
  leading?: ReactNode;
}

export function PageHeader({ title, subtitle, action, leading }: PageHeaderProps) {
  return (
    <div className="flex items-start justify-between mb-7">
      <div className="flex items-center gap-3">
        {leading}
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem', fontWeight: 700, color: 'var(--navy)' }}>
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="flex gap-3 items-center">{action}</div>}
    </div>
  );
}
