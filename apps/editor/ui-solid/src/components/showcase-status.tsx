/* oxlint-disable eslint/sort-imports -- Status keeps the live region, action banner, loading line, and load-error card together. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";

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
const ShowcaseLoadErrorCopySolid =
    function ShowcaseLoadErrorCopySolid(properties: {
      readonly loadError: string;
    }): JSX.Element {
      return (
        <div class="showcase-load-error-copy" role="alert">
          <p class="showcase-empty-title">Could not load this showcase.</p>
          <p class="showcase-empty-text muted">{properties.loadError}</p>
          <p class="showcase-empty-text muted">
            The saved Showcase is untouched. Try the request again.
          </p>
        </div>
      );
    },
  ShowcaseLoadErrorActionsSolid =
    function ShowcaseLoadErrorActionsSolid(properties: {
      readonly onRetry: () => void;
    }): JSX.Element {
      return (
        <div class="showcase-empty-actions">
          <button
            class="button button-primary"
            onClick={(): void => {
              properties.onRetry();
            }}
            type="button"
          >
            Try again
          </button>
        </div>
      );
    },
  ShowcaseLoadErrorSolid = function ShowcaseLoadErrorSolid(properties: {
    readonly loadError: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <div class="showcase-empty-box showcase-empty-box--quiet showcase-load-error">
        <ShowcaseLoadErrorCopySolid loadError={properties.loadError} />
        <ShowcaseLoadErrorActionsSolid onRetry={properties.onRetry} />
      </div>
    );
  },
  ShowcaseStatusAnnouncerSolid = function ShowcaseStatusAnnouncerSolid(
    properties: AnnouncementProperties,
  ): JSX.Element {
    return (
      <p aria-live="polite" class="showcase-announcer" role="status">
        {properties.announcement}
      </p>
    );
  },
  ShowcaseStatusActionErrorSolid = function ShowcaseStatusActionErrorSolid(
    properties: ActionErrorProperties,
  ): JSX.Element {
    return (
      <Show when={properties.actionError !== ""}>
        <p class="showcase-error" role="alert">
          {properties.actionError}
        </p>
      </Show>
    );
  },
  ShowcaseStatusLoadStateSolid = function ShowcaseStatusLoadStateSolid(
    properties: LoadErrorProperties,
  ): JSX.Element {
    return (
      <>
        <Show when={properties.loading}>
          <p class="muted showcase-empty">Loading showcase…</p>
        </Show>
        <Show when={!properties.loading && properties.loadError !== ""}>
          <ShowcaseLoadErrorSolid
            loadError={properties.loadError}
            onRetry={properties.onRetry}
          />
        </Show>
      </>
    );
  },
  ShowcaseStatus = function ShowcaseStatus(
    properties: ShowcaseStatusProperties,
  ): JSX.Element {
    return (
      <>
        <ShowcaseStatusAnnouncerSolid announcement={properties.announcement} />
        <ShowcaseStatusActionErrorSolid actionError={properties.actionError} />
        <ShowcaseStatusLoadStateSolid
          loadError={properties.loadError}
          loading={properties.loading}
          onRetry={properties.onRetry}
        />
      </>
    );
  };

export default ShowcaseStatus;
