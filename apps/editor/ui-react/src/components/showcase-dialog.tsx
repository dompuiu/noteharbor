"use no memo";

import { type JSX, useEffect, useId, useRef } from "react";
import ModalBackdrop from "./modal-backdrop";
import useFocusTrap from "../lib/use-focus-trap";
import useWindowShortcuts from "../lib/use-window-shortcuts";

interface ShowcaseDialogProperties {
  readonly children: LockedReactNode;
  readonly panelClass?: string;
  readonly onClose?: () => void;
  readonly subtitle?: string;
  readonly title: string;
}

interface DialogPanelState {
  readonly panelReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly titleId: string;
}

interface ShowcaseDialogHeadingProperties {
  readonly panel: DialogPanelState;
  readonly properties: ShowcaseDialogProperties;
}

// A small modal shell for the showcase's one-off forms (rename, catalog shell
// Details). The Add dialog has its own richer shell; this one is the plain
// Headed dialog both share the backdrop and Escape behaviour with.
const resolveDialogPanelClass = function resolveDialogPanelClass(
    panelClass: string,
  ): string {
    if (panelClass.length > 0) {
      return `showcase-manager showcase-dialog ${panelClass}`;
    }
    return "showcase-manager showcase-dialog";
  },
  useDialogInitialFocus = function useDialogInitialFocus(
    panelReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): void {
    // A dialog with no autofocused control would otherwise leave focus on the
    // Trigger behind the backdrop, outside the Tab trap.
    useEffect(() => {
      const panel = panelReference.current;
      if (panel && !panel.contains(document.activeElement)) {
        panel.focus();
      }
    }, [panelReference]);
  },
  useShowcaseDialogPanel = function useShowcaseDialogPanel(
    properties: ShowcaseDialogProperties,
  ): DialogPanelState {
    const titleId = useId(),
      panelReference = useRef<HTMLDivElement | null>(null),
      focusTrap = useFocusTrap(panelReference, {
        onDismiss: properties.onClose,
      });
    useWindowShortcuts([focusTrap]);
    useDialogInitialFocus(panelReference);
    return { panelReference, titleId };
  },
  ShowcaseDialogHeading = function ShowcaseDialogHeading(
    properties: ShowcaseDialogHeadingProperties,
  ): JSX.Element {
    return (
      <div className="showcase-manager-head">
        <h2 className="showcase-manager-title" id={properties.panel.titleId}>
          {properties.properties.title}
        </h2>
        {Boolean(properties.properties.subtitle) && (
          <p className="showcase-manager-subtitle">
            {properties.properties.subtitle}
          </p>
        )}
      </div>
    );
  },
  ShowcaseDialog = function ShowcaseDialog(
    properties: ShowcaseDialogProperties,
  ): JSX.Element {
    const panel = useShowcaseDialogPanel(properties);
    return (
      <ModalBackdrop
        ariaLabelledBy={panel.titleId}
        backdropClassName="showcase-manager-backdrop"
        onClose={properties.onClose}
        panelClassName={resolveDialogPanelClass(properties.panelClass ?? "")}
        panelRef={panel.panelReference}
      >
        <ShowcaseDialogHeading panel={panel} properties={properties} />
        {properties.children}
      </ModalBackdrop>
    );
  };

export default ShowcaseDialog;
