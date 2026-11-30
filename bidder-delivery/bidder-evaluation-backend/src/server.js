require("dotenv").config();
const app = require("./app");
const prisma = require("./config/prisma");

const port = Number(process.env.PORT || 5000);
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be configured with at least 32 characters.");
}
app.listen(port, () => console.log(`Backend API listening at http://localhost:${port}`));

// Automatically run prisma db push on startup if needed to ensure tables exist
(async () => {
  try {
    const { execSync } = require("child_process");
    console.log("Ensuring database tables exist...");
    execSync("npx prisma db push --accept-data-loss", { stdio: "inherit" });
    if (process.env.SEED_ADMIN_PASSWORD || process.env.NODE_ENV === "production") {
      try { require("../prisma/seed.js"); } catch (_) {}
    }
  } catch (e) {
    console.error("Auto db push warning:", e.message);
  }
})();

async function shutdown() {
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
