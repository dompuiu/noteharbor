"use no memo";

import type { JSX } from "react";

interface ImportStatusLinesProperties {
  readonly busyMessage: string;
  readonly collectionsError: string;
  readonly error: string;
  readonly isBusy: boolean;
  readonly isTransferring: boolean;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly showcasesError: string;
}

/* The screen's one status block: loading lines, the two list errors, a busy
   server (not during a transfer, whose overlay says it already), and the last
   action's error. */
const ImportLoadingStatus = function ImportLoadingStatus(
    properties: ImportStatusLinesProperties,
  ): JSX.Element {
    return (
      <>
        {properties.loadingCollections && (
          <p className="import-status-line">Loading collections…</p>
        )}
        {Boolean(properties.collectionsError) && (
          <p className="error-text">{properties.collectionsError}</p>
        )}
        {properties.loadingShowcases && (
          <p className="import-status-line">Loading showcases…</p>
        )}
        {Boolean(properties.showcasesError) && (
          <p className="error-text">{properties.showcasesError}</p>
        )}
      </>
    );
  },
  ImportActionStatus = function ImportActionStatus(
    properties: ImportStatusLinesProperties,
  ): JSX.Element {
    return (
      <>
        {properties.isBusy && !properties.isTransferring && (
          <p className="warning-text">{properties.busyMessage}</p>
        )}
        {Boolean(properties.error) && (
          <p className="error-text" role="alert">
            {properties.error}
          </p>
        )}
      </>
    );
  },
  ImportStatusLines = function ImportStatusLines(
    properties: ImportStatusLinesProperties,
  ): JSX.Element {
    return (
      <>
        <ImportLoadingStatus {...properties} />
        <ImportActionStatus {...properties} />
      </>
    );
  };

export default ImportStatusLines;
