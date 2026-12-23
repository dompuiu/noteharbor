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
const ImportStatusLines = function ImportStatusLines({
  busyMessage,
  collectionsError,
  error,
  isBusy,
  isTransferring,
  loadingCollections,
  loadingShowcases,
  showcasesError,
}: ImportStatusLinesProperties): JSX.Element {
  return (
    <>
      {loadingCollections && (
        <p className="import-status-line">Loading collections…</p>
      )}
      {Boolean(collectionsError) && (
        <p className="error-text">{collectionsError}</p>
      )}
      {loadingShowcases && (
        <p className="import-status-line">Loading showcases…</p>
      )}
      {Boolean(showcasesError) && (
        <p className="error-text">{showcasesError}</p>
      )}
      {isBusy && !isTransferring && (
        <p className="warning-text">{busyMessage}</p>
      )}
      {Boolean(error) && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </>
  );
};

export default ImportStatusLines;
