import { getSupabaseClient } from './supabase';

export const RECIPE_PHOTOS_BUCKET = 'recipe-photos';

const SIGNED_URL_TTL_SECONDS = 3600;
const CACHE_FRESH_MS = 50 * 60 * 1000;

interface CachedSignedUrl {
  url: string;
  expiresAt: number;
}

const signedUrlCache = new Map<string, CachedSignedUrl>();

function isDirectUrl(path: string): boolean {
  return (
    path.startsWith('data:') ||
    path.startsWith('blob:') ||
    path.startsWith('http://') ||
    path.startsWith('https://')
  );
}

export function clearSignedPhotoUrlCache(): void {
  signedUrlCache.clear();
}

export async function uploadRecipePhoto(
  userId: string,
  recipeId: string,
  file: File,
): Promise<string> {
  const supabase = getSupabaseClient();
  const ext =
    file.type === 'image/jpeg'
      ? 'jpg'
      : file.type === 'image/png'
        ? 'png'
        : 'webp';
  const objectPath = `${userId}/${recipeId}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(RECIPE_PHOTOS_BUCKET)
    .upload(objectPath, file, {
      contentType: file.type || 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    throw new Error(`Photo upload failed: ${error.message}`);
  }

  return objectPath;
}

export async function removeRecipePhoto(
  photoPath: string | null,
): Promise<void> {
  if (!photoPath || isDirectUrl(photoPath)) {
    return;
  }

  signedUrlCache.delete(photoPath);

  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.storage
      .from(RECIPE_PHOTOS_BUCKET)
      .remove([photoPath]);
    if (error) {
      console.warn('Could not remove old recipe photo:', error.message);
    }
  } catch (err) {
    console.warn('Could not remove old recipe photo:', err);
  }
}

export async function resolveSignedPhotoUrls(
  photoPaths: string[],
): Promise<Record<string, string>> {
  const resolved: Record<string, string> = {};
  const missing: string[] = [];
  const now = Date.now();

  for (const rawPath of photoPaths) {
    const path = rawPath.trim();
    if (!path) continue;

    if (isDirectUrl(path)) {
      resolved[path] = path;
      continue;
    }

    const cached = signedUrlCache.get(path);
    if (cached && cached.expiresAt > now) {
      resolved[path] = cached.url;
      continue;
    }

    if (!missing.includes(path)) {
      missing.push(path);
    }
  }

  if (missing.length === 0) {
    return resolved;
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(RECIPE_PHOTOS_BUCKET)
    .createSignedUrls(missing, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    console.warn('Could not resolve recipe photo signed URLs:', error?.message);
    return resolved;
  }

  const expiresAt = Date.now() + CACHE_FRESH_MS;
  for (const entry of data) {
    if (entry.path && entry.signedUrl && !entry.error) {
      signedUrlCache.set(entry.path, {
        url: entry.signedUrl,
        expiresAt,
      });
      resolved[entry.path] = entry.signedUrl;
    }
  }

  return resolved;
}
