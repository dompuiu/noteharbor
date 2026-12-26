"use no memo";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import bulkPanelLayoutModule from "./bulk-panel-layout";

interface BulkPanelModelProperties {
  readonly anchorRef: LockedReferenceObject<LockedElement | null>;
  readonly error?: string;
  readonly focusRef: LockedReferenceObject<{
    readonly focus: () => void;
  } | null>;
  readonly onClose: () => void;
  readonly saving?: boolean;
  readonly width?: number;
}

interface BulkPanelLayout {
  readonly bottom: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly width: number;
}

type BulkPanelKeyDownHandler = (
  event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
) => void;

interface BulkPanelKeyboard {
  readonly handleKeyDown: BulkPanelKeyDownHandler;
  readonly panelReference: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface BulkPanelState extends BulkPanelKeyboard {
  readonly layout: BulkPanelLayout;
  readonly titleId: string;
}

const { defaultPanelWidth, panelLayout, trapPanelTab } = bulkPanelLayoutModule,
  handleBulkPanelEscape = function handleBulkPanelEscape(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    isSaving: boolean,
    onClose: () => void,
  ): void {
    if (isSaving) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onClose();
  },
  useBulkPanelKeyboard = function useBulkPanelKeyboard(
    isSaving: boolean,
    onClose: () => void,
  ): BulkPanelKeyboard {
    const panelReference = useRef<LockedHTMLDivElement | null>(null),
      handleKeyDown = function handleKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
      ): void {
        if (event.key === "Escape") {
          handleBulkPanelEscape(event, isSaving, onClose);
          return;
        }
        if (event.key === "Tab") {
          trapPanelTab(event, panelReference);
        }
      };
    return { handleKeyDown, panelReference };
  },
  updateBulkPanelLayoutOnChange = function updateBulkPanelLayoutOnChange(
    anchorReference: LockedReferenceObject<LockedElement | null>,
    width: number,
    setLayout: (next: BulkPanelLayout) => void,
  ): () => void {
    const update = function update(): void {
      setLayout(panelLayout(anchorReference.current ?? undefined, width));
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { capture: true });
    return (): void => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  },
  useBulkPanelLayout = function useBulkPanelLayout(
    anchorReference: LockedReferenceObject<LockedElement | null>,
    width: number,
  ): BulkPanelLayout {
    const [layout, setLayout] = useState(() => panelLayout(undefined, width));
    useLayoutEffect(
      (): (() => void) =>
        updateBulkPanelLayoutOnChange(anchorReference, width, setLayout),
      [anchorReference, width],
    );
    return layout;
  },
  // A failed write leaves the panel open for a retry, but the disabled Apply
  // Button that had focus is now gone (or re-enabled unfocused). Move focus to
  // The panel itself so Escape and the Tab trap work again.
  useBulkPanelFocusEffects = function useBulkPanelFocusEffects(
    focusReference: BulkPanelModelProperties["focusRef"],
    error: string,
    panelReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): void {
    useEffect(() => {
      focusReference.current?.focus();
    }, [focusReference]);
    useEffect(() => {
      if (error) {
        panelReference.current?.focus();
      }
    }, [error, panelReference]);
  },
  resolvePrimaryContent = function resolvePrimaryContent(
    primaryLabel: string,
    isSaving: boolean,
  ): string {
    if (isSaving) {
      return "Applying…";
    }
    return primaryLabel;
  },
  useBulkPanelState = function useBulkPanelState(
    properties: BulkPanelModelProperties,
  ): BulkPanelState {
    const width = properties.width ?? defaultPanelWidth,
      isSaving = properties.saving ?? false,
      error = properties.error ?? "",
      keys = useBulkPanelKeyboard(isSaving, properties.onClose),
      titleId = useId(),
      layout = useBulkPanelLayout(properties.anchorRef, width);
    useBulkPanelFocusEffects(properties.focusRef, error, keys.panelReference);
    return {
      handleKeyDown: keys.handleKeyDown,
      layout,
      panelReference: keys.panelReference,
      titleId,
    };
  },
  createPanelReferenceSetter = function createPanelReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return function setPanelElement(
      element: LockedHTMLDivElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  bulkPanelModelModule = {
    createPanelReferenceSetter,
    resolvePrimaryContent,
    useBulkPanelState,
  };

export default bulkPanelModelModule;
