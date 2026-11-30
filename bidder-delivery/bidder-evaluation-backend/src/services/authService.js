const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const { AppError } = require("../utils/errors");

async function login(email, password) {
  const user = await prisma.user.findUnique({ where: { email: String(email).toLowerCase() } });
  const valid = user && await bcrypt.compare(password, user.passwordHash);
  if (!valid || user.status !== "ACTIVE") {
    throw new AppError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
  }
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "8h", issuer: "bidder-evaluation-api" }
  );
  return {
    token,
    user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role }
  };
}

module.exports = { login };
