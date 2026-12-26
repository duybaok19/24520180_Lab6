import { describe, expect, it } from 'vitest';
import { readPublicConfig } from './readPublicConfig';

const full = {
  VITE_API_URL: 'https://api.example.test',
  VITE_PUSHER_KEY: 'pk_demo',
  VITE_PUSHER_CLUSTER: 'ap1',
  VITE_FIREBASE_API_KEY: 'fb_demo',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo.example.test',
  VITE_FIREBASE_PROJECT_ID: 'demo-project',
  VITE_FIREBASE_APP_ID: '1:123:web:abc',
};

describe('readPublicConfig', () => {
  it('maps a complete environment to a typed config', () => {
    expect(readPublicConfig(full)).toEqual({
      apiUrl: 'https://api.example.test',
      pusher: { key: 'pk_demo', cluster: 'ap1' },
      firebase: {
        apiKey: 'fb_demo',
        authDomain: 'demo.example.test',
        projectId: 'demo-project',
        appId: '1:123:web:abc',
      },
    });
  });

  it('returns null when any variable is missing', () => {
    for (const name of Object.keys(full)) {
      const partial: Record<string, unknown> = { ...full };
      delete partial[name];
      expect(readPublicConfig(partial), name).toBeNull();
    }
  });

  it('returns null when a variable is empty or only spaces', () => {
    expect(readPublicConfig({ ...full, VITE_PUSHER_KEY: '' })).toBeNull();
    expect(readPublicConfig({ ...full, VITE_FIREBASE_APP_ID: '   ' })).toBeNull();
  });

  it('returns null when the api url is not http or https', () => {
    expect(readPublicConfig({ ...full, VITE_API_URL: 'javascript:alert(1)' })).toBeNull();
    expect(readPublicConfig({ ...full, VITE_API_URL: 'localhost:3000' })).toBeNull();
  });

  it('never copies variables that are not on the public list', () => {
    const config = readPublicConfig({
      ...full,
      R2_SECRET_ACCESS_KEY: 'must-not-appear',
      VITE_SOMETHING_ELSE: 'also-not-listed',
    });
    expect(JSON.stringify(config)).not.toContain('must-not-appear');
    expect(JSON.stringify(config)).not.toContain('also-not-listed');
  });
});
