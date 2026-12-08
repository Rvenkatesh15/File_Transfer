import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('./services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  SUPABASE_BUCKET: 'transfers',
  supabase: {},
}));

const mockGetCurrentSession = vi.fn();
const mockSubscribeToAuthChanges = vi.fn();
const mockSignInWithCredentials = vi.fn();
const mockSignOutUser = vi.fn();

vi.mock('./services/authService', () => ({
  getCurrentSession: (...args) => mockGetCurrentSession(...args),
  subscribeToAuthChanges: (...args) => mockSubscribeToAuthChanges(...args),
  signInWithCredentials: (...args) => mockSignInWithCredentials(...args),
  signOutUser: (...args) => mockSignOutUser(...args),
}));

const mockListSharedFiles = vi.fn();
const mockUploadFilesToCloud = vi.fn();
const mockDownloadSharedFile = vi.fn();
const mockDownloadAllSharedAsZip = vi.fn();
const mockDeleteSharedFile = vi.fn();
const mockGetSharedSnippet = vi.fn();
const mockSaveSharedSnippet = vi.fn();
const mockDeleteSharedSnippet = vi.fn();

vi.mock('./services/fileTransferService', () => ({
  MAX_SNIPPET_LINES: 1000,
  SUPABASE_CHUNK_SIZE_BYTES: 45 * 1024 * 1024,
  isChunkedStoragePath: (path) =>
    typeof path === 'string' && path.startsWith('chunked::'),
  countLines: (text) => (text ? text.split(/\r\n|\r|\n/).length : 0),
  listSharedFiles: (...args) => mockListSharedFiles(...args),
  uploadFilesToCloud: (...args) => mockUploadFilesToCloud(...args),
  downloadSharedFile: (...args) => mockDownloadSharedFile(...args),
  downloadAllSharedAsZip: (...args) => mockDownloadAllSharedAsZip(...args),
  deleteSharedFile: (...args) => mockDeleteSharedFile(...args),
  getSharedSnippet: (...args) => mockGetSharedSnippet(...args),
  saveSharedSnippet: (...args) => mockSaveSharedSnippet(...args),
  deleteSharedSnippet: (...args) => mockDeleteSharedSnippet(...args),
}));

import App from './App';

