import React from 'react';

/**
 * Dismissible alert banner for file validation errors or duplicate notices.
 */
export default function ErrorBanner({ feedback, onDismiss }) {
  if (!feedback) return null;

  const { rejected = [], duplicates = [] } = feedback;
  if (rejected.length === 0 && duplicates.length === 0) return null;

  return (
    <div className="alert" role="alert" aria-live="polite">
      <div className="alert__content">
        <div className="alert__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>

        <div className="alert__messages">
          {rejected.length > 0 && (
            <div className="alert__group">
              <p className="alert__heading">
                {rejected.length === 1
                  ? '1 file could not be added:'
                  : `${rejected.length} files could not be added:`}
              </p>
              <ul className="alert__list">
                {rejected.map((item, idx) => (
                  <li key={`${item.name}-${idx}`}>
                    <strong>{item.name}</strong> — {item.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {duplicates.length > 0 && (
            <p className="alert__note">
              Skipped duplicate {duplicates.length === 1 ? 'file' : 'files'}:{' '}
              {duplicates.join(', ')}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        className="alert__dismiss"
        onClick={onDismiss}
        aria-label="Dismiss notification"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}
