import type { JSX } from "@solidjs/web";

interface ErrorBodyProperties {
  readonly error: string;
  readonly errorTitle: string;
  readonly onRetry: () => void;
}

const TableLoadingBody = function TableLoadingBody(properties: {
    readonly detail: string;
  }): JSX.Element {
    return (
      <div class="table-loading-body" role="status">
        <p class="table-loading-title">Loading notes…</p>
        <p class="table-loading-detail">{properties.detail}</p>
      </div>
    );
  },
  TableLoadErrorCopy = function TableLoadErrorCopy(properties: {
    readonly error: string;
    readonly errorTitle: string;
  }): JSX.Element {
    return (
      <div class="table-load-error-copy" role="alert">
        <h2 class="table-load-error-title">{properties.errorTitle}</h2>
        <p class="table-load-error-detail">{properties.error}</p>
      </div>
    );
  },
  TableLoadErrorNote = function TableLoadErrorNote(): JSX.Element {
    return (
      <p class="table-load-error-note">
        Your notes stay on this device and aren’t affected.
      </p>
    );
  },
  TableLoadErrorRetry = function TableLoadErrorRetry(properties: {
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <button
        class="button button-primary"
        onClick={(): void => {
          properties.onRetry();
        }}
        type="button"
      >
        Try again
      </button>
    );
  },
  TableLoadErrorBody = function TableLoadErrorBody(
    properties: ErrorBodyProperties,
  ): JSX.Element {
    return (
      <div class="table-load-error-body">
        <TableLoadErrorCopy
          error={properties.error}
          errorTitle={properties.errorTitle}
        />
        <TableLoadErrorNote />
        <TableLoadErrorRetry onRetry={properties.onRetry} />
      </div>
    );
  },
  tableLoadBodiesModule = { TableLoadErrorBody, TableLoadingBody };

export default tableLoadBodiesModule;
