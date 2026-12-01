import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('./services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  SUPABASE_BUCKET: 'transfers',
  supabase: {},
}));

const mockListSharedFiles = vi.fn();
const mockUploadFilesToCloud = vi.fn();
const mockDownloadSharedFile = vi.fn();
const mockDownloadAllSharedAsZip = vi.fn();
const mockDeleteSharedFile = vi.fn();

vi.mock('./services/fileTransferService', () => ({
  listSharedFiles: (...args) => mockListSharedFiles(...args),
  uploadFilesToCloud: (...args) => mockUploadFilesToCloud(...args),
  downloadSharedFile: (...args) => mockDownloadSharedFile(...args),
  downloadAllSharedAsZip: (...args) => mockDownloadAllSharedAsZip(...args),
  deleteSharedFile: (...args) => mockDeleteSharedFile(...args),
}));

import App from './App';

describe('Cloud File Transfer Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
      expect(mockDownloadSharedFile).toHaveBeenCalledWith(existingRecord);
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
});
