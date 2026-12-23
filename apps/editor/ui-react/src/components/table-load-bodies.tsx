import type { JSX } from "react";

// The two bodies the notes cards show instead of rows. The Table screen and
// The All notes screen wrap them in their own card, but the loading and failed
// States read and behave the same in both places.

const TableLoadingBody = function TableLoadingBody({
    detail,
  }: {
    readonly detail: string;
  }): JSX.Element {
    return (
      <div className="table-loading-body" role="status">
        <p className="table-loading-title">Loading notes…</p>
        <p className="table-loading-detail">{detail}</p>
      </div>
    );
  },
  TableLoadErrorBody = function TableLoadErrorBody({
    error,
    errorTitle,
    onRetry,
  }: {
    readonly error: string;
    readonly errorTitle: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <div className="table-load-error-body">
        <div className="table-load-error-copy" role="alert">
          <h2 className="table-load-error-title">{errorTitle}</h2>
          <p className="table-load-error-detail">{error}</p>
        </div>
        <p className="table-load-error-note">
          Your notes stay on this device and aren’t affected.
        </p>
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
  tableLoadBodiesModule = {
    TableLoadErrorBody,
    TableLoadingBody,
  };

export default tableLoadBodiesModule;
