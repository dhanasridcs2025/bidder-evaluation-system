const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");
const { AppError } = require("../utils/errors");

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw new AppError("Authentication token is required.", 401, "UNAUTHENTICATED");
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new AppError("Invalid or expired authentication token.", 401, "INVALID_TOKEN");
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== "ACTIVE") {
      throw new AppError("Your account is unavailable.", 401, "ACCOUNT_UNAVAILABLE");
    }
    req.user = { id: user.id, fullName: user.fullName, email: user.email, role: user.role };
    next();
  } catch (e) { next(e); }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError("You do not have permission to perform this action.", 403, "FORBIDDEN"));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
