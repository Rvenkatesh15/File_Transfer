import JSZip from 'jszip';
import {
  isSupabaseConfigured,
  supabase,
  SUPABASE_BUCKET,
} from './supabaseClient';

const SHARED_FILES_TABLE = 'shared_files';
const SHARED_SNIPPETS_TABLE = 'shared_snippets';
const DEFAULT_SNIPPET_ID = 'default';

export const MAX_SNIPPET_LINES = 1000;
export const SUPABASE_CHUNK_SIZE_BYTES = 45 * 1024 * 1024;
export const CHUNKED_PATH_PREFIX = 'chunked::';

/**
 * Checks whether a shared_files storage_path points to a chunked upload manifest.
 * @param {string} storagePath
 * @returns {boolean}
 */
export function isChunkedStoragePath(storagePath) {
  return (
    typeof storagePath === 'string' &&
    storagePath.startsWith(CHUNKED_PATH_PREFIX)
  );
}

/**
 * Counts the number of lines in a code/text string.
 * Returns 0 for an empty string.
 * @param {string} text
 * @returns {number}
 */
export function countLines(text) {
  if (!text) return 0;
  return text.split(/\r\n|\r|\n/).length;
}

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function generateUniquePrefix() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildStoragePath(fileName) {
  return `${generateUniquePrefix()}/${sanitizeFileName(fileName)}`;
}

async function readBlobAsText(blob) {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read blob'));
    reader.readAsText(blob);
  });
}

async function removeStoragePathsInBatches(paths) {
  if (!paths || paths.length === 0) return;

  const BATCH_SIZE = 100;
  for (let i = 0; i < paths.length; i += BATCH_SIZE) {
    const batch = paths.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.storage.from(SUPABASE_BUCKET).remove(batch);
    if (error) {
      throw new Error(error.message || 'Failed to delete file from storage.');
    }
  }
}

/**
 * Triggers a browser file download from a Blob without navigating away.
 * @param {Blob} blob
 * @param {string} fileName
 */
export function triggerBrowserDownload(blob, fileName) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function assertConfigured() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment.'
    );
  }
}

/**
 * Lists all shared files stored in Supabase, newest first.
 */
export async function listSharedFiles() {
  assertConfigured();

  const { data, error } = await supabase
    .from(SHARED_FILES_TABLE)
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Failed to load shared files.');
  }

  return data || [];
}

async function insertSharedFileRecord(file, typeInfo, storagePath) {
  const { data: inserted, error: dbError } = await supabase
    .from(SHARED_FILES_TABLE)
    .insert({
      file_name: file.name,
      file_type: typeInfo.label,
      file_category: typeInfo.category,
      file_description: typeInfo.description,
      file_size: file.size,
      storage_path: storagePath,
    })
    .select()
    .single();

  if (dbError) {
    throw new Error(dbError.message || 'Failed to save file metadata');
  }

  return inserted;
}

async function uploadSingleFileDirect(entry, onProgress) {
  const { file, typeInfo } = entry;
  const storagePath = buildStoragePath(file.name);
  onProgress?.({
    phase: 'upload',
    fileName: file.name,
    progress: 0,
    chunkIndex: 1,
    totalChunks: 1,
  });

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Storage upload failed');
  }

  try {
    const inserted = await insertSharedFileRecord(file, typeInfo, storagePath);
    onProgress?.({
      phase: 'upload',
      fileName: file.name,
      progress: 100,
      chunkIndex: 1,
      totalChunks: 1,
    });
    return inserted;
  } catch (err) {
    await removeStoragePathsInBatches([storagePath]).catch(() => {});
    throw err;
  }
}

