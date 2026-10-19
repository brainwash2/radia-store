import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

/**
 * Derive the Supabase Storage hostname from NEXT_PUBLIC_SUPABASE_URL.
 * `remotePatterns.hostname` does not accept wildcards, so the env var is the
 * only way to remain generic across projects. If the env var is missing at
 * build time, the app cannot talk to Supabase anyway — fail loudly.
 */
function buildRemotePatterns(): NonNullable<
  NonNullable<NextConfig['images']>['remotePatterns']
> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL is required to build the next.config.ts images.remotePatterns.',
    );
  }
  const { hostname, protocol } = new URL(url);
  const proto = protocol.replace(':', '') as 'http' | 'https';

  return [
    {
      protocol: proto,
      hostname,
      pathname: '/storage/v1/object/public/**',
    },
    // Static placeholder imagery used by the home hero / category tiles.
    // TODO(step-3-followup): replace with Supabase Storage assets.
    {
      protocol: 'https',
      hostname: 'images.pexels.com',
      pathname: '/**',
    },
  ];
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: buildRemotePatterns(),
  },
};

export default withNextIntl(nextConfig);