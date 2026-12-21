interface ShowcaseStatusProperties {
  actionError: string;
  announcement: string;
  loadError: string;
  loading: boolean;
  onRetry: () => void;
}

// The screen's spoken status and its three page-level states: the live region,
// The action banner, the loading line and the failed-load card with its one
// Retry.
const ShowcaseLoadErrorCopy = function ShowcaseLoadErrorCopy({
    loadError,
  }: {
    loadError: string;
  }) {
    return (
      <div className="showcase-load-error-copy" role="alert">
        <p className="showcase-empty-title">Could not load this showcase.</p>
        <p className="showcase-empty-text muted">{loadError}</p>
        <p className="showcase-empty-text muted">
          The saved Showcase is untouched. Try the request again.
        </p>
      </div>
    );
  },
  ShowcaseLoadErrorActions = function ShowcaseLoadErrorActions({
    onRetry,
  }: {
    onRetry: () => void;
  }) {
    return (
      <div className="showcase-empty-actions">
        <button
          className="button button-primary"
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  },
  ShowcaseStatus = function ShowcaseStatus({
    actionError,
    announcement,
    loadError,
    loading,
    onRetry,
  }: ShowcaseStatusProperties) {
    return (
      <>
        <p aria-live="polite" className="showcase-announcer" role="status">
          {announcement}
        </p>

        {Boolean(actionError) && (
          <p className="showcase-error" role="alert">
            {actionError}
          </p>
        )}

        {Boolean(loading) && (
          <p className="muted showcase-empty">Loading showcase…</p>
        )}

        {Boolean(!loading && loadError) && (
          <div className="showcase-empty-box showcase-empty-box--quiet showcase-load-error">
            <ShowcaseLoadErrorCopy loadError={loadError} />
            <ShowcaseLoadErrorActions onRetry={onRetry} />
          </div>
        )}
      </>
    );
  };

export default ShowcaseStatus;
