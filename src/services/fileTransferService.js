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

function buildStoragePath(fileName) {
  const uniqueSuffix =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${uniqueSuffix}/${sanitizeFileName(fileName)}`;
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

/**
 * Uploads selected local files to Supabase Storage and records metadata in Postgres.
 * @param {Array<{ id: string, file: File, typeInfo: { label: string, category: string, description: string } }>} entries
 */
export async function uploadFilesToCloud(entries) {
  assertConfigured();

  const uploaded = [];
  const failed = [];

  for (const entry of entries) {
    const { file, typeInfo } = entry;
    const storagePath = buildStoragePath(file.name);

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(storagePath, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (uploadError) {
      failed.push({
        name: file.name,
        reason: uploadError.message || 'Storage upload failed',
      });
      continue;
    }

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
      // Clean up the orphaned storage object if metadata insert fails.
      await supabase.storage.from(SUPABASE_BUCKET).remove([storagePath]);
      failed.push({
        name: file.name,
        reason: dbError.message || 'Failed to save file metadata',
      });
      continue;
    }

    uploaded.push(inserted);
  }

  return { uploaded, failed };
}

/**
 * Downloads a single shared file from Supabase Storage.
 * @param {{ file_name: string, storage_path: string }} record
 */
export async function downloadSharedFile(record) {
  assertConfigured();

  const { data, error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .download(record.storage_path);

  if (error || !data) {
    throw new Error(error?.message || `Failed to download ${record.file_name}.`);
  }

  triggerBrowserDownload(data, record.file_name);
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
    const { data, error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .download(record.storage_path);

    if (error || !data) {
      throw new Error(
        error?.message || `Failed to fetch ${record.file_name} for ZIP bundle.`
      );
    }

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
 * Deletes a shared file from both Supabase Storage and Postgres metadata.
 * @param {{ id: string, storage_path: string }} record
 */
export async function deleteSharedFile(record) {
  assertConfigured();

  const { error: storageError } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .remove([record.storage_path]);

  if (storageError) {
    throw new Error(storageError.message || 'Failed to delete file from storage.');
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
