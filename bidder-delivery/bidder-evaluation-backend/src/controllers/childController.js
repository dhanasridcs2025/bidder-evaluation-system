const prisma = require("../config/prisma");
const asyncHandler = require("../utils/asyncHandler");
const { assertReportAccess } = require("../services/reportService");
const { AppError } = require("../utils/errors");

exports.addBidder = asyncHandler(async (req, res) => {
  await assertReportAccess(req.params.reportId, req.user);
  const { name, sortOrder } = req.body;
  if (!name || !name.trim()) throw new AppError("Bidder name is required.", 422);
  const row = await prisma.bidder.create({ data: {
    reportId: req.params.reportId, name: name.trim(),
    sortOrder: Number.isInteger(sortOrder) ? sortOrder : await prisma.bidder.count({ where: { reportId: req.params.reportId } })
  }});
  res.status(201).json({ success: true, data: row });
});

exports.updateBidder = asyncHandler(async (req, res) => {
  const row = await prisma.bidder.findUnique({ where: { id: req.params.id } });
  if (!row) throw new AppError("Bidder not found.", 404);
  await assertReportAccess(row.reportId, req.user);
  const data = {};
  if (req.body.name !== undefined) data.name = req.body.name.trim();
  if (req.body.sortOrder !== undefined) data.sortOrder = req.body.sortOrder;
  res.json({ success: true, data: await prisma.bidder.update({ where: { id: row.id }, data }) });
});

exports.deleteBidder = asyncHandler(async (req, res) => {
  const row = await prisma.bidder.findUnique({ where: { id: req.params.id } });
  if (!row) throw new AppError("Bidder not found.", 404);
  await assertReportAccess(row.reportId, req.user);
  await prisma.bidder.delete({ where: { id: row.id } });
  res.json({ success: true, message: "Bidder deleted." });
});

exports.addDocument = asyncHandler(async (req, res) => {
  await assertReportAccess(req.params.reportId, req.user);
  const { name, sortOrder } = req.body;
  if (!name || !name.trim()) throw new AppError("Document name is required.", 422);
  const row = await prisma.evaluationDocument.create({ data: {
    reportId: req.params.reportId, name: name.trim(),
    sortOrder: Number.isInteger(sortOrder) ? sortOrder : await prisma.evaluationDocument.count({ where: { reportId: req.params.reportId } })
  }});
  res.status(201).json({ success: true, data: row });
});

exports.updateDocument = asyncHandler(async (req, res) => {
  const row = await prisma.evaluationDocument.findUnique({ where: { id: req.params.id } });
  if (!row) throw new AppError("Document not found.", 404);
  await assertReportAccess(row.reportId, req.user);
  const data = {};
  if (req.body.name !== undefined) data.name = req.body.name.trim();
  if (req.body.sortOrder !== undefined) data.sortOrder = req.body.sortOrder;
  res.json({ success: true, data: await prisma.evaluationDocument.update({ where: { id: row.id }, data }) });
});

exports.deleteDocument = asyncHandler(async (req, res) => {
  const row = await prisma.evaluationDocument.findUnique({ where: { id: req.params.id } });
  if (!row) throw new AppError("Document not found.", 404);
  await assertReportAccess(row.reportId, req.user);
  await prisma.evaluationDocument.delete({ where: { id: row.id } });
  res.json({ success: true, message: "Document and its sub-documents/evaluations deleted." });
});

exports.addSubDocument = asyncHandler(async (req, res) => {
  const document = await prisma.evaluationDocument.findUnique({ where: { id: req.params.documentId } });
  if (!document) throw new AppError("Document not found.", 404);
  await assertReportAccess(document.reportId, req.user);
  if (!req.body.name || !req.body.name.trim()) throw new AppError("Requirement name is required.", 422);
  const sortOrder = Number.isInteger(req.body.sortOrder) ? req.body.sortOrder :
    await prisma.subDocument.count({ where: { documentId: document.id } });
  const row = await prisma.subDocument.create({ data: { documentId: document.id, name: req.body.name.trim(), sortOrder } });
  res.status(201).json({ success: true, data: row });
});

exports.updateSubDocument = asyncHandler(async (req, res) => {
  const row = await prisma.subDocument.findUnique({ where: { id: req.params.id }, include: { document: true } });
  if (!row) throw new AppError("Sub-document not found.", 404);
  await assertReportAccess(row.document.reportId, req.user);
  const data = {};
  if (req.body.name !== undefined) data.name = req.body.name.trim();
  if (req.body.sortOrder !== undefined) data.sortOrder = req.body.sortOrder;
  res.json({ success: true, data: await prisma.subDocument.update({ where: { id: row.id }, data }) });
});

exports.deleteSubDocument = asyncHandler(async (req, res) => {
  const row = await prisma.subDocument.findUnique({ where: { id: req.params.id }, include: { document: true } });
  if (!row) throw new AppError("Sub-document not found.", 404);
  await assertReportAccess(row.document.reportId, req.user);
  await prisma.subDocument.delete({ where: { id: row.id } });
  res.json({ success: true, message: "Sub-document deleted." });
});

exports.createEvaluation = asyncHandler(async (req, res) => {
  const { reportId, bidderId, documentId, subDocumentId = null, status = null, customStatus = null, remarks = null } = req.body;
  if (!reportId || !bidderId || !documentId) throw new AppError("reportId, bidderId and documentId are required.", 422);
  await assertReportAccess(reportId, req.user);
  const [bidder, document, sub] = await Promise.all([
    prisma.bidder.findFirst({ where: { id: bidderId, reportId } }),
    prisma.evaluationDocument.findFirst({ where: { id: documentId, reportId } }),
    subDocumentId ? prisma.subDocument.findFirst({ where: { id: subDocumentId, documentId } }) : Promise.resolve(null)
  ]);
  if (!bidder || !document || (subDocumentId && !sub)) throw new AppError("Evaluation references do not belong to this report.", 422);
  const row = await prisma.evaluationDetail.create({ data: { reportId, bidderId, documentId, subDocumentId, status, customStatus, remarks } });
  res.status(201).json({ success: true, data: row });
});

exports.listEvaluations = asyncHandler(async (req, res) => {
  await assertReportAccess(req.params.reportId, req.user);
  const rows = await prisma.evaluationDetail.findMany({
    where: { reportId: req.params.reportId },
    include: { bidder: true, document: true, subDocument: true },
    orderBy: [{ document: { sortOrder: "asc" } }, { bidder: { sortOrder: "asc" } }]
  });
  res.json({ success: true, data: rows });
});

exports.updateEvaluation = asyncHandler(async (req, res) => {
  const row = await prisma.evaluationDetail.findUnique({ where: { id: req.params.id } });
  if (!row) throw new AppError("Evaluation not found.", 404);
  await assertReportAccess(row.reportId, req.user);
  const data = {};
  for (const key of ["status", "customStatus", "remarks"]) {
    if (req.body[key] !== undefined) data[key] = req.body[key];
  }
  if (data.status && data.status !== "CUSTOM") data.customStatus = null;
  res.json({ success: true, data: await prisma.evaluationDetail.update({ where: { id: row.id }, data }) });
});

exports.deleteEvaluation = asyncHandler(async (req, res) => {
  const row = await prisma.evaluationDetail.findUnique({ where: { id: req.params.id } });
  if (!row) throw new AppError("Evaluation not found.", 404);
  await assertReportAccess(row.reportId, req.user);
  await prisma.evaluationDetail.delete({ where: { id: row.id } });
  res.json({ success: true, message: "Evaluation deleted." });
});