async function uploadLargeFileInChunks(entry, onProgress, chunkSize) {
  const { file, typeInfo } = entry;
  const totalChunks = Math.ceil(file.size / chunkSize);
  const batchPrefix = generateUniquePrefix();
  const uploadedChunkPaths = [];

  try {
    for (let index = 0; index < totalChunks; index += 1) {
      const start = index * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunkBlob = file.slice(start, end);
      const chunkPath = `${batchPrefix}/part-${String(index).padStart(4, '0')}`;

      onProgress?.({
        phase: 'upload',
        fileName: file.name,
        progress: Math.round((index / totalChunks) * 95),
        chunkIndex: index + 1,
        totalChunks,
      });

      const { error: chunkError } = await supabase.storage
        .from(SUPABASE_BUCKET)
        .upload(chunkPath, chunkBlob, {
          contentType: 'application/octet-stream',
          upsert: false,
        });

      if (chunkError) {
        throw new Error(
          chunkError.message ||
            `Failed uploading part ${index + 1} of ${totalChunks}`
        );
      }

      uploadedChunkPaths.push(chunkPath);

      onProgress?.({
        phase: 'upload',
        fileName: file.name,
        progress: Math.round(((index + 1) / totalChunks) * 95),
        chunkIndex: index + 1,
        totalChunks,
      });
    }

    const manifestPath = `${batchPrefix}/manifest.json`;
    const manifestPayload = {
      version: 1,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      totalSize: file.size,
      chunkSize,
      chunkCount: totalChunks,
      chunks: uploadedChunkPaths,
    };
    const manifestBlob = new Blob([JSON.stringify(manifestPayload)], {
      type: 'application/json',
    });

    const { error: manifestError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(manifestPath, manifestBlob, {
        contentType: 'application/json',
        upsert: false,
      });

    if (manifestError) {
      throw new Error(
        manifestError.message || 'Failed to upload chunk manifest'
      );
    }

    uploadedChunkPaths.push(manifestPath);

    const inserted = await insertSharedFileRecord(
      file,
      typeInfo,
      `${CHUNKED_PATH_PREFIX}${manifestPath}`
    );

    onProgress?.({
      phase: 'upload',
      fileName: file.name,
      progress: 100,
      chunkIndex: totalChunks,
      totalChunks,
    });

    return inserted;
  } catch (err) {
    await removeStoragePathsInBatches(uploadedChunkPaths).catch(() => {});
    throw err;
  }
}

/**
 * Uploads selected local files to Supabase Storage and records metadata in Postgres.
 * Files larger than 45 MB are automatically split into <= 45 MB parts and reassembled on download.
 * @param {Array<{ id: string, file: File, typeInfo: { label: string, category: string, description: string } }>} entries
 * @param {{ onProgress?: (info: { phase: string, fileName: string, progress: number, chunkIndex: number, totalChunks: number }) => void, chunkSize?: number }} [options]
 */
export async function uploadFilesToCloud(entries, options = {}) {
  assertConfigured();
  const { onProgress, chunkSize = SUPABASE_CHUNK_SIZE_BYTES } = options;

  const uploaded = [];
  const failed = [];

  for (const entry of entries) {
    try {
      const record =
        entry.file.size > chunkSize
          ? await uploadLargeFileInChunks(entry, onProgress, chunkSize)
          : await uploadSingleFileDirect(entry, onProgress);
      uploaded.push(record);
    } catch (error) {
      failed.push({
        name: entry.file.name,
        reason: error.message || 'Upload failed',
      });
    }
  }

  return { uploaded, failed };
}

async function fetchManifest(manifestPath) {
  const { data: manifestBlob, error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .download(manifestPath);

  if (error || !manifestBlob) {
    throw new Error(error?.message || 'Failed to load chunk manifest.');
  }

  const rawText = await readBlobAsText(manifestBlob);
  const manifest = JSON.parse(rawText);
  if (!Array.isArray(manifest?.chunks) || manifest.chunks.length === 0) {
    throw new Error('Invalid chunk manifest.');
  }

  return manifest;
}

async function fetchRecordBlob(record, onProgress) {
  if (!isChunkedStoragePath(record.storage_path)) {
    const { data, error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .download(record.storage_path);

    if (error || !data) {
      throw new Error(error?.message || `Failed to download ${record.file_name}.`);
    }
    return data;
  }

  const manifestPath = record.storage_path.slice(CHUNKED_PATH_PREFIX.length);
  const manifest = await fetchManifest(manifestPath);
  const totalChunks = manifest.chunks.length;
  const chunkBlobs = [];

  for (let index = 0; index < totalChunks; index += 1) {
    const chunkPath = manifest.chunks[index];
    onProgress?.({
      phase: 'download',
      fileName: record.file_name,
      progress: Math.round((index / totalChunks) * 100),
      chunkIndex: index + 1,
      totalChunks,
    });

    const { data: chunkBlob, error: chunkError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .download(chunkPath);

    if (chunkError || !chunkBlob) {
      throw new Error(
        chunkError?.message ||
          `Failed to download part ${index + 1} of ${record.file_name}.`
      );
    }

    chunkBlobs.push(chunkBlob);
  }

  onProgress?.({
    phase: 'download',
    fileName: record.file_name,
    progress: 100,
    chunkIndex: totalChunks,
    totalChunks,
  });

  return new Blob(chunkBlobs, {
    type: manifest.mimeType || 'application/octet-stream',
  });
}

/**
 * Downloads a single shared file (reassembling chunks automatically if split).
 * @param {{ file_name: string, storage_path: string }} record
 * @param {(info: { phase: string, fileName: string, progress: number, chunkIndex: number, totalChunks: number }) => void} [onProgress]
 */
export async function downloadSharedFile(record, onProgress) {
  assertConfigured();

  const blob = await fetchRecordBlob(record, onProgress);
  triggerBrowserDownload(blob, record.file_name);
}

/**
 * Bundles multiple shared cloud files into a single ZIP and downloads it.
 * @param {Array<{ file_name: string, storage_path: string }>} records
 */
export async function downloadAllSharedAsZip(records) {
  assertConfigured();

  if (!records || records.length === 0) {
    throw new Error('No shared files available to download.');
  }

  const zip = new JSZip();
  const usedNames = new Map();

  for (const record of records) {
    const data = await fetchRecordBlob(record);

    const count = usedNames.get(record.file_name) || 0;
    usedNames.set(record.file_name, count + 1);

    let entryName = record.file_name;
    if (count > 0) {
      const dotIdx = record.file_name.lastIndexOf('.');
      entryName =
        dotIdx > 0
          ? `${record.file_name.slice(0, dotIdx)} (${count})${record.file_name.slice(dotIdx)}`
          : `${record.file_name} (${count})`;
    }

    zip.file(entryName, data);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBrowserDownload(zipBlob, 'shared-files.zip');
}

/**
 * Deletes a shared file (and any chunked parts/manifest) from Supabase Storage and Postgres.
 * @param {{ id: string, storage_path: string }} record
 */
export async function deleteSharedFile(record) {
  assertConfigured();

  if (isChunkedStoragePath(record.storage_path)) {
    const manifestPath = record.storage_path.slice(CHUNKED_PATH_PREFIX.length);
    let pathsToRemove = [manifestPath];

    try {
      const manifest = await fetchManifest(manifestPath);
      pathsToRemove = [...manifest.chunks, manifestPath];
    } catch {
      // If manifest is already missing, still attempt deleting manifestPath and DB row.
    }

    await removeStoragePathsInBatches(pathsToRemove);
  } else {
    await removeStoragePathsInBatches([record.storage_path]);
  }

  const { error: dbError } = await supabase
    .from(SHARED_FILES_TABLE)
    .delete()
    .eq('id', record.id);

  if (dbError) {
    throw new Error(dbError.message || 'Failed to delete file record.');
  }
}

/**
 * Fetches the latest shared code snippet from Supabase.
 */
export async function getSharedSnippet() {
  assertConfigured();

  const { data, error } = await supabase
    .from(SHARED_SNIPPETS_TABLE)
    .select('*')
    .eq('id', DEFAULT_SNIPPET_ID)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Failed to load shared code snippet.');
  }

  return data || null;
}

/**
 * Saves up to 1,000 lines of code to Supabase for cross-PC copying.
 * @param {string} content
 */
export async function saveSharedSnippet(content) {
  assertConfigured();

  const lineCount = countLines(content);
  if (lineCount > MAX_SNIPPET_LINES) {
    throw new Error(
      `Code snippet exceeds the ${MAX_SNIPPET_LINES.toLocaleString()}-line limit (${lineCount.toLocaleString()} lines).`
    );
  }

  const { data, error } = await supabase
    .from(SHARED_SNIPPETS_TABLE)
    .upsert(
      {
        id: DEFAULT_SNIPPET_ID,
        content,
        line_count: lineCount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to save shared code snippet.');
  }

  return data;
}

/**
 * Deletes the saved shared code snippet from Supabase.
 */
export async function deleteSharedSnippet() {
  assertConfigured();

  const { error } = await supabase
    .from(SHARED_SNIPPETS_TABLE)
    .delete()
    .eq('id', DEFAULT_SNIPPET_ID);

  if (error) {
    throw new Error(error.message || 'Failed to delete shared code snippet.');
  }
}
