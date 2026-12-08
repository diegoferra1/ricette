import type { ExternalLink } from '../types/recipe';
import { externalLinkSchema } from './aiImport';

function matchesHost(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function inferLinkLabel(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!host) return '';

    if (matchesHost(host, 'tiktok.com')) return 'TikTok';
    if (matchesHost(host, 'instagram.com')) return 'Instagram';
    if (matchesHost(host, 'youtube.com') || host === 'youtu.be') {
      return 'YouTube';
    }
    if (matchesHost(host, 'giallozafferano.it')) return 'GialloZafferano';
    if (matchesHost(host, 'pinterest.com') || host === 'pin.it') {
      return 'Pinterest';
    }
    if (matchesHost(host, 'reddit.com')) return 'Reddit';

    return host;
  } catch {
    return '';
  }
}

export function validateExternalLink(
  label: string,
  url: string,
): { ok: true; link: ExternalLink } | { ok: false; error: string } {
  const result = externalLinkSchema.safeParse({ label, url });
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues[0]?.message ?? 'Invalid external link',
    };
  }
  return { ok: true, link: result.data };
}
