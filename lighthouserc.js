module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run build && NODE_ENV=production node server.ts',
      url: ['http://localhost:3000/'],
      numberOfRuns: 3,
      startServerReadyPattern: 'Grama Mart server running',
      startServerReadyTimeout: 60000,
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.85 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        // INP is field-only (CrUX/RUM). Gate Total Blocking Time (TBT) as the lab proxy.
        'total-blocking-time': ['error', { maxNumericValue: 200 }],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};
