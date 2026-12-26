"use no memo";

import type { JSX } from "react";

interface ShowcaseStatusProperties {
  readonly actionError: string;
  readonly announcement: string;
  readonly loadError: string;
  readonly loading: boolean;
  readonly onRetry: () => void;
}

interface AnnouncementProperties {
  readonly announcement: string;
}

interface ActionErrorProperties {
  readonly actionError: string;
}

interface LoadErrorProperties {
  readonly loadError: string;
  readonly loading: boolean;
  readonly onRetry: () => void;
}

// The screen's spoken status and its three page-level states: the live region,
// The action banner, the loading line and the failed-load card with its one
// Retry.
const ShowcaseLoadErrorCopy = function ShowcaseLoadErrorCopy({
    loadError,
  }: {
    readonly loadError: string;
  }): JSX.Element {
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
    readonly onRetry: () => void;
  }): JSX.Element {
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
  ShowcaseLoadError = function ShowcaseLoadError({
    loadError,
    onRetry,
  }: {
    readonly loadError: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <div className="showcase-empty-box showcase-empty-box--quiet showcase-load-error">
        <ShowcaseLoadErrorCopy loadError={loadError} />
        <ShowcaseLoadErrorActions onRetry={onRetry} />
      </div>
    );
  },
  ShowcaseStatusAnnouncer = function ShowcaseStatusAnnouncer({
    announcement,
  }: AnnouncementProperties): JSX.Element {
    return (
      <p aria-live="polite" className="showcase-announcer" role="status">
        {announcement}
      </p>
    );
  },
  ShowcaseStatusActionError = function ShowcaseStatusActionError({
    actionError,
  }: ActionErrorProperties): JSX.Element | undefined {
    if (actionError === "") {
      return undefined;
    }
    return (
      <p className="showcase-error" role="alert">
        {actionError}
      </p>
    );
  },
  ShowcaseStatusLoadState = function ShowcaseStatusLoadState({
    loadError,
    loading,
    onRetry,
  }: LoadErrorProperties): JSX.Element {
    return (
      <>
        {loading && <p className="muted showcase-empty">Loading showcase…</p>}
        {!loading && loadError !== "" && (
          <ShowcaseLoadError loadError={loadError} onRetry={onRetry} />
        )}
      </>
    );
  },
  ShowcaseStatus = function ShowcaseStatus(
    properties: ShowcaseStatusProperties,
  ): JSX.Element {
    return (
      <>
        <ShowcaseStatusAnnouncer announcement={properties.announcement} />
        <ShowcaseStatusActionError actionError={properties.actionError} />
        <ShowcaseStatusLoadState
          loadError={properties.loadError}
          loading={properties.loading}
          onRetry={properties.onRetry}
        />
      </>
    );
  };

export default ShowcaseStatus;
