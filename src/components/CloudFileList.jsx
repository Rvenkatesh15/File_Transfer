import React from 'react';
import FileTypeIcon from './FileTypeIcon';
import { isChunkedStoragePath } from '../services/fileTransferService';
import { formatFileSize } from '../utils/fileUtils';

function formatTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Displays files persisted in Supabase Storage so they can be downloaded
 * from any computer or browser after deployment.
 */
export default function CloudFileList({
  isCloudEnabled,
  cloudFiles,
  isLoading,
  isBundlingZip,
  activeDownloadId,
  downloadProgress,
  activeDeleteId,
  cloudError,
  onRefresh,
  onDownloadFile,
  onDownloadAllAsZip,
  onDeleteFile,
}) {
  if (!isCloudEnabled) {
    return (
      <section className="cloud-section cloud-section--unconfigured" aria-label="Cloud transfer setup">
        <div className="cloud-header">
          <div>
            <h2 className="cloud-header__title">Shared Cloud Files</h2>
            <p className="cloud-header__subtitle">
              Connect Supabase to upload files (including ZIPs) and download them from another computer.
            </p>
          </div>
        </div>
        <div className="cloud-notice">
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your{' '}
          <code>.env</code> file or Vercel Environment Variables to enable cross-device downloads.
        </div>
      </section>
    );
  }

  return (
    <section className="cloud-section" aria-label="Shared cloud files">
      <div className="cloud-header">
        <div>
          <h2 className="cloud-header__title">Shared Cloud Files</h2>
          <p className="cloud-header__subtitle">
            Accessible across devices — download individual files or bundle all into a ZIP.
          </p>
        </div>

        <div className="cloud-header__actions">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={onRefresh}
            disabled={isLoading || isBundlingZip}
          >
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>

          {cloudFiles.length > 0 && (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={onDownloadAllAsZip}
              disabled={isBundlingZip || isLoading}
            >
              {isBundlingZip ? 'Creating ZIP...' : 'Download All as ZIP'}
            </button>
          )}
        </div>
      </div>

      {cloudError && (
        <div className="cloud-error" role="alert">
          {cloudError}
        </div>
      )}

      {isLoading && cloudFiles.length === 0 ? (
        <p className="cloud-empty">Loading shared files...</p>
      ) : cloudFiles.length === 0 ? (
        <p className="cloud-empty">
          No cloud files uploaded yet. Select files above and click <strong>Upload to Cloud</strong>.
        </p>
      ) : (
        <ul className="file-list">
          {cloudFiles.map((record) => {
            const isDownloading = activeDownloadId === record.id;
            const isDeleting = activeDeleteId === record.id;
            const isSplit = isChunkedStoragePath(record.storage_path);
            const uploadedAt = formatTimestamp(record.created_at);

            return (
              <li key={record.id} className="file-card">
                <div className="file-card__main">
                  <FileTypeIcon
                    category={record.file_category || 'unknown'}
                    label={record.file_type}
                  />
                  <div className="file-card__details">
                    <p className="file-card__name" title={record.file_name}>
                      {record.file_name}
                    </p>
                    <div className="file-card__meta">
                      <span className="file-badge">{record.file_type}</span>
                      {isSplit && (
                        <span className="file-badge file-badge--split">
                          Multi-part
                        </span>
                      )}
                      <span className="file-card__size">
                        {formatFileSize(Number(record.file_size || 0))}
                      </span>
                      {uploadedAt && (
                        <>
                          <span className="file-card__dot" aria-hidden="true">
                            •
                          </span>
                          <span className="file-card__time">{uploadedAt}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="file-card__actions">
                  <button
                    type="button"
                    className="btn btn--secondary btn--xs"
                    onClick={() => onDownloadFile(record)}
                    disabled={isDownloading || isDeleting}
                    aria-label={`Download ${record.file_name}`}
                  >
                    {isDownloading
                      ? downloadProgress?.totalChunks > 1
                        ? `Downloading (${downloadProgress.progress}%)...`
                        : 'Downloading...'
                      : 'Download'}
                  </button>

                  <button
                    type="button"
                    className="btn-remove"
                    onClick={() => onDeleteFile(record)}
                    disabled={isDeleting || isDownloading}
                    aria-label={`Delete ${record.file_name} from cloud`}
                    title={`Delete ${record.file_name}`}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                    <span className="btn-remove__text">
                      {isDeleting ? 'Deleting...' : 'Delete'}
                    </span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
