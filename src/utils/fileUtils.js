/**
 * Supported file format definitions.
 * Each entry maps a lowercase file extension (without dot) to display metadata
 * and acceptable browser MIME types.
 */
export const SUPPORTED_FORMATS = {
  zip: {
    label: 'ZIP',
    category: 'archive',
    description: 'ZIP Archive',
    mimeTypes: [
      'application/zip',
      'application/x-zip-compressed',
      'application/x-zip',
      'multipart/x-zip',
    ],
  },
  txt: {
    label: 'TXT',
    category: 'text',
    description: 'Plain Text',
    mimeTypes: ['text/plain'],
  },
  pdf: {
    label: 'PDF',
    category: 'pdf',
    description: 'PDF Document',
    mimeTypes: ['application/pdf'],
  },
  doc: {
    label: 'DOC',
    category: 'document',
    description: 'Word Document',
    mimeTypes: ['application/msword'],
  },
  docx: {
    label: 'DOCX',
    category: 'document',
    description: 'Word Document',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
  },
  csv: {
    label: 'CSV',
    category: 'spreadsheet',
    description: 'CSV Spreadsheet',
    mimeTypes: ['text/csv', 'application/csv', 'application/vnd.ms-excel'],
  },
  json: {
    label: 'JSON',
    category: 'code',
    description: 'JSON Data',
    mimeTypes: ['application/json', 'text/json'],
  },
  jpg: {
    label: 'JPG',
    category: 'image',
    description: 'JPEG Image',
    mimeTypes: ['image/jpeg', 'image/pjpeg'],
  },
  jpeg: {
    label: 'JPG',
    category: 'image',
    description: 'JPEG Image',
    mimeTypes: ['image/jpeg', 'image/pjpeg'],
  },
  png: {
    label: 'PNG',
    category: 'image',
    description: 'PNG Image',
    mimeTypes: ['image/png'],
  },
};

export const SUPPORTED_FORMAT_PILLS = [
  'ZIP',
  'TXT',
  'PDF',
  'DOC / DOCX',
  'CSV',
  'JSON',
  'JPG / PNG',
];

/**
 * Value for the <input type="file" accept="..." /> attribute.
 */
export const ACCEPT_ATTRIBUTE = [
  '.zip',
  '.txt',
  '.pdf',
  '.doc',
  '.docx',
  '.csv',
  '.json',
  '.jpg',
  '.jpeg',
  '.png',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/csv',
  'application/json',
  'image/jpeg',
  'image/png',
].join(',');

/**
 * Extracts the lowercase extension without a leading dot.
 * @param {string} fileName
 * @returns {string}
 */
export function getFileExtension(fileName) {
  if (!fileName || typeof fileName !== 'string') return '';
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === fileName.length - 1) return '';
  return fileName.slice(lastDot + 1).toLowerCase();
}

/**
 * Resolves metadata for a File object based on extension and MIME type.
 * @param {File} file
 * @returns {{ valid: boolean, ext: string, label: string, category: string, description: string }}
 */
export function getFileTypeInfo(file) {
  const ext = getFileExtension(file?.name);
  const format = SUPPORTED_FORMATS[ext];
  if (!format) {
    return {
      valid: false,
      ext,
      label: ext ? ext.toUpperCase() : 'UNKNOWN',
      category: 'unknown',
      description: file?.type || 'Unsupported file',
    };
  }

  const mime = (file.type || '').toLowerCase();
  const isGenericOrEmptyMime =
    mime === '' || mime === 'application/octet-stream';
  const isKnownMime = format.mimeTypes.includes(mime);

  if (!isGenericOrEmptyMime && !isKnownMime) {
    return {
      valid: false,
      ext,
      label: format.label,
      category: 'unknown',
      description: `Mismatched MIME type (${file.type})`,
    };
  }

  return {
    valid: true,
    ext,
    label: format.label,
    category: format.category,
    description: format.description,
  };
}

/**
 * Generates a deterministic fingerprint for deduplicating identical files in memory.
 * @param {File} file
 * @returns {string}
 */
export function createFileFingerprint(file) {
  return `${file.name}::${file.size}::${file.lastModified}`;
}

/**
 * Formats a byte count into a readable string (B, KB, MB, GB).
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;

  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const formatted = value >= 10 ? value.toFixed(1) : value.toFixed(2);
  return `${parseFloat(formatted)} ${units[unitIndex]}`;
}

/**
 * Validates incoming File objects against supported formats and existing files in memory.
 * @param {FileList | File[]} incomingFiles
 * @param {Array<{ id: string, file: File }>} existingEntries
 * @returns {{
 *   accepted: Array<{ id: string, file: File, typeInfo: ReturnType<typeof getFileTypeInfo> }>,
 *   rejected: Array<{ name: string, reason: string }>,
 *   duplicates: string[]
 * }}
 */
export function validateAndPartitionFiles(incomingFiles, existingEntries = []) {
  const existingKeys = new Set(
    existingEntries.map((entry) => createFileFingerprint(entry.file))
  );

  const accepted = [];
  const rejected = [];
  const duplicates = [];

  for (const file of Array.from(incomingFiles || [])) {
    if (!file || typeof file.name !== 'string') continue;

    const typeInfo = getFileTypeInfo(file);
    if (!typeInfo.valid) {
      const extText = typeInfo.ext ? `.${typeInfo.ext}` : 'no extension';
      rejected.push({
        name: file.name,
        reason: `Unsupported format (${extText})`,
      });
      continue;
    }

    const fingerprint = createFileFingerprint(file);
    if (existingKeys.has(fingerprint)) {
      duplicates.push(file.name);
      continue;
    }

    existingKeys.add(fingerprint);
    accepted.push({
      id: `${fingerprint}::${Math.random().toString(36).slice(2, 8)}`,
      file,
      typeInfo,
    });
  }

  return { accepted, rejected, duplicates };
}
