import React, { useCallback, useEffect, useMemo, useState } from 'react';
import CloudFileList from './components/CloudFileList';
import CodeSnippet from './components/CodeSnippet';
import DropZone from './components/DropZone';
import ErrorBanner from './components/ErrorBanner';
import FileList from './components/FileList';
import LoginForm from './components/LoginForm';
import {
  getCurrentSession,
  signInWithCredentials,
  signOutUser,
  subscribeToAuthChanges,
} from './services/authService';
import {
  deleteSharedFile,
  deleteSharedSnippet,
  downloadAllSharedAsZip,
  downloadSharedFile,
  getSharedSnippet,
  listSharedFiles,
  saveSharedSnippet,
  uploadFilesToCloud,
} from './services/fileTransferService';
import { isSupabaseConfigured } from './services/supabaseClient';
import { validateAndPartitionFiles } from './utils/fileUtils';
import './App.css';

/**
 * Main File Manager application component.
 * Supports local in-memory file management and optional Supabase cloud transfer
 * so files (including ZIPs) can be uploaded and downloaded from any computer.
 */
export default function App() {
  const [session, setSession] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(isSupabaseConfigured);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [uploadNotice, setUploadNotice] = useState(null);

  const [cloudFiles, setCloudFiles] = useState([]);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [isBundlingZip, setIsBundlingZip] = useState(false);
  const [activeDownloadId, setActiveDownloadId] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(null);
  const [activeDeleteId, setActiveDeleteId] = useState(null);
  const [cloudError, setCloudError] = useState('');

  const [codeText, setCodeText] = useState('');
  const [hasCloudSnippet, setHasCloudSnippet] = useState(false);
  const [isLoadingSnippet, setIsLoadingSnippet] = useState(false);
  const [isSavingSnippet, setIsSavingSnippet] = useState(false);
  const [isDeletingSnippet, setIsDeletingSnippet] = useState(false);
  const [snippetError, setSnippetError] = useState('');
  const [snippetNotice, setSnippetNotice] = useState('');
  const [snippetUpdatedAt, setSnippetUpdatedAt] = useState('');

  const resetWorkspaceState = useCallback(() => {
    setSelectedFiles([]);
    setFeedback(null);
    setUploadNotice(null);
    setCloudFiles([]);
    setCloudError('');
    setCodeText('');
    setHasCloudSnippet(false);
    setSnippetError('');
    setSnippetNotice('');
    setSnippetUpdatedAt('');
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsCheckingAuth(false);
      return undefined;
    }

    let isMounted = true;

    getCurrentSession()
      .then((activeSession) => {
        if (isMounted) {
          setSession(activeSession);
        }
      })
      .catch((error) => {
        if (isMounted) {
          setAuthError(error.message || 'Unable to verify authentication.');
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      });

    const unsubscribe = subscribeToAuthChanges((nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      if (!nextSession) {
        resetWorkspaceState();
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [resetWorkspaceState]);

  const loadCloudFiles = useCallback(async () => {
    if (!isSupabaseConfigured || !session) return;

    setIsLoadingCloud(true);
    setCloudError('');
    try {
      const files = await listSharedFiles();
      setCloudFiles(files);
    } catch (error) {
      setCloudError(error.message || 'Unable to load shared cloud files.');
    } finally {
      setIsLoadingCloud(false);
    }
  }, [session]);

  const loadSharedSnippet = useCallback(async () => {
    if (!isSupabaseConfigured || !session) return;

    setIsLoadingSnippet(true);
    setSnippetError('');
    try {
      const snippet = await getSharedSnippet();
      if (snippet) {
        setCodeText(snippet.content || '');
        setSnippetUpdatedAt(snippet.updated_at || '');
        setHasCloudSnippet(true);
      } else {
        setHasCloudSnippet(false);
      }
    } catch (error) {
      setSnippetError(error.message || 'Unable to load shared code snippet.');
    } finally {
      setIsLoadingSnippet(false);
    }
  }, [session]);

  useEffect(() => {
    if (!isSupabaseConfigured || !session) return;
    loadCloudFiles();
    loadSharedSnippet();
  }, [session, loadCloudFiles, loadSharedSnippet]);

  const handleSignIn = useCallback(async (email, password) => {
    setIsSigningIn(true);
    setAuthError('');
    try {
      const nextSession = await signInWithCredentials(email, password);
      setSession(nextSession);
    } catch (error) {
      setAuthError(error.message || 'Invalid email or password.');
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError('');
    try {
      await signOutUser();
      setSession(null);
      resetWorkspaceState();
    } catch (error) {
      setCloudError(error.message || 'Failed to sign out.');
    }
  }, [resetWorkspaceState]);

  const handleFilesSelected = useCallback((incomingFiles) => {
    const fileArray = Array.from(incomingFiles || []);
    if (fileArray.length === 0) return;

    setUploadNotice(null);
    setSelectedFiles((prevFiles) => {
      const { accepted, rejected, duplicates } = validateAndPartitionFiles(
        fileArray,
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
    setUploadNotice(null);
  }, []);

  const handleDismissFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  const handleUploadToCloud = useCallback(async () => {
    if (selectedFiles.length === 0 || !isSupabaseConfigured) return;

    setIsUploading(true);
    setUploadProgress(null);
    setCloudError('');
    setUploadNotice(null);

    try {
      const { uploaded, failed } = await uploadFilesToCloud(selectedFiles, {
        onProgress: (info) => setUploadProgress(info),
      });

      if (uploaded.length > 0) {
        setCloudFiles((prev) => [...uploaded, ...prev]);
        const uploadedIds = new Set(
          selectedFiles
            .filter((entry) =>
              uploaded.some((item) => item.file_name === entry.file.name)
            )
            .map((entry) => entry.id)
        );
        setSelectedFiles((prev) =>
          prev.filter((entry) => !uploadedIds.has(entry.id))
        );
        setUploadNotice(
          uploaded.length === 1
            ? `Uploaded "${uploaded[0].file_name}" to cloud storage.`
            : `Uploaded ${uploaded.length} files to cloud storage.`
        );
      }

      if (failed.length > 0) {
        setFeedback({ rejected: failed, duplicates: [] });
      }
    } catch (error) {
      setCloudError(error.message || 'Failed to upload files to cloud.');
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  }, [selectedFiles]);

  const handleDownloadCloudFile = useCallback(async (record) => {
    setActiveDownloadId(record.id);
    setDownloadProgress(null);
    setCloudError('');
    try {
      await downloadSharedFile(record, (info) => setDownloadProgress(info));
    } catch (error) {
      setCloudError(error.message || 'Download failed.');
    } finally {
      setActiveDownloadId(null);
      setDownloadProgress(null);
    }
  }, []);

  const handleDownloadAllAsZip = useCallback(async () => {
    setIsBundlingZip(true);
    setCloudError('');
    try {
      await downloadAllSharedAsZip(cloudFiles);
    } catch (error) {
      setCloudError(error.message || 'Failed to bundle ZIP download.');
    } finally {
      setIsBundlingZip(false);
    }
  }, [cloudFiles]);

  const handleDeleteCloudFile = useCallback(async (record) => {
    setActiveDeleteId(record.id);
    setCloudError('');
    try {
      await deleteSharedFile(record);
      setCloudFiles((prev) => prev.filter((item) => item.id !== record.id));
    } catch (error) {
      setCloudError(error.message || 'Failed to delete file.');
    } finally {
      setActiveDeleteId(null);
    }
  }, []);

  const handleCodeChange = useCallback((nextValue) => {
    setCodeText(nextValue);
    setSnippetError('');
    setSnippetNotice('');
  }, []);

  const handleClearSnippet = useCallback(() => {
    setCodeText('');
    setSnippetError('');
    setSnippetNotice('');
  }, []);

  const handleSaveSnippet = useCallback(async () => {
    if (!isSupabaseConfigured) return;

    setIsSavingSnippet(true);
    setSnippetError('');
    setSnippetNotice('');
    try {
      const saved = await saveSharedSnippet(codeText);
      setSnippetUpdatedAt(saved?.updated_at || new Date().toISOString());
      setHasCloudSnippet(true);
      setSnippetNotice('Code snippet saved to cloud.');
    } catch (error) {
      setSnippetError(error.message || 'Failed to save code snippet.');
    } finally {
      setIsSavingSnippet(false);
    }
  }, [codeText]);

  const handleDeleteSnippet = useCallback(async () => {
    if (!isSupabaseConfigured) return;

    setIsDeletingSnippet(true);
    setSnippetError('');
    setSnippetNotice('');
    try {
      await deleteSharedSnippet();
      setCodeText('');
      setSnippetUpdatedAt('');
      setHasCloudSnippet(false);
      setSnippetNotice('Code snippet deleted from cloud.');
    } catch (error) {
      setSnippetError(error.message || 'Failed to delete code snippet.');
    } finally {
      setIsDeletingSnippet(false);
    }
  }, []);

  const totalSize = useMemo(
    () => selectedFiles.reduce((sum, entry) => sum + (entry.file.size || 0), 0),
    [selectedFiles]
  );

  if (isSupabaseConfigured && isCheckingAuth) {
    return (
      <div className="app-shell">
        <main className="dashboard-container dashboard-container--auth">
          <section className="upload-card auth-card" aria-label="Loading session">
            <p className="auth-loading">Checking authentication...</p>
          </section>
        </main>
      </div>
    );
  }

  if (isSupabaseConfigured && !session) {
    return (
      <LoginForm
        onSignIn={handleSignIn}
        authError={authError}
        isSubmitting={isSigningIn}
      />
    );
  }

  return (
    <div className="app-shell">
      <main className="dashboard-container">
        <section className="upload-card" aria-labelledby="app-heading">
          <header className="card-header card-header--between">
            <div className="card-header__brand">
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
            </div>

            {isSupabaseConfigured && session && (() => {
              const displaySource =
                session.user?.user_metadata?.name ||
                session.user?.user_metadata?.full_name ||
                session.user?.email ||
                '';
              const userInitial = displaySource.trim().charAt(0).toUpperCase();

              return (
                <div className="account-bar">
                  {userInitial && (
                    <span
                      className="account-avatar"
                      aria-label="Signed in user initial"
                    >
                      {userInitial}
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn btn--secondary btn--xs"
                    onClick={handleSignOut}
                  >
                    Sign Out
                  </button>
                </div>
              );
            })()}
          </header>

          <DropZone onFilesSelected={handleFilesSelected} />

          <ErrorBanner feedback={feedback} onDismiss={handleDismissFeedback} />

          {uploadNotice && (
            <div className="notice-success" role="status">
              <span>{uploadNotice}</span>
              <button
                type="button"
                className="notice-success__dismiss"
                onClick={() => setUploadNotice(null)}
                aria-label="Dismiss upload confirmation"
              >
                ×
              </button>
            </div>
          )}

          <FileList
            files={selectedFiles}
            totalSize={totalSize}
            onRemoveFile={handleRemoveFile}
            onClearAll={handleClearAll}
            onUploadToCloud={handleUploadToCloud}
            isUploading={isUploading}
            uploadProgress={uploadProgress}
            isCloudEnabled={isSupabaseConfigured}
          />

          <CloudFileList
            isCloudEnabled={isSupabaseConfigured}
            cloudFiles={cloudFiles}
            isLoading={isLoadingCloud}
            isBundlingZip={isBundlingZip}
            activeDownloadId={activeDownloadId}
            downloadProgress={downloadProgress}
            activeDeleteId={activeDeleteId}
            cloudError={cloudError}
            onRefresh={loadCloudFiles}
            onDownloadFile={handleDownloadCloudFile}
            onDownloadAllAsZip={handleDownloadAllAsZip}
            onDeleteFile={handleDeleteCloudFile}
          />

          <CodeSnippet
            codeText={codeText}
            onCodeChange={handleCodeChange}
            onClear={handleClearSnippet}
            onSaveToCloud={handleSaveSnippet}
            onDeleteFromCloud={handleDeleteSnippet}
            onRefresh={loadSharedSnippet}
            isCloudEnabled={isSupabaseConfigured}
            hasCloudSnippet={hasCloudSnippet}
            isLoading={isLoadingSnippet}
            isSaving={isSavingSnippet}
            isDeleting={isDeletingSnippet}
            snippetError={snippetError}
            snippetNotice={snippetNotice}
            lastUpdatedAt={snippetUpdatedAt}
          />
        </section>
      </main>
    </div>
  );
}
