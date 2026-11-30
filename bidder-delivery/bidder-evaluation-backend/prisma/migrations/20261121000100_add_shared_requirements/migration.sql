CREATE TABLE `Requirement` (
  `id` CHAR(36) NOT NULL,
  `reportId` CHAR(36) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `sortOrder` INTEGER NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `Requirement_reportId_sortOrder_key` (`reportId`, `sortOrder`),
  INDEX `Requirement_reportId_idx` (`reportId`),
  CONSTRAINT `Requirement_reportId_fkey` FOREIGN KEY (`reportId`) REFERENCES `EvaluationReport` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `DocumentRequirement` (
  `id` CHAR(36) NOT NULL,
  `documentId` CHAR(36) NOT NULL,
  `requirementId` CHAR(36) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `DocumentRequirement_documentId_requirementId_key` (`documentId`, `requirementId`),
  INDEX `DocumentRequirement_documentId_idx` (`documentId`),
  INDEX `DocumentRequirement_requirementId_idx` (`requirementId`),
  CONSTRAINT `DocumentRequirement_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `EvaluationDocument` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `DocumentRequirement_requirementId_fkey` FOREIGN KEY (`requirementId`) REFERENCES `Requirement` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
