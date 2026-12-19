import { describe, expect, it } from 'vitest';
import { acquireBodyScrollLock } from '../src/utils/bodyScrollLock';

describe('shared body scroll lock', () => {
  it('restores the original body overflow after the last overlay closes', () => {
    document.body.style.overflow = 'auto';
    const release = acquireBodyScrollLock();
    expect(document.body.style.overflow).toBe('hidden');
    release();
    expect(document.body.style.overflow).toBe('auto');
  });

  it('keeps the page locked until every stacked overlay has closed', () => {
    document.body.style.overflow = 'scroll';
    const releaseFirst = acquireBodyScrollLock();
    const releaseSecond = acquireBodyScrollLock();

    releaseFirst();
    expect(document.body.style.overflow).toBe('hidden');

    releaseSecond();
    expect(document.body.style.overflow).toBe('scroll');
  });

  it('makes releasing the same lock more than once safe', () => {
    document.body.style.overflow = 'auto';
    const release = acquireBodyScrollLock();
    release();
    release();
    expect(document.body.style.overflow).toBe('auto');
  });
});
