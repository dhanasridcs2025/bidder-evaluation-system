
const prisma = require("../config/prisma");
const { AppError } = require("../utils/errors");

const includeFull = {
  bidders: { orderBy: { sortOrder: "asc" } },
  requirements: { orderBy: { sortOrder: "asc" } },
  documents: {
    orderBy: { sortOrder: "asc" },
    include: {
      requirementLinks: {
        include: { requirement: true }
      },
      subDocuments: { orderBy: { sortOrder: "asc" } }
    }
  },
  evaluations: true
};

async function assertReportAccess(reportId, user) {
  const report = await prisma.evaluationReport.findUnique({
    where: { id: reportId },
    select: { id: true, createdById: true }
  });

  if (!report) {
    throw new AppError("Report not found.", 404, "REPORT_NOT_FOUND");
  }

  if (user.role !== "ADMIN" && report.createdById !== user.id) {
    throw new AppError("You cannot access this report.", 403, "REPORT_FORBIDDEN");
  }

  return report;
}

async function saveReport(data, user, reportId = null) {
  if (reportId) await assertReportAccess(reportId, user);

  return prisma.$transaction(async tx => {
    const header = await tx.headerConfig.findFirst({
      orderBy: { updatedAt: "desc" }
    });

    const disclaimer = await tx.disclaimerConfig.findFirst({
      orderBy: { updatedAt: "desc" }
    });

    const scalar = {
      title: data.title,
      purpose: data.purpose ?? null,
      evaluationDate: data.evaluationDate
        ? new Date(data.evaluationDate)
        : null,
      tenderBidNumber: data.tenderBidNumber ?? null,
      estimatedValue: data.estimatedValue ?? null,
      additionalHeader: data.additionalHeader ?? null,
      headerSnapshot: header ? JSON.parse(JSON.stringify(header)) : null,
      disclaimerSnapshot: data.declarationText != null
        ? {
            ...(disclaimer ? JSON.parse(JSON.stringify(disclaimer)) : {}),
            message: data.declarationText
          }
        : disclaimer ? JSON.parse(JSON.stringify(disclaimer)) : null
    };

    let report;

    if (reportId) {
      report = await tx.evaluationReport.update({
        where: { id: reportId },
        data: scalar
      });

      await tx.evaluationDetail.deleteMany({ where: { reportId } });
      await tx.evaluationDocument.deleteMany({ where: { reportId } });
      await tx.requirement.deleteMany({ where: { reportId } });
      await tx.bidder.deleteMany({ where: { reportId } });
    } else {
      report = await tx.evaluationReport.create({
        data: { ...scalar, createdById: user.id }
      });
      reportId = report.id;
    }

    const bidderMap = new Map();
    const documentMap = new Map();
    const requirementMap = new Map();

    // Save bidders
    for (const bidder of data.bidders) {
      const saved = await tx.bidder.create({
        data: {
          reportId,
          name: bidder.name,
          sortOrder: bidder.sortOrder
        }
      });

      bidderMap.set(`order:${bidder.sortOrder}`, saved.id);
      if (bidder.id) bidderMap.set(bidder.id, saved.id);
    }

    // Save independent requirements
    for (const requirement of data.requirements || []) {
      const saved = await tx.requirement.create({
        data: {
          reportId,
          name: requirement.name,
          sortOrder: requirement.sortOrder
        }
      });

      requirementMap.set(`order:${requirement.sortOrder}`, saved.id);
      if (requirement.id) requirementMap.set(requirement.id, saved.id);
    }

    // Save documents and their requirement links
    for (const document of data.documents) {
      const savedDoc = await tx.evaluationDocument.create({
    data: {
        reportId,
        name: document.name,
        sortOrder: document.sortOrder,
        serialNumber: document.serialNumber ?? 1
    }
});

      documentMap.set(`order:${document.sortOrder}`, savedDoc.id);
      if (document.id) documentMap.set(document.id, savedDoc.id);

      for (const requirementOrder of document.requirementOrders || []) {
        const requirementId = requirementMap.get(
          `order:${Number(requirementOrder)}`
        );

        if (requirementId) {
          await tx.documentRequirement.create({
            data: {
              documentId: savedDoc.id,
              requirementId
            }
          });
        }
      }
    }

    // Save one evaluation per bidder per document
    for (const evaluation of data.evaluations || []) {
      const bidderId =
        bidderMap.get(evaluation.bidderId) ||
        bidderMap.get(`order:${Number(evaluation.bidderOrder)}`);

      const documentId =
        documentMap.get(evaluation.documentId) ||
        documentMap.get(`order:${Number(evaluation.documentOrder)}`);

      if (!bidderId || !documentId) {
        throw new AppError(
          "An evaluation references an invalid bidder or document.",
          422,
          "INVALID_EVALUATION_REFERENCE"
        );
      }

      await tx.evaluationDetail.create({
        data: {
          reportId,
          bidderId,
          documentId,
          subDocumentId: null,
          status: evaluation.status ?? null,
          customStatus: evaluation.status === "CUSTOM"
            ? evaluation.customStatus || "Custom"
            : null,
          remarks: evaluation.remarks ?? null
        }
      });
    }

    return tx.evaluationReport.findUnique({
      where: { id: reportId },
      include: includeFull
    });
  }, { timeout: 30000 });
}

