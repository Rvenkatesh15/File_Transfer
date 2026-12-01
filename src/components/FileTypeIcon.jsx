import React from 'react';

const CATEGORY_COLORS = {
  pdf: { bg: '#FEE2E2', fg: '#DC2626' },
  document: { bg: '#DBEAFE', fg: '#2563EB' },
  spreadsheet: { bg: '#DCFCE7', fg: '#16A34A' },
  code: { bg: '#FEF3C7', fg: '#D97706' },
  archive: { bg: '#EDE9FE', fg: '#7C3AED' },
  image: { bg: '#FCE7F3', fg: '#DB2777' },
  text: { bg: '#F1F5F9', fg: '#475569' },
  unknown: { bg: '#F1F5F9', fg: '#64748B' },
};

/**
 * Renders a crisp inline SVG icon tailored to the file's category.
 */
export default function FileTypeIcon({ category = 'text', label = '' }) {
  const palette = CATEGORY_COLORS[category] || CATEGORY_COLORS.unknown;

  return (
    <div
      className="file-icon"
      style={{ backgroundColor: palette.bg, color: palette.fg }}
      aria-hidden="true"
    >
      {category === 'image' ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M21 15l-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18" />
        </svg>
      ) : category === 'archive' ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z" />
          <path d="M12 4v16" />
          <path d="M10 8h2M12 11h2M10 14h2" />
        </svg>
      ) : category === 'code' ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M10 13l-2 2 2 2M14 13l2 2-2 2" />
        </svg>
      ) : category === 'spreadsheet' ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8M8 17h8M12 13v4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8M8 17h5" />
        </svg>
      )}
      {label ? <span className="sr-only">{label}</span> : null}
    </div>
  );
}
