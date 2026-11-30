const PDFDocument = require("pdfkit");
const prisma = require("../config/prisma");
const { assertReportAccess } = require("./reportService");
const { AppError } = require("../utils/errors");

const LABELS = {
  SUBMITTED: "Submitted",
  NOT_SUBMITTED: "Not Submitted",
  PARTIALLY_SUBMITTED: "Partially Submitted",
  IMPROPERLY_SUBMITTED: "Improperly Submitted",
  NOT_PROPERLY_SUBMITTED: "Not Properly Submitted",
  CUSTOM: "Custom"
};

async function getConfig(report) {
  const [header, disclaimer] = await Promise.all([
    prisma.headerConfig.findFirst({ orderBy: { updatedAt: "desc" } }),
    prisma.disclaimerConfig.findFirst({ orderBy: { updatedAt: "desc" } })
  ]);

  const savedDisclaimer = report.disclaimerSnapshot || {};
  const latestDisclaimer = disclaimer || {};

  const resolvedDisclaimer = {
    ...latestDisclaimer,
    ...savedDisclaimer,
    message:
      typeof savedDisclaimer.message === "string" &&
      savedDisclaimer.message.trim()
        ? savedDisclaimer.message
        : latestDisclaimer.message || ""
  };

  return {
    header: report.headerSnapshot || header || {},
    disclaimer: resolvedDisclaimer
  };
}

function textHeight(doc, text, width, fontSize, opts = {}) {
  doc.font(opts.bold ? "Helvetica-Bold" : "Helvetica").fontSize(fontSize);

  return Math.max(
    fontSize * 1.25,
    doc.heightOfString(String(text ?? ""), {
      width: Math.max(20, width - 10),
      lineGap: 1,
      paragraphGap: 1
    }) + 8
  );
}

function drawCell(doc, x, y, w, h, text, options = {}) {
  doc.lineWidth(0.6).strokeColor("#222").rect(x, y, w, h).stroke();

  doc.font(options.bold ? "Helvetica-Bold" : "Helvetica")
    .fontSize(options.fontSize || 8)
    .fillColor("#111");

  doc.text(String(text ?? ""), x + 5, y + 4, {
    width: Math.max(10, w - 10),
    height: Math.max(8, h - 8),
    lineGap: 1,
    align: options.align || "left",
    valign: "top",
    ellipsis: true
  });
}

function bidderCellText(evaluation) {
  if (!evaluation || (!evaluation.status && !evaluation.remarks)) {
    return "";
  }

  const status = evaluation.status
    ? evaluation.status === "CUSTOM"
      ? evaluation.customStatus || "Custom"
      : LABELS[evaluation.status] || evaluation.status
    : "";

  return [status, evaluation.remarks].filter(Boolean).join("\n");
}

