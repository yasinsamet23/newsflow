import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Unmount rendered components after every test so tests do not affect each other.
afterEach(() => {
  cleanup();
  localStorage.clear();
});
