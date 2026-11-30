const { z } = require("zod");

const statusEnum = z.enum([
  "SUBMITTED", "NOT_SUBMITTED", "PARTIALLY_SUBMITTED",
  "IMPROPERLY_SUBMITTED", "NOT_PROPERLY_SUBMITTED", "CUSTOM"
]);

const evaluationSchema = z.object({
  bidderId: z.string().min(1).max(100),
  documentId: z.string().min(1).max(100),
  subDocumentId: z.string().min(1).max(100).nullable().optional(),
  status: statusEnum.nullable().optional(),
  customStatus: z.string().max(120).nullable().optional(),
  remarks: z.string().max(10000).nullable().optional()
});


const reportBodySchema = z.object({
  title: z.string().trim().min(1).max(500),
  purpose: z.string().max(2000).nullable().optional(),
  evaluationDate: z.string().datetime().nullable().optional(),
  tenderBidNumber: z.string().max(200).nullable().optional(),
  estimatedValue: z.string().max(200).nullable().optional(),
  additionalHeader: z.string().max(2000).nullable().optional(),
  declarationText: z.string().max(10000).nullable().optional(),

  bidders: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(300),
    sortOrder: z.number().int().nonnegative()
  })).min(1).max(Number(process.env.MAX_BIDDERS || 30)),

  requirements: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(500),
    sortOrder: z.number().int().nonnegative()
  })).default([]),

  documents: z.array(z.object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(500),
    sortOrder: z.number().int().nonnegative(),
    requirementOrders: z.array(z.number().int().nonnegative()).default([])
  })).max(Number(process.env.MAX_DOCUMENTS || 500)),

  evaluations: z.array(evaluationSchema).default([])
});


const idParam = z.object({ params: z.object({ id: z.string().uuid() }) });
const reportIdParam = z.object({ params: z.object({ reportId: z.string().uuid() }) });

const reportSchema = z.object({ body: reportBodySchema });

module.exports = { z, statusEnum, reportSchema, reportBodySchema, idParam, reportIdParam };