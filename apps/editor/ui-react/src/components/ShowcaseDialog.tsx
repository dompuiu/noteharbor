import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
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

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), [href], select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      );

      if (!focusables.length) {
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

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
