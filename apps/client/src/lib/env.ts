const DEFAULT_API_URL = '/api';

/** Client configuration. Read `import.meta.env` here only, so the rest of the app stays typed. */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? DEFAULT_API_URL,
  useMocks: import.meta.env.VITE_USE_MOCKS === 'true',
  isDev: import.meta.env.DEV,
} as const;