describe('Cloud File Transfer Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentSession.mockResolvedValue({
      user: { email: 'user@example.com' },
    });
    mockSubscribeToAuthChanges.mockReturnValue(() => {});
  });

  it('loads cloud files, uploads a ZIP file, and triggers single and bundle downloads', async () => {
    const existingRecord = {
      id: 'cloud-1',
      file_name: 'backup.zip',
      file_type: 'ZIP',
      file_category: 'archive',
      file_size: 4096,
      storage_path: 'abc/backup.zip',
      created_at: '2026-12-01T12:00:00.000Z',
    };

    const uploadedRecord = {
      id: 'cloud-2',
      file_name: 'project.zip',
      file_type: 'ZIP',
      file_category: 'archive',
      file_size: 2048,
      storage_path: 'def/project.zip',
      created_at: '2026-12-01T12:05:00.000Z',
    };

    mockListSharedFiles.mockResolvedValueOnce([existingRecord]);
    mockGetSharedSnippet.mockResolvedValueOnce(null);
    mockUploadFilesToCloud.mockResolvedValueOnce({
      uploaded: [uploadedRecord],
      failed: [],
    });
    mockDownloadSharedFile.mockResolvedValueOnce(undefined);
    mockDownloadAllSharedAsZip.mockResolvedValueOnce(undefined);
    mockDeleteSharedFile.mockResolvedValueOnce(undefined);

    render(<App />);

    expect(await screen.findByText('backup.zip')).toBeInTheDocument();

    // Select a new local ZIP file and upload it to Supabase cloud
    const fileInput = screen.getByLabelText('Select files from device');
    const zipFile = new File([new Uint8Array(2048)], 'project.zip', {
      type: 'application/zip',
    });
    fireEvent.change(fileInput, { target: { files: [zipFile] } });

    const uploadBtn = screen.getByRole('button', { name: 'Upload to Cloud' });
    fireEvent.click(uploadBtn);

    await waitFor(() => {
      expect(mockUploadFilesToCloud).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText('project.zip')).toBeInTheDocument();
    expect(
      screen.getByText('Uploaded "project.zip" to cloud storage.')
    ).toBeInTheDocument();

    // Download individual ZIP
    fireEvent.click(
      screen.getByRole('button', { name: 'Download backup.zip' })
    );
    await waitFor(() => {
      expect(mockDownloadSharedFile).toHaveBeenCalledWith(
        existingRecord,
        expect.any(Function)
      );
    });

    // Download all cloud files bundled as ZIP
    fireEvent.click(
      screen.getByRole('button', { name: 'Download All as ZIP' })
    );
    await waitFor(() => {
      expect(mockDownloadAllSharedAsZip).toHaveBeenCalledTimes(1);
    });

    // Delete cloud file
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete backup.zip from cloud' })
    );
    await waitFor(() => {
      expect(mockDeleteSharedFile).toHaveBeenCalledWith(existingRecord);
    });
    expect(screen.queryByText('backup.zip')).not.toBeInTheDocument();
  });

  it('loads, saves, and clears shared code snippets via cloud', async () => {
    mockListSharedFiles.mockResolvedValueOnce([]);
    mockGetSharedSnippet.mockResolvedValueOnce({
      id: 'default',
      content: 'const fromPc1 = true;',
      line_count: 1,
      updated_at: '2026-12-02T04:00:00.000Z',
    });
    mockSaveSharedSnippet.mockResolvedValueOnce({
      id: 'default',
      content: 'console.log("updated");',
      line_count: 1,
      updated_at: '2026-12-02T04:05:00.000Z',
    });
    mockDeleteSharedSnippet.mockResolvedValueOnce(undefined);

    render(<App />);

    const textarea = await screen.findByLabelText('Code snippet text box');
    await waitFor(() => {
      expect(textarea).toHaveValue('const fromPc1 = true;');
    });

    // Clear clears only the browser text box, not Supabase
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(textarea).toHaveValue('');
    expect(mockDeleteSharedSnippet).not.toHaveBeenCalled();

    fireEvent.change(textarea, {
      target: { value: 'console.log("updated");' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Save Code to Cloud' })
    );

    await waitFor(() => {
      expect(mockSaveSharedSnippet).toHaveBeenCalledWith(
        'console.log("updated");'
      );
    });
    expect(
      await screen.findByText('Code snippet saved to cloud.')
    ).toBeInTheDocument();

    // Delete icon button deletes the saved snippet from Supabase
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete code from cloud' })
    );
    await waitFor(() => {
      expect(mockDeleteSharedSnippet).toHaveBeenCalledTimes(1);
    });
    expect(textarea).toHaveValue('');
    expect(
      await screen.findByText('Code snippet deleted from cloud.')
    ).toBeInTheDocument();
  });

  it('requires registered user login before accessing files and code, and supports sign out', async () => {
    mockGetCurrentSession.mockResolvedValueOnce(null);
    mockSignInWithCredentials.mockRejectedValueOnce(
      new Error('Invalid login credentials')
    );
    mockSignInWithCredentials.mockResolvedValueOnce({
      user: { email: 'admin@example.com' },
    });
    mockListSharedFiles.mockResolvedValueOnce([]);
    mockGetSharedSnippet.mockResolvedValueOnce(null);
    mockSignOutUser.mockResolvedValueOnce(undefined);

    render(<App />);

    // Unauthenticated users see login form and cannot access files/code
    const emailInput = await screen.findByLabelText('Email');
    const passwordInput = screen.getByLabelText('Password');
    expect(
      screen.queryByRole('button', { name: 'Choose Files' })
    ).not.toBeInTheDocument();
    expect(mockListSharedFiles).not.toHaveBeenCalled();

    // Failed login displays error
    fireEvent.change(emailInput, { target: { value: 'wrong@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'badpass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByText('Invalid login credentials')
    ).toBeInTheDocument();

    // Successful login unlocks File Manager
    fireEvent.change(emailInput, { target: { value: 'admin@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByRole('button', { name: 'Choose Files' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Signed in user initial')).toHaveTextContent(
      'A'
    );
    expect(screen.queryByText('admin@example.com')).not.toBeInTheDocument();

    // Sign out returns to login form
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(await screen.findByLabelText('Email')).toBeInTheDocument();
  });

  it('displays auto-split indicator for files over 45 MB and multi-part badge for chunked cloud files', async () => {
    const chunkedRecord = {
      id: 'cloud-chunk-1',
      file_name: 'huge-backup.zip',
      file_type: 'ZIP',
      file_category: 'archive',
      file_size: 120 * 1024 * 1024,
      storage_path: 'chunked::batch-1/manifest.json',
      created_at: '2026-12-08T07:00:00.000Z',
    };

    mockListSharedFiles.mockResolvedValueOnce([chunkedRecord]);
    mockGetSharedSnippet.mockResolvedValueOnce(null);

    render(<App />);

    expect(await screen.findByText('huge-backup.zip')).toBeInTheDocument();
    expect(screen.getByText('Multi-part')).toBeInTheDocument();

    const fileInput = screen.getByLabelText('Select files from device');
    const largeZip = new File(['zip'], 'upload-big.zip', {
      type: 'application/zip',
    });
    Object.defineProperty(largeZip, 'size', { value: 60 * 1024 * 1024 });

    fireEvent.change(fileInput, { target: { files: [largeZip] } });

    expect(screen.getByText('Auto-split')).toBeInTheDocument();
    expect(
      screen.getByText(/automatically split into 45 MB parts/i)
    ).toBeInTheDocument();
  });
});
