import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

function buildRemotePatterns(): NonNullable<NonNullable<NextConfig['images']>['remotePatterns']> {
  // Fallback to placeholder if missing during CI/E2E builds to prevent breaking the build
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const { hostname, protocol } = new URL(url);
  const proto = protocol.replace(':', '') as 'http' | 'https';

  return [
    { protocol: proto, hostname, pathname: '/storage/v1/object/public/**' },
    { protocol: 'https', hostname: 'images.pexels.com', pathname: '/**' },
  ];
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: buildRemotePatterns(),
  },
};

export default withNextIntl(nextConfig);
