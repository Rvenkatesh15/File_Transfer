import { beforeEach, describe, expect, it, vi } from 'vitest';

const storageStore = new Map();
const mockUpload = vi.fn();
const mockDownload = vi.fn();
const mockRemove = vi.fn();
const mockInsertSingle = vi.fn();
const mockDeleteEq = vi.fn();

vi.mock('./services/supabaseClient', () => ({
  isSupabaseConfigured: true,
  SUPABASE_BUCKET: 'transfers',
  supabase: {
    storage: {
      from: () => ({
        upload: (...args) => mockUpload(...args),
        download: (...args) => mockDownload(...args),
        remove: (...args) => mockRemove(...args),
      }),
    },
    from: () => ({
      insert: (row) => ({
        select: () => ({
          single: () => mockInsertSingle(row),
        }),
      }),
      delete: () => ({
        eq: (...args) => mockDeleteEq(...args),
      }),
    }),
  },
}));

import {
  CHUNKED_PATH_PREFIX,
  deleteSharedFile,
  downloadSharedFile,
  isChunkedStoragePath,
  uploadFilesToCloud,
} from './services/fileTransferService';

describe('chunked upload, reassembly, and deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storageStore.clear();

    mockUpload.mockImplementation(async (path, data) => {
      storageStore.set(path, data);
      return { data: { path }, error: null };
    });

    mockDownload.mockImplementation(async (path) => {
      const data = storageStore.get(path);
      if (!data) {
        return { data: null, error: { message: 'Not found' } };
      }
      return { data, error: null };
    });

    mockRemove.mockImplementation(async (paths) => {
      for (const path of paths) {
        storageStore.delete(path);
      }
      return { data: [], error: null };
    });

    mockInsertSingle.mockImplementation(async (row) => ({
      data: { id: 'db-1', ...row },
      error: null,
    }));

    mockDeleteEq.mockResolvedValue({ error: null });
  });

  it('splits large files into chunks, reassembles on download, and cleans up all chunks on delete', async () => {
    const payload = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; // 26 bytes
    const file = new File([payload], 'big-archive.zip', {
      type: 'application/zip',
    });
    const entry = {
      id: 'entry-1',
      file,
      typeInfo: {
        label: 'ZIP',
        category: 'archive',
        description: 'ZIP Archive',
      },
    };

    const progressEvents = [];
    const { uploaded, failed } = await uploadFilesToCloud([entry], {
      chunkSize: 10,
      onProgress: (evt) => progressEvents.push(evt),
    });

    expect(failed).toEqual([]);
    expect(uploaded).toHaveLength(1);
    const savedRecord = uploaded[0];
    expect(isChunkedStoragePath(savedRecord.storage_path)).toBe(true);
    expect(savedRecord.storage_path.startsWith(CHUNKED_PATH_PREFIX)).toBe(true);

    // 3 data chunks (10 + 10 + 6 bytes) + 1 manifest.json = 4 objects in storage
    expect(mockUpload).toHaveBeenCalledTimes(4);
    expect(storageStore.size).toBe(4);
    expect(progressEvents.some((e) => e.totalChunks === 3)).toBe(true);
    expect(progressEvents[progressEvents.length - 1].progress).toBe(100);

    // Mock URL.createObjectURL / revokeObjectURL to inspect reassembled Blob
    let downloadedBlob = null;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn((blob) => {
      downloadedBlob = blob;
      return 'blob:reassembled';
    });
    URL.revokeObjectURL = vi.fn();

    const downloadEvents = [];
    await downloadSharedFile(savedRecord, (evt) => downloadEvents.push(evt));

    expect(downloadedBlob).not.toBeNull();
    expect(downloadedBlob.size).toBe(26);
    const reassembledText = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(downloadedBlob);
    });
    expect(reassembledText).toBe(payload);
    expect(downloadEvents[downloadEvents.length - 1].progress).toBe(100);

    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;

    // Deleting the record removes all 3 parts + manifest from storage AND deletes DB row
    await deleteSharedFile(savedRecord);
    expect(storageStore.size).toBe(0);
    expect(mockDeleteEq).toHaveBeenCalledWith('id', 'db-1');
  });

  it('rolls back previously uploaded chunks if a chunk fails', async () => {
    const file = new File(['0123456789ABCDEFGHIJ'], 'broken.zip', {
      type: 'application/zip',
    });
    const entry = {
      id: 'entry-2',
      file,
      typeInfo: {
        label: 'ZIP',
        category: 'archive',
        description: 'ZIP Archive',
      },
    };

    mockUpload
      .mockResolvedValueOnce({ data: { path: 'p0' }, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Network drop' } });

    const { uploaded, failed } = await uploadFilesToCloud([entry], {
      chunkSize: 10,
    });

    expect(uploaded).toHaveLength(0);
    expect(failed).toHaveLength(1);
    expect(failed[0].reason).toContain('Network drop');
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });
});
