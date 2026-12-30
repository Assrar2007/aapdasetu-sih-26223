import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => (
  <div className="empty-state" role="status">
    {icon && <div aria-hidden="true">{icon}</div>}
    <h3>{title}</h3>
    <p>{description}</p>
    {action && <div style={{ marginTop: 'var(--space-2)' }}>{action}</div>}
  </div>
);
