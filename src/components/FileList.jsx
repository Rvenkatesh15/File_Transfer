import React from 'react';
import FileTypeIcon from './FileTypeIcon';
import { formatFileSize } from '../utils/fileUtils';
import { SUPABASE_CHUNK_SIZE_BYTES } from '../services/fileTransferService';

/**
 * Displays the summary bar, empty state, and locally selected files ready for upload.
 */
export default function FileList({
  files,
  totalSize,
  onRemoveFile,
  onClearAll,
  onUploadToCloud,
  isUploading = false,
  uploadProgress = null,
  isCloudEnabled = false,
}) {
  if (files.length === 0) {
    return (
      <section className="empty-state" aria-label="No files selected">
        <div className="empty-state__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
            <polyline points="13 2 13 9 20 9" />
          </svg>
        </div>
        <h2 className="empty-state__title">No files selected yet</h2>
        <p className="empty-state__text">
          Choose files from your device or drag and drop them above to view and manage them here.
        </p>
      </section>
    );
  }

  const fileCountLabel = files.length === 1 ? '1 file' : `${files.length} files`;
  const hasLargeFile = files.some(
    (entry) => entry.file.size > SUPABASE_CHUNK_SIZE_BYTES
  );

  return (
    <section className="file-section" aria-label="Selected files">
      <div className="summary-bar">
        <div className="summary-bar__stats">
          <span className="summary-stat">
            <span className="summary-stat__label">Selected:</span>{' '}
            <strong data-testid="total-file-count">{fileCountLabel}</strong>
          </span>
          <span className="summary-bar__divider" aria-hidden="true">
            •
          </span>
          <span className="summary-stat">
            <span className="summary-stat__label">Total size:</span>{' '}
            <strong data-testid="total-file-size">{formatFileSize(totalSize)}</strong>
          </span>
        </div>

        <div className="summary-bar__actions">
          <button
            type="button"
            className="btn btn--ghost-danger"
            onClick={onClearAll}
            disabled={isUploading}
          >
            Clear All
          </button>

          {isCloudEnabled && (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={onUploadToCloud}
              disabled={isUploading}
            >
              {isUploading
                ? `Uploading (${uploadProgress?.progress ?? 0}%)...`
                : 'Upload to Cloud'}
            </button>
          )}
        </div>
      </div>

      {isCloudEnabled && hasLargeFile && (
        <p className="size-hint" role="note">
          Files over 45 MB will be automatically split into 45 MB parts for Supabase Free and reassembled when downloaded (1 GB total storage limit).
        </p>
      )}

      {isUploading && uploadProgress && (
        <div className="upload-progress" aria-live="polite">
          <div className="upload-progress__header">
            <span className="upload-progress__name" title={uploadProgress.fileName}>
              Uploading {uploadProgress.fileName}
              {uploadProgress.totalChunks > 1
                ? ` (Part ${uploadProgress.chunkIndex}/${uploadProgress.totalChunks})`
                : ''}
            </span>
            <span className="upload-progress__percent">
              {uploadProgress.progress}%
            </span>
          </div>
          <div className="upload-progress__track">
            <div
              className="upload-progress__fill"
              style={{ width: `${uploadProgress.progress}%` }}
            />
          </div>
        </div>
      )}

      <ul className="file-list">
        {files.map(({ id, file, typeInfo }) => {
          const willAutoSplit = file.size > SUPABASE_CHUNK_SIZE_BYTES;
          return (
            <li key={id} className="file-card">
              <div className="file-card__main">
                <FileTypeIcon category={typeInfo.category} label={typeInfo.label} />
                <div className="file-card__details">
                  <p className="file-card__name" title={file.name}>
                    {file.name}
                  </p>
                  <div className="file-card__meta">
                    <span className="file-badge">{typeInfo.label}</span>
                    <span className="file-card__type-desc">{typeInfo.description}</span>
                    <span className="file-card__dot" aria-hidden="true">
                      •
                    </span>
                    <span className="file-card__size">{formatFileSize(file.size)}</span>
                    {isCloudEnabled && willAutoSplit && (
                      <span className="file-badge file-badge--split">
                        Auto-split
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn-remove"
                onClick={() => onRemoveFile(id)}
                disabled={isUploading}
                aria-label={`Remove ${file.name}`}
                title={`Remove ${file.name}`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                <span className="btn-remove__text">Remove</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
