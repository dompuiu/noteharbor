import { Show, createSignal, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import RouteFallback from "./route-fallback";
import type UiTypes from "../types/ui";

interface HydratedTableRouteProperties {
  readonly children?: ReadonlyContent;
  readonly preferencesReady: UiTypes.PreferencesReady | undefined;
}

const markHydratedLater = function markHydratedLater(
    ready: UiTypes.PreferencesReady,
    onReady: () => void,
  ): () => void {
    let isCurrent = true;
    const markHydrated = function markHydrated(): void {
      if (isCurrent) {
        onReady();
      }
    };
    void ready.then(markHydrated).catch(markHydrated);
    return (): void => {
      isCurrent = false;
    };
  },
  // eslint-disable-next-line max-lines-per-function -- waits for table preferences before showing route content.
  HydratedTableRoute = function HydratedTableRoute(
    properties: HydratedTableRouteProperties,
  ): JSX.Element {
    const [isHydrated, setIsHydrated] = createSignal(
        () => properties.preferencesReady === undefined,
      ),
      markReady = function markReady(): void {
        setIsHydrated(true);
      };

    onSettled((): undefined | (() => void) => {
      const ready = properties.preferencesReady;
      if (ready === undefined) {
        return undefined;
      }
      return markHydratedLater(ready, markReady);
    });

    return (
      <Show when={isHydrated()} fallback={<RouteFallback />}>
        {properties.children}
      </Show>
    );
  };

export default HydratedTableRoute;
