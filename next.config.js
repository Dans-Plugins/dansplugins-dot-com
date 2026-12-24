// What a page of this site may load. REPORT ONLY: a browser blocks nothing and only
// notes in its console what the policy would have stopped. No report address is
// set, so nothing about a visitor is sent anywhere. The other security headers are
// set by the server in front of the site. Styles are inline because MUI writes them so.
// Scripts: the hash is the one inline script, utils/experience.ts EXPERIENCE_SCRIPT (a test holds them equal).
// Images: guides and release notes may show any https image.
// Connections: dpc-api, and the user guides read from GitHub.
const CONTENT_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'sha256-rWFfDHKlSGpkNemh63+1bKgZFShNcZ0f3OMu2zRsjMA='",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: https:",
  "media-src 'self'",
  `connect-src 'self' ${new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:45345').origin} https://raw.githubusercontent.com`,
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const contentPolicyHeaders = {
  source: '/:path*',
  headers: [{ key: 'Content-Security-Policy-Report-Only', value: CONTENT_POLICY }],
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // `next dev` runs its own code with eval, which the policy rightly dislikes.
  async headers() {
    return process.env.NODE_ENV === 'development' ? [] : [contentPolicyHeaders]
  },
  // GET /version.json answers with the version this build was made from
  // (pages/api/version.ts), so a deploy can be verified by the version it
  // reports.
  async rewrites() {
    return [{ source: '/version.json', destination: '/api/version' }]
  },
}

module.exports = nextConfig
