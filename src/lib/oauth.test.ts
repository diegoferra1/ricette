import { describe, expect, it } from 'vitest';
import {
  buildAuthRedirectUrl,
  checkSupabaseOAuthProviderEnabled,
  classifyOAuthError,
  OAuthSignInError,
  parseAuthCallbackError,
  stripAuthCallbackErrorFromUrl,
} from './oauth';

describe('oauth', () => {
  it('builds auth redirect URLs across root and subpath deployments', () => {
    expect(buildAuthRedirectUrl('http://localhost:5173', undefined)).toBe(
      'http://localhost:5173/',
    );
    expect(buildAuthRedirectUrl('http://localhost:5173', '/')).toBe(
      'http://localhost:5173/',
    );
    expect(buildAuthRedirectUrl('https://diegoferra1.github.io', 'ricette')).toBe(
      'https://diegoferra1.github.io/ricette/',
    );
    expect(buildAuthRedirectUrl('https://diegoferra1.github.io', '/ricette')).toBe(
      'https://diegoferra1.github.io/ricette/',
    );
    expect(
      buildAuthRedirectUrl('https://diegoferra1.github.io', '/ricette/'),
    ).toBe('https://diegoferra1.github.io/ricette/');
  });

  it('parses OAuth callback errors from query or hash and ignores non-error hashes', () => {
    expect(
      parseAuthCallbackError(
        '?error=access_denied&error_description=User+denied+access',
        '',
      ),
    ).toEqual({
      error: 'access_denied',
      errorCode: null,
      errorDescription: 'User denied access',
    });

    expect(
      parseAuthCallbackError(
        '',
        '#error=server_error&error_code=500&error_description=OAuth+error',
      ),
    ).toEqual({
      error: 'server_error',
      errorCode: '500',
      errorDescription: 'OAuth error',
    });

    expect(
      parseAuthCallbackError('', '#access_token=abc&refresh_token=def'),
    ).toBeNull();
    expect(parseAuthCallbackError('', '')).toBeNull();
    expect(parseAuthCallbackError('?view=detail&recipe=1', '')).toBeNull();
  });

  it('strips only OAuth error params from URLs while preserving app params and auth tokens', () => {
    expect(
      stripAuthCallbackErrorFromUrl(
        'https://diegoferra1.github.io/ricette/?error=access_denied&error_code=403&error_description=User+denied#error=access_denied',
      ),
    ).toBe('/ricette/');

    expect(
      stripAuthCallbackErrorFromUrl(
        'https://diegoferra1.github.io/ricette/?share=abc123token&recipe=r-9&cook=1&error=access_denied#error_description=Cancelled',
      ),
    ).toBe('/ricette/?share=abc123token&recipe=r-9&cook=1');

    expect(
      stripAuthCallbackErrorFromUrl(
        'https://diegoferra1.github.io/ricette/?view=detail&recipe=r-1#error=server_error&state=xyz',
      ),
    ).toBe('/ricette/?view=detail&recipe=r-1#state=xyz');

    expect(
      stripAuthCallbackErrorFromUrl(
        'https://diegoferra1.github.io/ricette/#access_token=abc&refresh_token=def',
      ),
    ).toBeNull();

    expect(
      stripAuthCallbackErrorFromUrl(
        'https://diegoferra1.github.io/ricette/?view=cook&recipe=r-1',
      ),
    ).toBeNull();
  });

  it('classifies OAuth errors cleanly', () => {
    expect(
      classifyOAuthError({
        error: 'access_denied',
        errorCode: null,
        errorDescription: 'The user denied the request',
      }),
    ).toEqual({ kind: 'cancelled' });

    expect(
      classifyOAuthError({
        error: 'server_error',
        errorCode: null,
        errorDescription: 'Sign in was cancelled by user',
      }),
    ).toEqual({ kind: 'cancelled' });

    expect(
      classifyOAuthError({
        error: 'validation_failed',
        errorCode: 'provider_disabled',
        errorDescription: 'Unsupported provider: provider is not enabled',
      }),
    ).toEqual({ kind: 'provider_disabled' });

    expect(
      classifyOAuthError('Unsupported provider: provider is not enabled'),
    ).toEqual({ kind: 'provider_disabled' });

    expect(classifyOAuthError('User cancelled login')).toEqual({
      kind: 'cancelled',
    });

    expect(
      classifyOAuthError({
        error: 'server_error',
        errorCode: '500',
        errorDescription: 'Unexpected OAuth exchange failure',
      }),
    ).toEqual({
      kind: 'generic',
      message: 'Unexpected OAuth exchange failure',
    });

    expect(classifyOAuthError(null)).toEqual({
      kind: 'generic',
      message: null,
    });
    expect(classifyOAuthError('')).toEqual({
      kind: 'generic',
      message: null,
    });

    const err = new OAuthSignInError({ kind: 'offline' });
    expect(err.reason).toEqual({ kind: 'offline' });
    expect(err.name).toBe('OAuthSignInError');
  });

  it('checks Supabase /auth/v1/settings using only the apikey header and fails open', async () => {
    let seenUrl = '';
    let seenHeaders: Record<string, string> = {};

    const enabledFetch: typeof fetch = async (input, init) => {
      seenUrl = String(input);
      seenHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({ external: { google: true, email: true } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    expect(
      await checkSupabaseOAuthProviderEnabled(
        'https://demo.supabase.co/',
        'sb_publishable_test_key',
        'google',
        enabledFetch,
      ),
    ).toBe(true);
    expect(seenUrl).toBe('https://demo.supabase.co/auth/v1/settings');
    expect(seenHeaders).toEqual({ apikey: 'sb_publishable_test_key' });
    expect('Authorization' in seenHeaders).toBe(false);
    expect('authorization' in seenHeaders).toBe(false);

    const disabledFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ external: { google: false } }), {
        status: 200,
      });
    expect(
      await checkSupabaseOAuthProviderEnabled(
        'https://demo.supabase.co',
        'anon-key',
        'google',
        disabledFetch,
      ),
    ).toBe(false);

    const non200Fetch: typeof fetch = async () =>
      new Response('Server Error', { status: 500 });
    expect(
      await checkSupabaseOAuthProviderEnabled(
        'https://demo.supabase.co',
        'anon-key',
        'google',
        non200Fetch,
      ),
    ).toBeNull();

    const throwingFetch: typeof fetch = async () => {
      throw new Error('Network error');
    };
    expect(
      await checkSupabaseOAuthProviderEnabled(
        'https://demo.supabase.co',
        'anon-key',
        'google',
        throwingFetch,
      ),
    ).toBeNull();

    const missingFieldFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ external: { google: 'yes' } }), {
        status: 200,
      });
    expect(
      await checkSupabaseOAuthProviderEnabled(
        'https://demo.supabase.co',
        'anon-key',
        'google',
        missingFieldFetch,
      ),
    ).toBeNull();
  });
});
