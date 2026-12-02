import React, { useMemo, useRef, useState } from 'react';
import { countLines, MAX_SNIPPET_LINES } from '../services/fileTransferService';

/**
 * Shared code/text box allowing up to 1,000 lines of code to be pasted on one PC,
 * synced via Supabase, copied on another PC, cleared locally, or deleted from cloud.
 */
export default function CodeSnippet({
  codeText,
  onCodeChange,
  onClear,
  onSaveToCloud,
  onDeleteFromCloud,
  onRefresh,
  isCloudEnabled,
  hasCloudSnippet = false,
  isLoading = false,
  isSaving = false,
  isDeleting = false,
  snippetError = '',
  snippetNotice = '',
  lastUpdatedAt = '',
}) {
  const textareaRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const lineCount = useMemo(() => countLines(codeText), [codeText]);
  const isOverLimit = lineCount > MAX_SNIPPET_LINES;
  const isBusy = isSaving || isDeleting;

  const formattedUpdated = useMemo(() => {
    if (!lastUpdatedAt) return '';
    const date = new Date(lastUpdatedAt);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [lastUpdatedAt]);

  const handleCopy = async () => {
    if (!codeText) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codeText);
      } else if (textareaRef.current) {
        textareaRef.current.select();
        document.execCommand('copy');
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      if (textareaRef.current) {
        textareaRef.current.select();
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  return (
    <section className="snippet-section" aria-label="Shared code snippet">
      <div className="cloud-header">
        <div>
          <h2 className="cloud-header__title">Shared Code Box</h2>
          <p className="cloud-header__subtitle">
            Paste up to {MAX_SNIPPET_LINES.toLocaleString()} lines of code on one PC and copy it on another.
          </p>
        </div>

        <div className="snippet-meta">
          <span
            className={`line-counter ${isOverLimit ? 'line-counter--error' : ''}`}
            data-testid="snippet-line-count"
          >
            {lineCount.toLocaleString()} / {MAX_SNIPPET_LINES.toLocaleString()} lines
          </span>
          {formattedUpdated && (
            <span className="snippet-updated">Saved {formattedUpdated}</span>
          )}
        </div>
      </div>

      <textarea
        ref={textareaRef}
        className={`code-textarea ${isOverLimit ? 'code-textarea--error' : ''}`}
        aria-label="Code snippet text box"
        placeholder={`Paste your code here (up to ${MAX_SNIPPET_LINES.toLocaleString()} lines)...`}
        value={codeText}
        onChange={(event) => onCodeChange(event.target.value)}
        spellCheck={false}
        rows={10}
      />

      {isOverLimit && (
        <div className="cloud-error" role="alert">
          Code exceeds the {MAX_SNIPPET_LINES.toLocaleString()}-line limit (
          {lineCount.toLocaleString()} lines). Remove extra lines before saving.
        </div>
      )}

      {snippetError && (
        <div className="cloud-error" role="alert">
          {snippetError}
        </div>
      )}

      {snippetNotice && (
        <div className="notice-success" role="status">
          <span>{snippetNotice}</span>
        </div>
      )}

      <div className="snippet-actions">
        <div className="snippet-actions__group">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={handleCopy}
            disabled={!codeText}
          >
            {copied ? 'Copied!' : 'Copy Code'}
          </button>

          <button
            type="button"
            className="btn btn--ghost-danger"
            onClick={onClear}
            disabled={!codeText || isBusy}
          >
            Clear
          </button>
        </div>

        {isCloudEnabled && (
          <div className="snippet-actions__group">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={onRefresh}
              disabled={isLoading || isBusy}
            >
              {isLoading ? 'Refreshing...' : 'Refresh Code'}
            </button>

            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={onSaveToCloud}
              disabled={isBusy || !codeText || isOverLimit}
            >
              {isSaving ? 'Saving...' : 'Save Code to Cloud'}
            </button>

            <button
              type="button"
              className="btn-remove"
              onClick={onDeleteFromCloud}
              disabled={!hasCloudSnippet || isBusy || isLoading}
              aria-label="Delete code from cloud"
              title="Delete saved code from Supabase"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
              <span className="btn-remove__text">
                {isDeleting ? 'Deleting...' : 'Delete'}
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
