const asyncHandler = require("../utils/asyncHandler");
const authService = require("../services/authService");
const { AppError } = require("../utils/errors");

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw new AppError("Email and password are required.", 422, "VALIDATION_ERROR");
  const result = await authService.login(email, password);
  res.json({ success: true, data: result });
});
exports.profile = asyncHandler(async (req, res) => res.json({ success: true, data: req.user }));
exports.logout = asyncHandler(async (req, res) => {
  // JWTs are stateless. The client must discard its token. Use short expiry or add a
  // token denylist backed by Redis if immediate server-side revocation is required.
  res.json({ success: true, message: "Signed out. Discard the bearer token on the client." });
});
