import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { NoteHarborDesktop } from "../types/desktop";

// The per-browser catalog card layout. It is a display preference only: the
// two layouts are the Library label (identity above the photo, grade in a
// data row) and the Auction rail (identity and grade on a fixed rail beside
// the photo). It never touches the stored Showcase, mirroring the photo size.
const SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY = "noteharbor.showcaseCatalogLayout";

const CATALOG_LAYOUT_OPTIONS = [
  { value: "labels", label: "Library label", icon: "labels" },
  { value: "rail", label: "Auction rail", icon: "rail" },
] as const;

type CatalogLayout = (typeof CATALOG_LAYOUT_OPTIONS)[number]["value"];

const DEFAULT_CATALOG_LAYOUT: CatalogLayout = "labels";

const catalogLayoutValues = new Set<string>(
  CATALOG_LAYOUT_OPTIONS.map((option) => option.value),
);

function isCatalogLayout(value: unknown): value is CatalogLayout {
  return typeof value === "string" && catalogLayoutValues.has(value);
}

function normalizeCatalogLayout(value: unknown): CatalogLayout {
  return isCatalogLayout(value) ? value : DEFAULT_CATALOG_LAYOUT;
}

function readStoredCatalogLayout(): CatalogLayout {
  if (typeof window === "undefined") {
    return DEFAULT_CATALOG_LAYOUT;
  }

  return normalizeCatalogLayout(
    window.localStorage.getItem(SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY),
  );
}

function writeStoredCatalogLayout(catalogLayout: CatalogLayout): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY,
    normalizeCatalogLayout(catalogLayout),
  );
}

interface DesktopCatalogLayoutBridge {
  getShowcaseCatalogLayout: NonNullable<
    NoteHarborDesktop["getShowcaseCatalogLayout"]
  >;
  setShowcaseCatalogLayout: NonNullable<
    NoteHarborDesktop["setShowcaseCatalogLayout"]
  >;
}

function getDesktopCatalogLayoutBridge(): DesktopCatalogLayoutBridge | null {
  if (typeof window === "undefined") {
    return null;
  }

  const bridge = window.noteHarborDesktop;
  if (
    !bridge ||
    typeof bridge.getShowcaseCatalogLayout !== "function" ||
    typeof bridge.setShowcaseCatalogLayout !== "function"
  ) {
    return null;
  }

  return {
    getShowcaseCatalogLayout: () => bridge.getShowcaseCatalogLayout!(),
    setShowcaseCatalogLayout: (layout) =>
      bridge.setShowcaseCatalogLayout!(layout),
  };
}

// Read the remembered layout once, then persist every change, so the choice
// survives a reload and applies in both view and edit mode.
function useCatalogLayout(): [
  CatalogLayout,
  Dispatch<SetStateAction<CatalogLayout>>,
] {
  const [catalogLayout, setCatalogLayout] = useState(readStoredCatalogLayout);
  // The desktop app serves the web UI from an embedded server on a random
  // port, so each launch is a fresh localStorage origin. Hydrate from the
  // file-backed desktop preference so the choice survives restarts.
  const desktopReadyRef = useRef(false);
  const initialCatalogLayoutRef = useRef(catalogLayout);
  const catalogLayoutRef = useRef(catalogLayout);

  useEffect(() => {
    catalogLayoutRef.current = catalogLayout;
  });

  useEffect(() => {
    const bridge = getDesktopCatalogLayoutBridge();
    if (!bridge) {
      return;
    }

    let cancelled = false;
    bridge
      .getShowcaseCatalogLayout()
      .then((value) => {
        if (cancelled) {
          return;
        }
        // A change made before hydration finished wins over the stored value.
        if (value == null) {
          return;
        }

        const normalized = normalizeCatalogLayout(value);
        if (
          catalogLayoutRef.current === initialCatalogLayoutRef.current &&
          normalized !== catalogLayoutRef.current
        ) {
          setCatalogLayout(normalized);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          desktopReadyRef.current = true;
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    writeStoredCatalogLayout(catalogLayout);
    if (desktopReadyRef.current) {
      getDesktopCatalogLayoutBridge()
        ?.setShowcaseCatalogLayout(catalogLayout)
        .catch(() => {});
    }
  }, [catalogLayout]);

  return [catalogLayout, setCatalogLayout];
}

export {
  CATALOG_LAYOUT_OPTIONS,
  DEFAULT_CATALOG_LAYOUT,
  SHOWCASE_CATALOG_LAYOUT_STORAGE_KEY,
  getDesktopCatalogLayoutBridge,
  isCatalogLayout,
  normalizeCatalogLayout,
  useCatalogLayout,
};
