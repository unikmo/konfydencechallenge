import type { MetadataRoute } from "next";

const PUBLIC_ALLOW = [
  "/$",
  "/pilot",
  "/comasy",
  "/security-awareness-training",
  "/cybersecurity-awareness-training-for-employees",
  "/social-engineering-training",
  "/security-decision-simulation",
  "/hack-method",
  "/challenge",
  "/faq",
  "/travelsafe",
  "/family",
  "/school",
  "/university",
  "/workplace",
  "/lockscreens",
  "/play",
  "/free-scam-safety-pack",
  "/countries",
  "/country-alerts",
  "/pricing",
  "/gift",
  "/contact",
  "/privacy-policy",
  "/terms-of-service",
  "/cookie-policy",
  "/imprint",
  "/de",
  "/_next/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: PUBLIC_ALLOW,
      disallow: ["/", "/admin", "/account", "/dashboard", "/comasy/dashboard", "/api"],
    },
    sitemap: "https://konfydence.com/sitemap.xml",
    host: "https://konfydence.com",
  };
}
