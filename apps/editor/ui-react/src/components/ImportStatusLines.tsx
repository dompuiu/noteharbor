interface ImportStatusLinesProps {
  busyMessage: string;
  collectionsError: string;
  error: string;
  isBusy: boolean;
  isTransferring: boolean;
  loadingCollections: boolean;
  loadingShowcases: boolean;
  showcasesError: string;
}

/* The screen's one status block: loading lines, the two list errors, a busy
   server (not during a transfer, whose overlay says it already), and the last
   action's error. */
export const ImportStatusLines = function ImportStatusLines({
  busyMessage,
  collectionsError,
  error,
  isBusy,
  isTransferring,
  loadingCollections,
  loadingShowcases,
  showcasesError,
}: ImportStatusLinesProps) {
  return (
    <>
      {loadingCollections ? (
        <p className="import-status-line">Loading collections…</p>
      ) : null}
      {collectionsError ? (
        <p className="error-text">{collectionsError}</p>
      ) : null}
      {loadingShowcases ? (
        <p className="import-status-line">Loading showcases…</p>
      ) : null}
      {showcasesError ? <p className="error-text">{showcasesError}</p> : null}
      {isBusy && !isTransferring ? (
        <p className="warning-text">{busyMessage}</p>
      ) : null}
      {error ? (
        <p className="error-text" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
};
