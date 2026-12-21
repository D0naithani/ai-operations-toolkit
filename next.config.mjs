/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
const pages = process.env.NEXT_PUBLIC_PAGES === "1";
export default pages ? {
  reactStrictMode: true,
  output: "export",
  basePath: "/ai-operations-toolkit",
  trailingSlash: true,
} : nextConfig;
