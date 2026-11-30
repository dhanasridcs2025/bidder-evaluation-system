require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../src/config/prisma");

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@example.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "ChangeMe!12345";
  if (password.length < 10) throw new Error("Seed admin password must be at least 10 characters.");
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      fullName: "System Administrator",
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "ADMIN"
    }
  });
  console.log(`Admin account ready: ${email}`);
  console.log("Change the seed password immediately after first login.");
}
main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
