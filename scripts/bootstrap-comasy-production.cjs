const isVercelProduction = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production";

if (!isVercelProduction) {
  console.log("[comasy-bootstrap] Host Europe release uses separate database migrations");
  process.exit(0);
}

console.error("[comasy-bootstrap] Vercel production deployment disabled. Use the existing Host Europe release workflow.");
process.exit(1);
