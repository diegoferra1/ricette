export const MAX_UPLOAD_BYTES = 512 * 1024;
export const TARGET_PHOTO_MB = 0.15;

export interface CompressedPhotoResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  mimeType: string;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function buildOutputFilename(originalName: string, mimeType: string): string {
  const stem =
    originalName
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'recipe-photo';
  const ext =
    mimeType === 'image/jpeg'
      ? 'jpg'
      : mimeType === 'image/png'
        ? 'png'
        : 'webp';
  return `${stem}.${ext}`;
}

export async function compressRecipePhoto(
  inputFile: File,
): Promise<CompressedPhotoResult> {
  if (!inputFile.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPEG, PNG, or WebP).');
  }

  const { default: imageCompression } = await import(
    'browser-image-compression'
  );
  const originalBytes = inputFile.size;

  let compressed: File;
  let targetMime = 'image/webp';

  try {
    compressed = await imageCompression(inputFile, {
      maxSizeMB: TARGET_PHOTO_MB,
      maxWidthOrHeight: 1080,
      useWebWorker: false,
      fileType: 'image/webp',
      initialQuality: 0.82,
      maxIteration: 12,
    });
  } catch {
    targetMime = 'image/jpeg';
    compressed = await imageCompression(inputFile, {
      maxSizeMB: TARGET_PHOTO_MB,
      maxWidthOrHeight: 1080,
      useWebWorker: false,
      fileType: 'image/jpeg',
      initialQuality: 0.78,
      maxIteration: 12,
    });
  }

  if (compressed.size > MAX_UPLOAD_BYTES) {
    compressed = await imageCompression(compressed, {
      maxSizeMB: 0.12,
      maxWidthOrHeight: 900,
      useWebWorker: false,
      fileType: compressed.type || targetMime,
      initialQuality: 0.68,
      maxIteration: 12,
    });
  }

  if (compressed.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `Compressed image is still ${formatByteSize(compressed.size)} (max ${formatByteSize(MAX_UPLOAD_BYTES)}). Please choose a smaller photo.`,
    );
  }

  const resolvedMime = compressed.type || targetMime;
  const normalizedFile = new File(
    [compressed],
    buildOutputFilename(inputFile.name, resolvedMime),
    {
      type: resolvedMime,
      lastModified: Date.now(),
    },
  );

  return {
    file: normalizedFile,
    originalBytes,
    compressedBytes: normalizedFile.size,
    mimeType: resolvedMime,
  };
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read compressed image as data URL.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Failed to read image file.'));
    };
    reader.readAsDataURL(file);
  });
}
