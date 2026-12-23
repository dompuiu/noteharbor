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

// A small modal shell for the showcase's one-off forms (rename, catalog shell
// Details). The Add dialog has its own richer shell; this one is the plain
// Headed dialog both share the backdrop and Escape behaviour with.
const ShowcaseDialog = function ShowcaseDialog({
  children,
  panelClass = "",
  onClose,
  subtitle = "",
  title,
}: ShowcaseDialogProperties): JSX.Element {
  const titleId = useId(),
    panelReference = useRef<HTMLDivElement | null>(null),
    focusTrap = useFocusTrap(panelReference, { onDismiss: onClose });
  useWindowShortcuts([focusTrap]);

  // A dialog with no autofocused control would otherwise leave focus on the
  // Trigger behind the backdrop, outside the Tab trap.
  useEffect(() => {
    const panel = panelReference.current;

    if (panel && !panel.contains(document.activeElement)) {
      panel.focus();
    }
  }, []);

  let resolvedPanelClassName = "";
  if (panelClass.length > 0) {
    resolvedPanelClassName = ` ${panelClass}`;
  }
  return (
    <ModalBackdrop
      ariaLabelledBy={titleId}
      backdropClassName="showcase-manager-backdrop"
      onClose={onClose}
      panelClassName={`showcase-manager showcase-dialog${resolvedPanelClassName}`}
      panelRef={panelReference}
    >
      <div className="showcase-manager-head">
        <h2 className="showcase-manager-title" id={titleId}>
          {title}
        </h2>
        {Boolean(subtitle) && (
          <p className="showcase-manager-subtitle">{subtitle}</p>
        )}
      </div>
      {children}
    </ModalBackdrop>
  );
};

export default ShowcaseDialog;
