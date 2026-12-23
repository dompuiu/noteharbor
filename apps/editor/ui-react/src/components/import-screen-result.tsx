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
  importProgressContent = function importProgressContent(options: {
    readonly exporting: boolean;
    readonly uploadProgress:
      | { readonly percent: number | undefined; readonly phase: string }
      | undefined;
    readonly uploading: boolean;
  }): ReactNode {
    const { exporting, uploadProgress, uploading } = options;
    if (uploading) {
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
    }
    let content3 = "Working...";
    if (exporting) {
      content3 = "Packing the selected records...";
    } else if (uploadProgress?.phase === "processing") {
      content3 = "Upload complete. Processing on server...";
    }
    return <p className="muted import-progress-detail">{content3}</p>;
  },
  ArchiveResultCard = function ArchiveResultCard({
    collectionCount,
    result,
  }: ArchiveResultCardProperties): JSX.Element {
    return (
      <section className="import-result" role="status">
        <span className="import-result-glyph" aria-hidden="true">
          <ArchiveGlyph />
        </span>
        <div className="import-result-copy">
          <h2>Your archive is ready</h2>
          <p className="import-result-file">{result.exported}</p>
          {Boolean(result.path) && (
            <p className="import-result-meta">Saved to {result.path}</p>
          )}
          <p className="import-result-meta">
            Collections included: {result.selectedCount ?? collectionCount} ·
            Showcases included: {result.selectedShowcaseCount ?? 0}
          </p>
          {result.omittedShowcases !== undefined &&
            result.omittedShowcases.length > 0 && (
              <p className="warning-text">
                Omitted showcases (they use notes outside the selection):{" "}
                {result.omittedShowcases.join(", ")}
              </p>
            )}
        </div>
      </section>
    );
  },
  TransferProgressOverlay = function TransferProgressOverlay({
    archiveName,
    collectionCount,
    exporting,
    importing,
    showcaseCount,
    uploadProgress,
  }: TransferProgressOverlayProperties): JSX.Element {
    const uploading =
        importing &&
        uploadProgress?.phase === "uploading" &&
        Number.isInteger(uploadProgress.percent),
      resolvedAriaLabel = overlayAriaLabel(importing),
      content = overlayTitle(importing),
      content2 = importProgressContent({
        exporting,
        uploadProgress,
        uploading,
      });
    return (
      <div
        className="import-progress-overlay"
        role="alertdialog"
        aria-modal="true"
        aria-live="polite"
        aria-label={resolvedAriaLabel}
      >
        <div className="import-progress-card">
          <span
            className="scrape-spinner import-progress-spinner"
            aria-hidden="true"
          />
          <p className="import-progress-title">{content}</p>
          {Boolean(importing && archiveName) && (
            <p className="muted import-progress-detail">{archiveName}</p>
          )}
          {exporting && (
            <p className="muted import-progress-detail">
              {collectionCount} collection(s), {showcaseCount} showcase(s)
              selected
            </p>
          )}
          {content2}
        </div>
      </div>
    );
  },
  importScreenResultModule = {
    ArchiveResultCard,
    TransferProgressOverlay,
  };

export default importScreenResultModule;
