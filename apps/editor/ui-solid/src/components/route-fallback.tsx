import type { JSX } from "@solidjs/web";
import sidebarIconModule from "./sidebar-icon";

const { ItemIcon } = sidebarIconModule,
  LoadingMark = function LoadingMark(): JSX.Element {
    return (
      <span aria-hidden="true" class="loading-mark">
        <ItemIcon elementClass="loading-mark-icon" icon="banknote" />
      </span>
    );
  },
  LoadingBrand = function LoadingBrand(): JSX.Element {
    return (
      <div class="loading-brand">
        <LoadingMark />
        <span class="loading-wordmark">Note Harbor</span>
      </div>
    );
  },
  LoadingMeter = function LoadingMeter(): JSX.Element {
    return (
      <span aria-hidden="true" class="loading-meter">
        <span class="loading-meter-bar" />
      </span>
    );
  },
  LoadingScreenBody = function LoadingScreenBody(): JSX.Element {
    return (
      <div class="loading-screen-body">
        <LoadingBrand />
        <h1 class="loading-title">Opening your archive</h1>
        <p aria-live="polite" class="loading-detail" role="status">
          Loading…
        </p>
        <LoadingMeter />
      </div>
    );
  },
  LoadingScreen = function LoadingScreen(): JSX.Element {
    return (
      <div class="panel loading-screen">
        <LoadingScreenBody />
      </div>
    );
  },
  RouteFallback = function RouteFallback(): JSX.Element {
    return (
      <section class="screen-stack narrow-stack">
        <LoadingScreen />
      </section>
    );
  };

export default RouteFallback;
