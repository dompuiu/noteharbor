import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { useFocusTrap } from "../lib/useFocusTrap";
import { useWindowShortcuts } from "../lib/useWindowShortcuts";
import { ModalBackdrop } from "./ModalBackdrop";

interface ShowcaseDialogProps {
  children: ReactNode;
  className?: string;
  onClose?: () => void;
  subtitle?: string;
  title: string;
}

// A small modal shell for the showcase's one-off forms (rename, catalog shell
// details). The Add dialog has its own richer shell; this one is the plain
// headed dialog both share the backdrop and Escape behaviour with.
function ShowcaseDialog({
  children,
  className = "",
  onClose,
  subtitle = "",
  title,
}: ShowcaseDialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  const focusTrap = useFocusTrap(panelRef, { onDismiss: onClose });
  useWindowShortcuts([focusTrap]);

  // A dialog with no autofocused control would otherwise leave focus on the
  // trigger behind the backdrop, outside the Tab trap.
  useEffect(() => {
    const panel = panelRef.current;

    if (panel && !panel.contains(document.activeElement)) {
      panel.focus();
    }
  }, []);

  return (
    <ModalBackdrop
      ariaLabelledBy={titleId}
      backdropClassName="showcase-manager-backdrop"
      onClose={onClose}
      panelClassName={`showcase-manager showcase-dialog${className ? ` ${className}` : ""}`}
      panelRef={panelRef}
    >
      <div className="showcase-manager-head">
        <h2 className="showcase-manager-title" id={titleId}>
          {title}
        </h2>
        {subtitle ? (
          <p className="showcase-manager-subtitle">{subtitle}</p>
        ) : null}
      </div>
      {children}
    </ModalBackdrop>
  );
}

export { ShowcaseDialog };
