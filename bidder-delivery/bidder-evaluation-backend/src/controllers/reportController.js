const asyncHandler = require("../utils/asyncHandler");
const reportService = require("../services/reportService");
const { generateReportPdf } = require("../services/pdfService");
const { AppError } = require("../utils/errors");

exports.create = asyncHandler(async (req, res) => {
  const report = await reportService.saveReport(req.body, req.user);
  res.status(201).json({ success: true, data: report });
});
exports.list = asyncHandler(async (req, res) => {
  const result = await reportService.listReports(req.user, req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});
exports.get = asyncHandler(async (req, res) => {
  const report = await reportService.getReport(req.params.id, req.user);
  res.json({ success: true, data: report });
});
exports.update = asyncHandler(async (req, res) => {
  const report = await reportService.saveReport(req.body, req.user, req.params.id);
  res.json({ success: true, data: report });
});
exports.remove = asyncHandler(async (req, res) => {
  await reportService.deleteReport(req.params.id, req.user);
  res.json({ success: true, message: "Report deleted." });
});
exports.pdf = asyncHandler(async (req, res) => {
  const buffer = await generateReportPdf(req.params.id, req.user);
  const safeName = `evaluation-${req.params.id}.pdf`;
  res.set({
    "Content-Type": "application/pdf",
    "Content-Length": buffer.length,
    "Content-Disposition": `${req.query.download === "1" ? "attachment" : "inline"}; filename="${safeName}"`,
    "Cache-Control": "private, no-store"
  });
  res.send(buffer);
});
