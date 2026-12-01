import React, { useCallback, useMemo, useState } from 'react';
import DropZone from './components/DropZone';
import ErrorBanner from './components/ErrorBanner';
import FileList from './components/FileList';
import { validateAndPartitionFiles } from './utils/fileUtils';
import './App.css';

/**
 * Main File Manager application component.
 * Keeps all selected files strictly in browser memory.
 */
export default function App() {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const handleFilesSelected = useCallback((incomingFiles) => {
    setSelectedFiles((prevFiles) => {
      const { accepted, rejected, duplicates } = validateAndPartitionFiles(
        incomingFiles,
        prevFiles
      );

      if (rejected.length > 0 || duplicates.length > 0) {
        setFeedback({ rejected, duplicates });
      } else {
        setFeedback(null);
      }

      if (accepted.length === 0) {
        return prevFiles;
      }

      return [...prevFiles, ...accepted];
    });
  }, []);

  const handleRemoveFile = useCallback((idToRemove) => {
    setSelectedFiles((prevFiles) =>
      prevFiles.filter((entry) => entry.id !== idToRemove)
    );
  }, []);

  const handleClearAll = useCallback(() => {
    setSelectedFiles([]);
    setFeedback(null);
  }, []);

  const handleDismissFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  const totalSize = useMemo(
    () => selectedFiles.reduce((sum, entry) => sum + (entry.file.size || 0), 0),
    [selectedFiles]
  );

  return (
    <div className="app-shell">
      <main className="dashboard-container">
        <section className="upload-card" aria-labelledby="app-heading">
          <header className="card-header">
            <div className="card-header__badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <div>
              <h1 id="app-heading" className="card-header__title">
                File Manager
              </h1>
              <p className="card-header__subtitle">
                Select and manage files from your device.
              </p>
            </div>
          </header>

          <DropZone onFilesSelected={handleFilesSelected} />

          <ErrorBanner feedback={feedback} onDismiss={handleDismissFeedback} />

          <FileList
            files={selectedFiles}
            totalSize={totalSize}
            onRemoveFile={handleRemoveFile}
            onClearAll={handleClearAll}
          />
        </section>
      </main>
    </div>
  );
}
