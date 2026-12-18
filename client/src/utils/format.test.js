import { describe, expect, test } from 'vitest';
import { greeting, isSafeUrl, timeAgo } from './format.js';

describe('format helpers', () => {
  test('timeAgo describes how long ago something happened', () => {
    const minutesAgo = (m) => new Date(Date.now() - m * 60_000).toISOString();
    expect(timeAgo(minutesAgo(0))).toBe('just now');
    expect(timeAgo(minutesAgo(5))).toBe('5 minutes ago');
    expect(timeAgo(minutesAgo(120))).toBe('2 hours ago');
    expect(timeAgo(minutesAgo(60 * 24))).toBe('yesterday');
    expect(timeAgo(null)).toBe('');
    expect(timeAgo('not a date')).toBe('');
  });

  test('greeting depends on the time of day', () => {
    const at = (hour) => new Date(2026, 0, 1, hour);
    expect(greeting(at(3))).toBe('Good night');
    expect(greeting(at(9))).toBe('Good morning');
    expect(greeting(at(14))).toBe('Good afternoon');
    expect(greeting(at(20))).toBe('Good evening');
  });

  test('isSafeUrl only accepts http(s) links', () => {
    expect(isSafeUrl('https://example.com')).toBe(true);
    expect(isSafeUrl('http://example.com')).toBe(true);
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('data:text/html,hi')).toBe(false);
    expect(isSafeUrl(undefined)).toBe(false);
  });
});
