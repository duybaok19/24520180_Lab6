import { describe, expect, it, vi } from 'vitest';
import { createPostPublisher, readPusherConfig } from './pusherPublisher.js';

describe('createPostPublisher', () => {
  it('triggers the inserted event on the posts channel exactly once', async () => {
    const trigger = vi.fn(async (_channel: string, _event: string, _data: unknown) => ({}));
    const payload = { _id: 'p1' };
    await createPostPublisher({ trigger })(payload);
    expect(trigger).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveBeenCalledWith('posts', 'inserted', payload);
  });

  it('lets a Pusher failure propagate', async () => {
    const trigger = vi.fn(async () => {
      throw new Error('429');
    });
    await expect(createPostPublisher({ trigger })({})).rejects.toThrow('429');
  });
});

describe('readPusherConfig', () => {
  const env = { PUSHER_APP_ID: 'id1', PUSHER_KEY: 'key1', PUSHER_SECRET: 'sec1', PUSHER_CLUSTER: 'ap1' };

  it('reads the four values', () => {
    expect(readPusherConfig(env)).toEqual({ appId: 'id1', key: 'key1', secret: 'sec1', cluster: 'ap1' });
  });

  it('trims the values', () => {
    expect(readPusherConfig({ PUSHER_APP_ID: ' id1 ', PUSHER_KEY: ' key1 ', PUSHER_SECRET: ' sec1 ', PUSHER_CLUSTER: ' ap1 ' })).toEqual({
      appId: 'id1',
      key: 'key1',
      secret: 'sec1',
      cluster: 'ap1',
    });
  });

  it.each(['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'])('names %s when it is missing or empty, and never prints a value', (name) => {
    for (const bad of [undefined, '', '  ']) {
      let message = '';
      try {
        readPusherConfig({ ...env, [name]: bad });
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain(name);
      for (const value of Object.values(env)) expect(message).not.toContain(value);
    }
  });

  it('lists every missing name at once', () => {
    expect(() => readPusherConfig({})).toThrow(/PUSHER_APP_ID.*PUSHER_KEY.*PUSHER_SECRET.*PUSHER_CLUSTER/);
  });
});
