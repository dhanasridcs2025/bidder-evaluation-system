const { Prisma } = require("@prisma/client");

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let status = err.statusCode || 500;
  let code = err.code || "INTERNAL_SERVER_ERROR";
  let message = err.message || "An unexpected error occurred.";

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      status = 409; code = "DUPLICATE_RECORD"; message = "A record with this value already exists.";
    } else if (err.code === "P2025") {
      status = 404; code = "RECORD_NOT_FOUND"; message = "The requested record was not found.";
    } else {
      status = 400; code = "DATABASE_CONSTRAINT";
      message = err.message || "The request conflicts with database constraints.";
    }
  }
  if (process.env.NODE_ENV !== "production" && status === 500) {
    console.error(err);
  }
  res.status(status).json({
    success: false,
    error: { code, message },
    ...(process.env.NODE_ENV !== "production" && status === 500 ? { stack: err.stack } : {})
  });
}

module.exports = errorHandler;
