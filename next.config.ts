import type { NextConfig } from "next";
import { withEve } from "eve/next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["better-sqlite3", "pg"],
  async redirects() {
    return [
      { source: "/today", destination: "/", permanent: false },
      { source: "/sequences", destination: "/outreach", permanent: false },
      { source: "/campaigns", destination: "/outreach", permanent: false },
      { source: "/ingest", destination: "/leads", permanent: false },
      { source: "/tracker", destination: "/money", permanent: false },
      { source: "/pricing", destination: "/money?tab=pricing", permanent: false },
      { source: "/estimator", destination: "/money?tab=estimate", permanent: false },
      { source: "/agent", destination: "/assistant", permanent: false },
      { source: "/reports", destination: "/", permanent: false },
    ];
  },
};

export default withEve(nextConfig);
