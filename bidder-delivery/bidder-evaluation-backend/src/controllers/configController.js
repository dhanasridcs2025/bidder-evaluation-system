const prisma = require("../config/prisma");
const asyncHandler = require("../utils/asyncHandler");
const { AppError } = require("../utils/errors");

exports.getHeader = asyncHandler(async (req, res) => {
  const data = await prisma.headerConfig.findFirst({ orderBy: { updatedAt: "desc" } });
  res.json({ success: true, data });
});
exports.updateHeader = asyncHandler(async (req, res) => {
  const { organizationName } = req.body;
  if (!organizationName || !organizationName.trim()) throw new AppError("Organization name is mandatory.", 422);
  const old = await prisma.headerConfig.findFirst({ orderBy: { updatedAt: "desc" } });
  const data = {
    organizationName: organizationName.trim(),
    departmentName: req.body.departmentName ?? null,
    reportHeading: req.body.reportHeading ?? null,
    tenderBidNumber: req.body.tenderBidNumber ?? null,
    date: req.body.date ? new Date(req.body.date) : null,
    estimatedValue: req.body.estimatedValue ?? null,
    additionalInformation: req.body.additionalInformation ?? null
  };
  const saved = old
    ? await prisma.headerConfig.update({ where: { id: old.id }, data })
    : await prisma.headerConfig.create({ data });
  res.json({ success: true, data: saved });
});
exports.getDisclaimer = asyncHandler(async (req, res) => {
  const data = await prisma.disclaimerConfig.findFirst({ orderBy: { updatedAt: "desc" } });
  res.json({ success: true, data });
});
exports.updateDisclaimer = asyncHandler(async (req, res) => {
  if (!req.body.message || !req.body.message.trim()) throw new AppError("Disclaimer message is mandatory.", 422);
  const old = await prisma.disclaimerConfig.findFirst({ orderBy: { updatedAt: "desc" } });
  const data = {
    message: req.body.message.trim(),
    signatureName: req.body.signatureName ?? null,
    designation: req.body.designation ?? null,
    updatedById: req.user.id
  };
  const saved = old
    ? await prisma.disclaimerConfig.update({ where: { id: old.id }, data })
    : await prisma.disclaimerConfig.create({ data });
  res.json({ success: true, data: saved });
});
