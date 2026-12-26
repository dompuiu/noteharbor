"use no memo";

import type { JSX, ReactNode } from "react";
import type { ArchiveResult } from "../lib/use-archive-export";
import archiveGlyphsModule from "./archive-glyphs";

interface ArchiveResultCardProperties {
  readonly collectionCount: number;
  readonly result: ArchiveResult;
}

interface TransferProgressOverlayProperties {
  readonly archiveName: string;
  readonly collectionCount: number;
  readonly exporting: boolean;
  readonly importing: boolean;
  readonly showcaseCount: number;
  readonly uploadProgress:
    | { readonly percent: number | undefined; readonly phase: string }
    | undefined;
}

interface TransferProgressCardProperties {
  readonly archiveName: string;
  readonly collectionCount: number;
  readonly exporting: boolean;
  readonly importing: boolean;
  readonly progressContent: LockedReactNode;
  readonly showcaseCount: number;
  readonly title: string;
}

interface ImportProgressOptions {
  readonly exporting: boolean;
  readonly uploadProgress:
    | { readonly percent: number | undefined; readonly phase: string }
    | undefined;
  readonly uploading: boolean;
}

const { ArchiveGlyph } = archiveGlyphsModule,
  overlayAriaLabel = function overlayAriaLabel(isImporting: boolean): string {
    if (isImporting) {
      return "Importing archive";
    }
    return "Preparing archive export";
  },
  overlayTitle = function overlayTitle(isImporting: boolean): string {
    if (isImporting) {
      return "Importing archive...";
    }
    return "Preparing export...";
  },
  resolveImportProgressDetail = function resolveImportProgressDetail(
    options: ImportProgressOptions,
  ): string {
    if (options.exporting) {
      return "Packing the selected records...";
    }
    if (options.uploadProgress?.phase === "processing") {
      return "Upload complete. Processing on server...";
    }
    return "Working...";
  },
  UploadProgressMeter = function UploadProgressMeter({
    uploadProgress,
  }: {
    readonly uploadProgress: ImportProgressOptions["uploadProgress"];
  }): JSX.Element {
    return (
      <div className="import-progress-meter">
        <progress
          value={uploadProgress?.percent ?? 0}
          max="100"
          aria-label="Upload progress"
        />
        <span className="muted">{uploadProgress?.percent}% uploaded</span>
      </div>
    );
  },
  importProgressContent = function importProgressContent(
    options: ImportProgressOptions,
  ): ReactNode {
    if (options.uploading) {
      return <UploadProgressMeter uploadProgress={options.uploadProgress} />;
    }
    return (
      <p className="muted import-progress-detail">
        {resolveImportProgressDetail(options)}
      </p>
    );
  },
  ArchiveResultPath = function ArchiveResultPath({
    path,
  }: {
    readonly path: string | undefined;
  }): JSX.Element | undefined {
    if (path === undefined || path.length === 0) {
      return undefined;
    }
    return <p className="import-result-meta">Saved to {path}</p>;
  },
  ArchiveResultCounts = function ArchiveResultCounts({
    collectionCount,
    result,
  }: ArchiveResultCardProperties): JSX.Element {
    return (
      <p className="import-result-meta">
        Collections included: {result.selectedCount ?? collectionCount} ·
        Showcases included: {result.selectedShowcaseCount ?? 0}
      </p>
    );
  },
  ArchiveResultOmitted = function ArchiveResultOmitted({
    omittedShowcases,
  }: {
    readonly omittedShowcases: readonly string[] | undefined;
  }): JSX.Element | undefined {
    if (omittedShowcases === undefined || omittedShowcases.length === 0) {
      return undefined;
    }
    return (
      <p className="warning-text">
        Omitted showcases (they use notes outside the selection):{" "}
        {omittedShowcases.join(", ")}
      </p>
    );
  },
  ArchiveResultCard = function ArchiveResultCard(
    properties: ArchiveResultCardProperties,
  ): JSX.Element {
    const { result } = properties;
    return (
      <section className="import-result" role="status">
        <span className="import-result-glyph" aria-hidden="true">
          <ArchiveGlyph />
        </span>
        <div className="import-result-copy">
          <h2>Your archive is ready</h2>
          <p className="import-result-file">{result.exported}</p>
          <ArchiveResultPath path={result.path} />
          <ArchiveResultCounts {...properties} />
          <ArchiveResultOmitted omittedShowcases={result.omittedShowcases} />
        </div>
      </section>
    );
  },
  TransferProgressDetails = function TransferProgressDetails(
    properties: TransferProgressCardProperties,
  ): JSX.Element {
    return (
      <>
        {Boolean(properties.importing && properties.archiveName) && (
          <p className="muted import-progress-detail">
            {properties.archiveName}
          </p>
        )}
        {properties.exporting && (
          <p className="muted import-progress-detail">
            {properties.collectionCount} collection(s),{" "}
            {properties.showcaseCount} showcase(s) selected
          </p>
        )}
      </>
    );
  },
  TransferProgressCard = function TransferProgressCard(
    properties: TransferProgressCardProperties,
  ): JSX.Element {
    return (
      <div className="import-progress-card">
        <span
          className="scrape-spinner import-progress-spinner"
          aria-hidden="true"
        />
        <p className="import-progress-title">{properties.title}</p>
        <TransferProgressDetails {...properties} />
        {properties.progressContent}
      </div>
    );
  },
  isUploading = function isUploading(
    properties: TransferProgressOverlayProperties,
  ): boolean {
    return (
      properties.importing &&
      properties.uploadProgress?.phase === "uploading" &&
      Number.isInteger(properties.uploadProgress.percent)
    );
  },
  buildTransferProgressCardProperties =
    function buildTransferProgressCardProperties(
      properties: TransferProgressOverlayProperties,
    ): TransferProgressCardProperties {
      return {
        archiveName: properties.archiveName,
        collectionCount: properties.collectionCount,
        exporting: properties.exporting,
        importing: properties.importing,
        progressContent: importProgressContent({
          exporting: properties.exporting,
          uploadProgress: properties.uploadProgress,
          uploading: isUploading(properties),
        }),
        showcaseCount: properties.showcaseCount,
        title: overlayTitle(properties.importing),
      };
    },
  TransferProgressOverlay = function TransferProgressOverlay(
    properties: TransferProgressOverlayProperties,
  ): JSX.Element {
    return (
      <div
        aria-label={overlayAriaLabel(properties.importing)}
        aria-live="polite"
        aria-modal="true"
        className="import-progress-overlay"
        role="alertdialog"
      >
        <TransferProgressCard
          {...buildTransferProgressCardProperties(properties)}
        />
      </div>
    );
  },
  importScreenResultModule = {
    ArchiveResultCard,
    TransferProgressOverlay,
  };

export default importScreenResultModule;
