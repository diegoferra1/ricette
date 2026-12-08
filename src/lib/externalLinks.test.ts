import { describe, expect, it } from 'vitest';
import { inferLinkLabel, validateExternalLink } from './externalLinks';

describe('inferLinkLabel', () => {
  it('recognizes popular recipe video and blog hosts', () => {
    expect(inferLinkLabel('https://www.tiktok.com/@chef/video/123')).toBe('TikTok');
    expect(inferLinkLabel('https://instagram.com/p/ABC123/')).toBe('Instagram');
    expect(inferLinkLabel('https://youtu.be/dQw4w9WgXcQ')).toBe('YouTube');
    expect(inferLinkLabel('https://www.youtube.com/watch?v=123')).toBe('YouTube');
    expect(
      inferLinkLabel('https://ricette.giallozafferano.it/Spaghetti-alla-Carbonara.html'),
    ).toBe('GialloZafferano');
    expect(inferLinkLabel('https://www.pinterest.com/pin/12345/')).toBe('Pinterest');
    expect(inferLinkLabel('https://www.reddit.com/r/Cooking/comments/xyz')).toBe('Reddit');
  });

  it('strips www. for general food blogs and rejects unsafe or malformed URLs', () => {
    expect(inferLinkLabel('https://www.seriouseats.com/pasta-recipe')).toBe(
      'seriouseats.com',
    );
    expect(inferLinkLabel('http://nonna.example.org/ricetta')).toBe(
      'nonna.example.org',
    );
    expect(inferLinkLabel('javascript:alert(1)')).toBe('');
    expect(inferLinkLabel('not-a-url')).toBe('');
    expect(inferLinkLabel('')).toBe('');
  });
});

describe('validateExternalLink', () => {
  it('accepts valid http/https links and trims values', () => {
    const res = validateExternalLink('  TikTok Video  ', ' https://tiktok.com/@a/video/1 ');
    expect(res).toEqual({
      ok: true,
      link: {
        label: 'TikTok Video',
        url: 'https://tiktok.com/@a/video/1',
      },
    });
  });

  it('rejects empty labels, malformed URLs, and non-http protocols', () => {
    expect(validateExternalLink('   ', 'https://example.com').ok).toBe(false);
    expect(validateExternalLink('XSS', 'javascript:alert(1)').ok).toBe(false);
    expect(validateExternalLink('Data', 'data:text/html,hi').ok).toBe(false);
    expect(validateExternalLink('Broken', 'example.com/no-scheme').ok).toBe(false);
  });
});
