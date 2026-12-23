import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DesktopTypes from "../types/desktop";

// The per-browser catalog card layout. It is a display preference only: the
// Two layouts are the Library label (identity above the photo, grade in a
// Data row) and the Auction rail (identity and grade on a fixed rail beside
// The photo). It never touches the stored Showcase, mirroring the photo size.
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
  readStoredCatalogLayout = function readStoredCatalogLayout(): CatalogLayout {
    if (typeof window === "undefined") {
      return DEFAULT_CATALOG_LAYOUT;
    }

    return normalizeCatalogLayout(
      localStorage.getItem(SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY),
    );
  },
  writeStoredCatalogLayout = function writeStoredCatalogLayout(
    catalogLayout: CatalogLayout,
  ): void {
    if (typeof window === "undefined") {
      return;
    }

    localStorage.setItem(
      SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY,
      normalizeCatalogLayout(catalogLayout),
    );
  },
  getDesktopCatalogLayoutBridge = function getDesktopCatalogLayoutBridge():
    | DesktopCatalogLayoutBridge
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = globalThis.noteHarborDesktop;

    if (!bridge) {
      return undefined;
    }

    {
      const { getShowcaseCatalogLayout, setShowcaseCatalogLayout } = bridge;

      if (
        typeof getShowcaseCatalogLayout !== "function" ||
        typeof setShowcaseCatalogLayout !== "function"
      ) {
        return undefined;
      }

      return {
        getShowcaseCatalogLayout: async () =>
          getShowcaseCatalogLayout.call(bridge),
        setShowcaseCatalogLayout: async (layout) =>
          setShowcaseCatalogLayout.call(bridge, layout),
      };
    }
  },
  // Read the remembered layout once, then persist every change, so the choice
  // Survives a reload and applies in both view and edit mode.
  useCatalogLayout = function useCatalogLayout(): readonly [
    CatalogLayout,
    Dispatch<SetStateAction<CatalogLayout>>,
  ] {
    const [catalogLayout, setCatalogLayout] = useState(readStoredCatalogLayout),
      // The desktop app serves the web UI from an embedded server on a random
      // Port, so each launch is a fresh `localStorage` origin. Hydrate from the
      // File-backed desktop preference so the choice survives restarts.
      desktopReadyReference = useRef(false),
      initialCatalogLayoutReference = useRef(catalogLayout),
      catalogLayoutReference = useRef(catalogLayout);

    useEffect(() => {
      catalogLayoutReference.current = catalogLayout;
    });

    useEffect(() => {
      const bridge = getDesktopCatalogLayoutBridge();
      let isCancelled = false;

      if (bridge) {
        const applyHydratedLayout = function applyHydratedLayout(
            value: string | undefined,
          ): void {
            if (isCancelled || value === undefined) {
              return;
            }
            // A change made before hydration finished wins over the stored value.
            const normalized = normalizeCatalogLayout(value);
            if (
              catalogLayoutReference.current ===
                initialCatalogLayoutReference.current &&
              normalized !== catalogLayoutReference.current
            ) {
              setCatalogLayout(normalized);
            }
          },
          hydrateCatalogLayout =
            async function hydrateCatalogLayout(): Promise<void> {
              try {
                applyHydratedLayout(await bridge.getShowcaseCatalogLayout());
              } catch {
                // A missing bridge or failed read leaves the local layout in place.
              } finally {
                if (!isCancelled) {
                  desktopReadyReference.current = true;
                }
              }
            };
        void hydrateCatalogLayout();
      }

      return (): void => {
        isCancelled = true;
      };
    }, []);

    useEffect(() => {
      writeStoredCatalogLayout(catalogLayout);
      if (!desktopReadyReference.current) {
        return;
      }

      const bridge = getDesktopCatalogLayoutBridge();
      if (!bridge) {
        return;
      }

      {
        const persistCatalogLayout =
          async function persistCatalogLayout(): Promise<void> {
            try {
              await bridge.setShowcaseCatalogLayout(catalogLayout);
            } catch {
              // A missing bridge or failed write leaves the stored layout unchanged.
            }
          };
        void persistCatalogLayout();
      }
    }, [catalogLayout]);

    return [catalogLayout, setCatalogLayout];
  },
  catalogLayoutModule = {
    CATALOG_LAYOUT_OPTIONS,
    DEFAULT_CATALOG_LAYOUT,
    isCatalogLayout,
    normalizeCatalogLayout,
    useCatalogLayout,
  };

type CatalogLayout = (typeof CATALOG_LAYOUT_OPTIONS)[number]["value"];

interface DesktopCatalogLayoutBridge {
  readonly getShowcaseCatalogLayout: NonNullable<
    DesktopTypes.NoteHarborDesktop["getShowcaseCatalogLayout"]
  >;
  readonly setShowcaseCatalogLayout: NonNullable<
    DesktopTypes.NoteHarborDesktop["setShowcaseCatalogLayout"]
  >;
}

export default catalogLayoutModule;
