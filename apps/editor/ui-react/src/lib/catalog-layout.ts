"use no memo";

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
  hasCatalogLayoutBridgeMethods = function hasCatalogLayoutBridgeMethods(
    bridge: DesktopTypes.NoteHarborDesktop,
  ): bridge is DesktopCatalogLayoutBridge {
    return (
      typeof bridge.getShowcaseCatalogLayout === "function" &&
      typeof bridge.setShowcaseCatalogLayout === "function"
    );
  },
  getDesktopCatalogLayoutBridge = function getDesktopCatalogLayoutBridge():
    | DesktopCatalogLayoutBridge
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = globalThis.noteHarborDesktop;
    if (!bridge || !hasCatalogLayoutBridgeMethods(bridge)) {
      return undefined;
    }

    return {
      getShowcaseCatalogLayout: async () => bridge.getShowcaseCatalogLayout(),
      setShowcaseCatalogLayout: async (layout) =>
        bridge.setShowcaseCatalogLayout(layout),
    };
  },
  applyHydratedCatalogLayout = function applyHydratedCatalogLayout(
    value: string | undefined,
    options: Readonly<CatalogLayoutHydrationOptions>,
  ): void {
    if (options.isCancelled() || value === undefined) {
      return;
    }
    // A change made before hydration finished wins over the stored value.
    const references = options.references.current,
      currentLayout = references.catalogLayoutReference.current,
      normalized = normalizeCatalogLayout(value);

    if (
      references.initialCatalogLayoutReference.current === currentLayout &&
      normalized !== currentLayout
    ) {
      options.setCatalogLayout(normalized);
    }
  },
  markCatalogLayoutReady = function markCatalogLayoutReady(
    options: Readonly<CatalogLayoutHydrationOptions>,
  ): void {
    if (!options.isCancelled()) {
      Reflect.set(
        options.references.current.desktopReadyReference,
        "current",
        true,
      );
    }
  },
  startCatalogLayoutHydration = async function startCatalogLayoutHydration(
    options: Readonly<CatalogLayoutHydrationOptions>,
  ): Promise<void> {
    try {
      const value = await options.bridge.getShowcaseCatalogLayout();
      applyHydratedCatalogLayout(value, options);
    } catch {
      // A missing bridge or failed read leaves the local layout in place.
    } finally {
      markCatalogLayoutReady(options);
    }
  },
  persistCatalogLayoutToBridge = async function persistCatalogLayoutToBridge(
    bridge: DesktopCatalogLayoutBridge,
    catalogLayout: CatalogLayout,
  ): Promise<void> {
    try {
      await bridge.setShowcaseCatalogLayout(catalogLayout);
    } catch {
      // A missing bridge or failed write leaves the stored layout unchanged.
    }
  },
  useCatalogLayoutReferences = function useCatalogLayoutReferences(
    catalogLayout: CatalogLayout,
  ): CatalogLayoutReferencesReference {
    const desktopReadyReference = useRef(false),
      initialCatalogLayoutReference = useRef(catalogLayout),
      catalogLayoutReference = useRef(catalogLayout),
      referencesReference = useRef<CatalogLayoutReferences>({
        catalogLayoutReference,
        desktopReadyReference,
        initialCatalogLayoutReference,
      });
    return referencesReference;
  },
  useCatalogLayoutReference = function useCatalogLayoutReference(
    catalogLayout: CatalogLayout,
    references: CatalogLayoutReferencesReference,
  ): void {
    useEffect(() => {
      Reflect.set(
        references.current.catalogLayoutReference,
        "current",
        catalogLayout,
      );
    }, [catalogLayout, references]);
  },
  useCatalogLayoutHydration = function useCatalogLayoutHydration(
    references: CatalogLayoutReferencesReference,
    setCatalogLayout: Dispatch<SetStateAction<CatalogLayout>>,
  ): void {
    useEffect(() => {
      let isCancelled = false;
      const bridge = getDesktopCatalogLayoutBridge();
      if (bridge) {
        void startCatalogLayoutHydration({
          bridge,
          isCancelled: () => isCancelled,
          references,
          setCatalogLayout,
        });
      }
      return (): void => {
        isCancelled = true;
      };
    }, [references, setCatalogLayout]);
  },
  useCatalogLayoutPersist = function useCatalogLayoutPersist(
    catalogLayout: CatalogLayout,
    references: CatalogLayoutReferencesReference,
  ): void {
    useEffect(() => {
      writeStoredCatalogLayout(catalogLayout);
      if (!references.current.desktopReadyReference.current) {
        return;
      }
      const bridge = getDesktopCatalogLayoutBridge();
      if (!bridge) {
        return;
      }
      void persistCatalogLayoutToBridge(bridge, catalogLayout);
    }, [catalogLayout, references]);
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
      references = useCatalogLayoutReferences(catalogLayout);

    useCatalogLayoutReference(catalogLayout, references);
    useCatalogLayoutHydration(references, setCatalogLayout);
    useCatalogLayoutPersist(catalogLayout, references);

    return [catalogLayout, setCatalogLayout];
  },
  catalogLayoutModule = {
    CATALOG_LAYOUT_OPTIONS,
    DEFAULT_CATALOG_LAYOUT,
    isCatalogLayout,
    normalizeCatalogLayout,
    useCatalogLayout,
  };

interface CatalogLayoutReferences {
  readonly catalogLayoutReference: LockedReferenceObject<CatalogLayout>;
  readonly desktopReadyReference: LockedReferenceObject<boolean>;
  readonly initialCatalogLayoutReference: LockedReferenceObject<CatalogLayout>;
}

type CatalogLayoutReferencesReference =
  LockedReferenceObject<CatalogLayoutReferences>;

type CatalogLayout = (typeof CATALOG_LAYOUT_OPTIONS)[number]["value"];

interface CatalogLayoutHydrationOptions {
  readonly bridge: DesktopCatalogLayoutBridge;
  readonly isCancelled: () => boolean;
  readonly references: CatalogLayoutReferencesReference;
  readonly setCatalogLayout: Dispatch<SetStateAction<CatalogLayout>>;
}

interface DesktopCatalogLayoutBridge {
  readonly getShowcaseCatalogLayout: NonNullable<
    DesktopTypes.NoteHarborDesktop["getShowcaseCatalogLayout"]
  >;
  readonly setShowcaseCatalogLayout: NonNullable<
    DesktopTypes.NoteHarborDesktop["setShowcaseCatalogLayout"]
  >;
}

export default catalogLayoutModule;
