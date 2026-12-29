/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, import/no-named-export, typescript/promise-function-async, unicorn-js/no-adjacent-block-comments -- Catalog layout preference owns storage, desktop hydration, and persistence in one controller; jscpd markers wrap the React-parity module. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import showcasePreferenceModule, {
  type ShowcasePreferenceBridge,
} from "./showcase-preference";
import type { Accessor } from "solid-js";

/* jscpd:ignore-start */
type CatalogLayout = "labels" | "rail";

const SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY = "noteharbor.showcaseCatalogLayout",
  CATALOG_LAYOUT_OPTIONS = [
    { icon: "labels", label: "Library label", value: "labels" },
    { icon: "rail", label: "Auction rail", value: "rail" },
  ] as const,
  DEFAULT_CATALOG_LAYOUT: CatalogLayout = "labels",
  catalogLayoutValues = new Set<string>(
    CATALOG_LAYOUT_OPTIONS.map((option) => option.value),
  ),
  isCatalogLayout = function isCatalogLayout(
    value: unknown,
  ): value is CatalogLayout {
    return typeof value === "string" && catalogLayoutValues.has(value);
  },
  normalizeCatalogLayout = function normalizeCatalogLayout(
    value?: unknown,
  ): CatalogLayout {
    if (isCatalogLayout(value)) {
      return value;
    }
    return DEFAULT_CATALOG_LAYOUT;
  },
  /* jscpd:ignore-end */
  getDesktopCatalogLayoutBridge = function getDesktopCatalogLayoutBridge():
    | ShowcasePreferenceBridge<CatalogLayout>
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    const bridge = globalThis.noteHarborDesktop,
      { getShowcaseCatalogLayout, setShowcaseCatalogLayout } = bridge ?? {};
    if (
      typeof getShowcaseCatalogLayout !== "function" ||
      typeof setShowcaseCatalogLayout !== "function"
    ) {
      return undefined;
    }
    return {
      read: (): Promise<string | undefined> => getShowcaseCatalogLayout(),
      write: async (value: CatalogLayout): Promise<void> => {
        await setShowcaseCatalogLayout(value);
      },
    };
  },
  useCatalogLayout = function useCatalogLayout(): readonly [
    Accessor<CatalogLayout>,
    (
      value: CatalogLayout | ((current: CatalogLayout) => CatalogLayout),
    ) => void,
  ] {
    return showcasePreferenceModule.useShowcasePreference({
      defaultValue: DEFAULT_CATALOG_LAYOUT,
      normalize: normalizeCatalogLayout,
      resolveBridge: getDesktopCatalogLayoutBridge,
      storageKey: SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY,
    });
  },
  catalogLayoutModule = {
    CATALOG_LAYOUT_OPTIONS,
    DEFAULT_CATALOG_LAYOUT,
    isCatalogLayout,
    normalizeCatalogLayout,
    useCatalogLayout,
  };

export type { CatalogLayout };
export default catalogLayoutModule;