async function getReport(reportId, user) {
  await assertReportAccess(reportId, user);

  const report = await prisma.evaluationReport.findUnique({
    where: { id: reportId },
    include: includeFull
  });

  const evaluationMap = new Map();

  for (const evaluation of report.evaluations) {
    evaluationMap.set(
      `${evaluation.bidderId}:${evaluation.documentId}`,
      evaluation
    );
  }

  return {
    ...report,

    evaluationMatrix: report.documents.map(document => {
      const linkedRequirements = document.requirementLinks
        .map(link => link.requirement)
        .sort((a, b) => a.sortOrder - b.sortOrder);

      // Compatibility with older reports that used SubDocument.
      const requirements = linkedRequirements.length
        ? linkedRequirements
        : document.subDocuments.map(sub => ({
            id: sub.id,
            name: sub.name,
            sortOrder: sub.sortOrder
          }));

      return {
        documentId: document.id,
        documentName: document.name,

        requirements: requirements.length
          ? requirements.map(requirement => ({
              requirementId: requirement.id,
              requirement: requirement.name
            }))
          : [{ requirementId: null, requirement: "" }],

        bidders: report.bidders.map(bidder => {
          const evaluation = evaluationMap.get(
            `${bidder.id}:${document.id}`
          );

          return {
            bidderId: bidder.id,
            status: evaluation?.status ?? null,
            customStatus: evaluation?.customStatus ?? null,
            remarks: evaluation?.remarks ?? null
          };
        })
      };
    })
  };
}

async function listReports(user, query = {}) {
  const where = user.role === "ADMIN"
    ? {}
    : { createdById: user.id };

  if (query.search) {
    where.title = { contains: query.search };
  }

  if (query.from || query.to) {
    where.updatedAt = {};
    if (query.from) where.updatedAt.gte = new Date(query.from);
    if (query.to) where.updatedAt.lte = new Date(query.to);
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

  const [items, total] = await prisma.$transaction([
    prisma.evaluationReport.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        title: true,
        purpose: true,
        tenderBidNumber: true,
        createdAt: true,
        updatedAt: true,
        createdBy: {
          select: { id: true, fullName: true, email: true }
        },
        _count: {
          select: { bidders: true, documents: true }
        }
      }
    }),
    prisma.evaluationReport.count({ where })
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
}

async function deleteReport(reportId, user) {
  await assertReportAccess(reportId, user);
  await prisma.evaluationReport.delete({ where: { id: reportId } });
}

module.exports = {
  saveReport,
  getReport,
  listReports,
  deleteReport,
  assertReportAccess,
  includeFull
};
