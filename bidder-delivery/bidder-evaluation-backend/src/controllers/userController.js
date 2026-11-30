const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");
const asyncHandler = require("../utils/asyncHandler");
const { AppError } = require("../utils/errors");

exports.create = asyncHandler(async (req, res) => {
  const { fullName, email, password, role = "USER" } = req.body;
  if (!fullName || !email || !password) throw new AppError("fullName, email and password are required.", 422);
  if (password.length < 10) throw new AppError("Password must contain at least 10 characters.", 422);
  if (!["ADMIN", "USER"].includes(role)) throw new AppError("Invalid role.", 422);
  const user = await prisma.user.create({
    data: { fullName, email: email.toLowerCase(), passwordHash: await bcrypt.hash(password, 12), role },
    select: { id: true, fullName: true, email: true, role: true, status: true, createdAt: true }
  });
  res.status(201).json({ success: true, data: user });
});
exports.list = asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, fullName: true, email: true, role: true, status: true, createdAt: true }
  });
  res.json({ success: true, data: users });
});
exports.update = asyncHandler(async (req, res) => {
  const data = {};
  for (const key of ["fullName", "email", "role", "status"]) if (req.body[key] !== undefined) data[key] = req.body[key];
  if (req.body.password) {
    if (req.body.password.length < 10) throw new AppError("Password must contain at least 10 characters.", 422);
    data.passwordHash = await bcrypt.hash(req.body.password, 12);
  }
  if (data.email) data.email = data.email.toLowerCase();
  const user = await prisma.user.update({
    where: { id: req.params.id }, data,
    select: { id: true, fullName: true, email: true, role: true, status: true, updatedAt: true }
  });
  res.json({ success: true, data: user });
});
exports.remove = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) throw new AppError("You cannot delete your own account.", 400);
  await prisma.user.update({ where: { id: req.params.id }, data: { status: "DISABLED" } });
  res.json({ success: true, message: "User account disabled." });
});
