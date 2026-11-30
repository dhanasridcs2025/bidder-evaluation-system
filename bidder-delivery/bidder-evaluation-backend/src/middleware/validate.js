const { AppError } = require("../utils/errors");
module.exports = (schema) => (req, res, next) => {
  const parsed = schema.safeParse({ body: req.body, params: req.params, query: req.query });
  if (!parsed.success) {
    return next(new AppError(
      parsed.error.issues.map(i => `${i.path.slice(1).join(".")}: ${i.message}`).join("; "),
      422, "VALIDATION_ERROR"
    ));
  }
  req.validated = parsed.data;
  next();
};