function getDocumentRequirements(document) {
  // New structure: report-level Requirements linked to a document.
  const linked = (document.requirementLinks || [])
    .map(link => link.requirement)
    .filter(Boolean)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  if (linked.length) {
    return linked;
  }

  // Backward compatibility for older reports.
  return (document.subDocuments || [])
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

function createPdfBuffer(report, config) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margins: {
        top: 24,
        bottom: 34,
        left: 24,
        right: 24
      },
      bufferPages: true,
      autoFirstPage: true,
      compress: true,
      info: {
        Title: report.title || "Technical Evaluation",
        Author: "Evaluation System"
      }
    });

    const chunks = [];

    doc.on("data", chunk => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    const margin = 24;
    const pageW = () => doc.page.width;
    const pageH = () => doc.page.height;
    const usableW = () => pageW() - margin * 2;

    const header = config.header || {};
    const disclaimer = config.disclaimer || {};

    const dateValue = report.evaluationDate || header.date;
    const dateText = dateValue
      ? new Date(dateValue).toLocaleDateString("en-IN")
      : "";

    const bidderGroups = [];
    const bidders = report.bidders || [];
    const perPageBidders = 4;

    for (let i = 0; i < bidders.length; i += perPageBidders) {
      bidderGroups.push(bidders.slice(i, i + perPageBidders));
    }

    if (!bidderGroups.length) {
      bidderGroups.push([]);
    }

    function drawPageHeading() {
      const w = usableW();

      const headerParts = String(report.additionalHeader || "")
        .split("|")
        .map(value => value.trim());

      const organizationName =
        headerParts[0] ||
        header.organizationName ||
        "Airports Authority of India";

      const departmentName =
        headerParts[1] ||
        header.departmentName ||
        "Department of Information Technology";

      const reportHeading =
        report.title ||
        header.reportHeading ||
        "Comparative Technical Evaluation";

      doc.fillColor("#111")
        .font("Helvetica-Bold")
        .fontSize(11)
        .text(organizationName, margin, 20, {
          width: w,
          align: "center"
        });

      doc.font("Helvetica-Bold")
        .fontSize(10)
        .text(departmentName, margin, 35, {
          width: w,
          align: "center"
        });

      doc.font("Helvetica-Bold")
        .fontSize(9)
        .text(reportHeading, margin, 50, {
          width: w,
          align: "center"
        });

      const tenderNumber =
        report.tenderBidNumber ||
        header.tenderBidNumber ||
        "";

      const estimatedValue =
        report.estimatedValue ||
        header.estimatedValue ||
        "";

      const details = [
        tenderNumber ? `GeM Bid Number: ${tenderNumber}` : "",
        dateText ? `Date: ${dateText}` : "",
        estimatedValue ? `Estimated Value: ${estimatedValue}` : ""
      ]
        .filter(Boolean)
        .join("     ");

      if (details) {
        doc.font("Helvetica")
          .fontSize(8)
          .text(details, margin, 65, {
            width: w,
            align: "center"
          });
      }

      return 80;
    }

    const evaluationMap = new Map(
      (report.evaluations || []).map(evaluation => [
        `${evaluation.bidderId}:${evaluation.documentId}:${evaluation.subDocumentId || "root"}`,
        evaluation
      ])
    );

    function evaluationFor(bidder, document, legacyRequirement) {
      const rootEvaluation = evaluationMap.get(
        `${bidder.id}:${document.id}:root`
      );

      if (rootEvaluation) {
        return rootEvaluation;
      }

      // Compatibility with older child-level evaluation records.
      if (legacyRequirement && legacyRequirement.id) {
        const exact = evaluationMap.get(
          `${bidder.id}:${document.id}:${legacyRequirement.id}`
        );

        if (exact) {
          return exact;
        }
      }

      const legacy = (report.evaluations || []).find(item =>
        item.bidderId === bidder.id &&
        item.documentId === document.id &&
        item.subDocumentId &&
        (item.status || item.remarks)
      );

      return legacy || null;
    }

    const documents = (report.documents || [])
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    

    bidderGroups.forEach((group, groupIndex) => {
      if (groupIndex > 0) {
        doc.addPage();
      }

      const fixedWidths = [34, 145, 175];

      const bidderWidth = Math.max(
        72,
        (usableW() -
          fixedWidths.reduce((sum, width) => sum + width, 0)) /
          Math.max(1, group.length)
      );

      const widths = [
        ...fixedWidths,
        ...Array(group.length).fill(bidderWidth)
      ];

      const xs = widths.map((_, index) =>
        margin +
        widths
          .slice(0, index)
          .reduce((sum, width) => sum + width, 0)
      );

      function drawTableHeader(y) {
        const labels = [
          "S.No",
          "Documents",
          "Requirements",
          ...group.map(bidder => bidder.name || "Bidder")
        ];

        const height = 25;

        labels.forEach((label, index) => {
          doc.save()
            .fillColor("#e9edf2")
            .rect(xs[index], y, widths[index], height)
            .fill()
            .restore();

          drawCell(
            doc,
            xs[index],
            y,
            widths[index],
            height,
            label,
            {
              bold: true,
              fontSize: 7,
              align: "center"
            }
          );
        });

        return y + height;
      }

      function startTablePage() {
        let y = drawPageHeading();
        y = drawTableHeader(y);
        return y;
      }

      let y = startTablePage();

      const bottomLimit = () => pageH() - 54;


const documentGroups = [];

// Group documents by their actual S.No.
for (const evaluationDocument of documents) {
  const serialNumber =
    evaluationDocument.serialNumber ??
    ((evaluationDocument.sortOrder ?? 0) + 1);

  let groupItem = documentGroups.find(
    item => String(item.serialNumber) === String(serialNumber)
  );

  if (!groupItem) {
    groupItem = {
      serialNumber,
      documents: []
    };

    documentGroups.push(groupItem);
  }

  groupItem.documents.push(evaluationDocument);
}

// Start a new page with the report heading and table header.
function startNewTablePage() {
  doc.addPage();
  return startTablePage();
}

// Render each S.No group.
for (const documentGroup of documentGroups) {
  const documentSerial = String(documentGroup.serialNumber);

  // Collect shared requirements only once per S.No.
  const sharedRequirements = [];
  const seenRequirements = new Set();

  for (const evaluationDocument of documentGroup.documents) {
    const requirements = getDocumentRequirements(evaluationDocument);

    for (const requirement of requirements) {
      const requirementKey = String(
        requirement.id ?? requirement.name
      );

      if (!seenRequirements.has(requirementKey)) {
        seenRequirements.add(requirementKey);
        sharedRequirements.push(requirement);
      }
    }
  }

  const sharedRequirementText = sharedRequirements
    .map(requirement => requirement.name || "")
    .filter(Boolean)
    .join("\n");

  // Calculate the height of each document row.
  const documentRows = documentGroup.documents.map(evaluationDocument => {
    const bidderTexts = group.map(bidder =>
      bidderCellText(
        evaluationFor(bidder, evaluationDocument, null)
      )
    );

    const bidderHeights = bidderTexts.map((value, index) =>
      textHeight(
        doc,
        value,
        widths[index + 3],
        7
      )
    );

    const height = Math.max(
      35,
      textHeight(
        doc,
        evaluationDocument.name || "",
        widths[1],
        7
      ),
      ...bidderHeights
    );

    return {
      document: evaluationDocument,
      bidderTexts,
      height
    };
  });

  const totalDocumentHeight = documentRows.reduce(
    (sum, row) => sum + row.height,
    0
  );

  const requirementsHeight = sharedRequirementText
    ? textHeight(doc, sharedRequirementText, widths[2], 7)
    : 35;

  const groupHeight = Math.max(
    totalDocumentHeight,
    requirementsHeight
  );

  // Move the complete S.No group to a fresh page if it does not fit.
  if (y + groupHeight > bottomLimit()) {
    y = startNewTablePage();
  }

  // Draw the S.No cell once for the complete group.
  drawCell(
    doc,
    xs[0],
    y,
    widths[0],
    groupHeight,
    documentSerial,
    {
      fontSize: 7,
      bold: true,
      align: "center"
    }
  );

  // Draw the shared Requirements cell once.
  drawCell(
    doc,
    xs[2],
    y,
    widths[2],
    groupHeight,
    sharedRequirementText,
    { fontSize: 7 }
  );

  // Extend the last document row to align with the merged cells.
  const extraHeight = groupHeight - totalDocumentHeight;

  if (extraHeight > 0 && documentRows.length > 0) {
    documentRows[documentRows.length - 1].height += extraHeight;
  }

  // Draw document and bidder cells separately.
  let rowY = y;

  for (const row of documentRows) {
    drawCell(
      doc,
      xs[1],
      rowY,
      widths[1],
      row.height,
      row.document.name || "",
      { fontSize: 7 }
    );

    group.forEach((bidder, bidderIndex) => {
      drawCell(
        doc,
        xs[3 + bidderIndex],
        rowY,
        widths[3 + bidderIndex],
        row.height,
        row.bidderTexts[bidderIndex],
        { fontSize: 7 }
      );
    });

    rowY += row.height;
  }

  y += groupHeight;
}



      // Declaration appears after the final bidder group.
      
if (groupIndex === bidderGroups.length - 1) {
  const message = disclaimer.message || "";

  doc.font("Helvetica").fontSize(8);

  const messageHeight = message
    ? doc.heightOfString(message, {
        width: usableW(),
        lineGap: 2
      })
    : 0;

  const signatureGap = 18;
  const signatureHeight = 22;
  const bottomGap = 55;

  const blockHeight =
    messageHeight + signatureGap + signatureHeight;

  // Move declaration to a new page if it cannot fit.
  if (y + blockHeight > pageH() - bottomGap) {
    doc.addPage();
    y = drawPageHeading();
  }

  // Position declaration near the bottom of the page.
  y = pageH() - bottomGap - blockHeight;

  if (message) {
    doc.font("Helvetica")
      .fontSize(8)
      .fillColor("#111")
      .text(message, margin, y, {
        width: usableW(),
        align: "justify",
        lineGap: 2
      });

    y += messageHeight;
  }

  y += signatureGap;

  const signatureY = y;

  doc.moveTo(margin, signatureY)
    .lineTo(margin + 170, signatureY)
    .stroke();

  doc.moveTo(pageW() - margin - 170, signatureY)
    .lineTo(pageW() - margin, signatureY)
    .stroke();

  doc.font("Helvetica")
    .fontSize(7)
    .text(
      disclaimer.signatureName || "Authorized Signatory",
      margin,
      signatureY + 5,
      { width: 170, align: "center" }
    )
    .text(
      disclaimer.designation || "Designation",
      margin,
      signatureY + 15,
      { width: 170, align: "center" }
    )
    .text(
      "Member / Chairperson",
      pageW() - margin - 170,
      signatureY + 5,
      { width: 170, align: "center" }
    );
}

    });

    // Add page numbers.
    const pageRange = doc.bufferedPageRange();

    for (let pageIndex = 0; pageIndex < pageRange.count; pageIndex += 1) {
      doc.switchToPage(pageIndex);

      doc.save();

      doc.font("Helvetica")
        .fontSize(8)
        .fillColor("#333")
        .text(
          `${pageIndex + 1}/${pageRange.count}`,
          margin,
          pageH() - 48,
          {
            width: usableW(),
            align: "right",
            lineBreak: false
          }
        );

      doc.restore();
    }

    doc.end();
  });
}

async function generateReportPdf(reportId, user) {
  await assertReportAccess(reportId, user);

  const report = await prisma.evaluationReport.findUnique({
    where: { id: reportId },
    include: {
      bidders: {
        orderBy: { sortOrder: "asc" }
      },
      documents: {
        orderBy: { sortOrder: "asc" },
        include: {
          subDocuments: {
            orderBy: { sortOrder: "asc" }
          },
          requirementLinks: {
            include: {
              requirement: true
            }
          }
        }
      },
      evaluations: true
    }
  });

  if (!report) {
    throw new AppError(
      "Report not found.",
      404,
      "REPORT_NOT_FOUND"
    );
  }

  const config = await getConfig(report);

  return createPdfBuffer(report, config);
}

module.exports = {
  generateReportPdf
};