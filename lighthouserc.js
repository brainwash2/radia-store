const DESKTOP = process.env.LHCI_DESKTOP === '1';

module.exports = {
  ci: {
    collect: {
      url: [
        'http://localhost:3000/fr',
        'http://localhost:3000/fr/shop',
        'http://localhost:3000/fr/product/robe-florale-cream',
        'http://localhost:3000/ar',
      ],
      startServerCommand: 'npm run build && npm run start',
      startServerReadyPattern: 'Ready in',
      startServerReadyTimeout: 60_000,
      numberOfRuns: 3,
      settings: DESKTOP ? { preset: 'desktop' } : {},
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: DESKTOP ? 0.9 : 0.85 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
      },
    },
    upload: { target: 'temporary-public-storage' },
  },
};
