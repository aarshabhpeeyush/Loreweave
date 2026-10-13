import { describe, expect, it } from 'vitest';
import { isSyncConfigured, resolveConflict, syncNow } from '@/lib/persistence/sync';

describe('sync conflict resolution', () => {
  const last = 100;
  it('pushes new local worlds and pulls new remote worlds', () => {
    expect(resolveConflict({ updatedAt: 50 }, null, 0).action).toBe('push');
    expect(resolveConflict(null, { updatedAt: 50 }, 0).action).toBe('pull');
  });
  it('pushes when only local changed, pulls when only remote changed', () => {
    expect(resolveConflict({ updatedAt: 150 }, { updatedAt: 90 }, last)).toMatchObject({ action: 'push', winner: 'local' });
    expect(resolveConflict({ updatedAt: 90 }, { updatedAt: 150 }, last)).toMatchObject({ action: 'pull', winner: 'remote' });
  });
  it('keeps both versions on a true conflict, newest wins', () => {
    expect(resolveConflict({ updatedAt: 200 }, { updatedAt: 150 }, last)).toEqual({
      action: 'conflict',
      winner: 'local',
      strategy: 'newest-wins-keep-copy',
    });
    expect(resolveConflict({ updatedAt: 120 }, { updatedAt: 150 }, last).winner).toBe('remote');
  });
  it('does nothing when unchanged', () => {
    expect(resolveConflict({ updatedAt: 100 }, { updatedAt: 100 }, last).action).toBe('noop');
  });
});

describe('sync is strictly opt-in', () => {
  it('is not configured without env vars and refuses to run', async () => {
    expect(isSyncConfigured()).toBe(false);
    const r = await syncNow();
    expect(r.pushed + r.pulled).toBe(0);
    expect(r.errors[0]).toMatch(/not enabled/);
  });
});
