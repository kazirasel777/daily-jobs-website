import type { NextConfig } from "next";

type RemotePattern = NonNullable<NonNullable<NextConfig['images']>['remotePatterns']>[number];

const allowedPatterns: RemotePattern[] = [
  { protocol: 'https', hostname: 'jobs.kazitechsolutions.com', pathname: '/storage/**' },
  { protocol: 'http', hostname: 'localhost', pathname: '/storage/**' },
  { protocol: 'http', hostname: '127.0.0.1', pathname: '/storage/**' },
];

if (process.env.API_BASE_URL) {
  try {
    const parsed = new URL(process.env.API_BASE_URL);
    const protocol = parsed.protocol.replace(':', '') as 'http' | 'https';
    if (!allowedPatterns.some((p) => p.hostname === parsed.hostname && p.protocol === protocol)) {
      allowedPatterns.push({
        protocol,
        hostname: parsed.hostname,
        pathname: '/storage/**',
      });
    }
  } catch {
    // Ignore invalid API_BASE_URL during build/setup
  }
}

const nextConfig: NextConfig = {
  // একই ফোল্ডার থেকে দ্বিতীয় লোকাল সার্ভার (যেমন নমুনা-ডেটার তুলনা) চালাতে আলাদা build ফোল্ডার
  distDir: process.env.NEXT_DIST_DIR || '.next',
  output: "standalone",
  poweredByHeader: false,
  images: {
    unoptimized: true,
    remotePatterns: allowedPatterns,
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86400,
  },
  async redirects() {
    // আগের ওয়েবসাইটের বিভাগের ঠিকানা (Google-এ এখনো আছে) → এখনকার বিভাগ
    const oldCategories: Record<string, string[]> = {
      govt_jobs: ['govt', 'govt_job', 'govt-jobs'],
      private_jobs: ['private', 'private_job', 'private-jobs'],
      bank_jobs: ['bank', 'bank_job', 'bank-jobs'],
      defense_jobs: ['defence', 'defence_jobs', 'defense', 'defense-jobs'],
      ngo_education: ['ngo', 'ngo_jobs', 'education_jobs', 'ngo-education'],
    };
    return [
      ...Object.entries(oldCategories).flatMap(([slug, olds]) =>
        olds.map((old) => ({ source: `/category/${old}`, destination: `/category/${slug}`, permanent: true })),
      ),
      // One canonical host: www → apex (also configure this in the Vercel domain settings).
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.dailyjobs.bd' }],
        destination: 'https://dailyjobs.bd/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
