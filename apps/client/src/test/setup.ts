import * as jestDomMatchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// Registered on the runner's own `expect`. The package's `/vitest` entry imports its own copy
// of vitest, which intermittently left the matchers on a different instance than the tests use.
expect.extend(jestDomMatchers);

afterEach(() => {
  cleanup();
});
