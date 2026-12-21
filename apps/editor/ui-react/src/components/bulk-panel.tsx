import {
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import CloseIcon from "./close-icon";
import { createPortal } from "react-dom";

// The shared shell for the panels the selection bar opens (Tags, Ownership).
// They hang above the bar instead of covering the table as a modal: the rows
// The change will touch stay visible and the bar underneath stays in place.
// The shell owns placement, the close button, Escape and the Tab trap; each
// Panel owns only its staged value and the Table screen owns the write.
const panelGap = 6,
  viewportMargin = 12,
  maxPanelHeight = 560,
  defaultPanelWidth = 440,
  defaultPanelBottom = 82,
  minPanelHeight = 180,
  viewportHeightShare = 0.7,
  panelCentre = function panelCentre(barBox: DOMRect | undefined): number {
    if (barBox) {
      return barBox.left + barBox.width / 2;
    }
    return window.innerWidth / 2;
  },
  panelLeft = function panelLeft(centre: number, clampedWidth: number): number {
    return Math.min(
      Math.max(viewportMargin, centre - clampedWidth / 2),
      Math.max(
        viewportMargin,
        window.innerWidth - clampedWidth - viewportMargin,
      ),
    );
  },
  panelBottom = function panelBottom(barBox: DOMRect | undefined): number {
    if (barBox) {
      return Math.max(
        viewportMargin,
        window.innerHeight - barBox.top + panelGap,
      );
    }
    return defaultPanelBottom;
  },
  panelAvailable = function panelAvailable(
    barBox: DOMRect | undefined,
    bottom: number,
  ): number {
    if (barBox) {
      return barBox.top - panelGap - viewportMargin;
    }
    return window.innerHeight - bottom - viewportMargin;
  },
  panelMaxHeight = function panelMaxHeight(available: number): number {
    return Math.max(
      minPanelHeight,
      Math.min(
        maxPanelHeight,
        window.innerHeight * viewportHeightShare,
        available,
      ),
    );
  },
  // Anchors the panel's bottom edge just above the selection bar, centred over
  // It and clamped to the viewport. Using `bottom` rather than a measured `top`
  // Keeps the panel attached when its content grows or shrinks.
  panelLayout = function panelLayout(
    anchor: Element | undefined,
    width: number,
  ) {
    const clampedWidth = Math.min(
        width,
        window.innerWidth - viewportMargin * 2,
      ),
      barBox = anchor?.getBoundingClientRect() ?? undefined,
      bottom = panelBottom(barBox);

    return {
      bottom,
      left: panelLeft(panelCentre(barBox), clampedWidth),
      maxHeight: panelMaxHeight(panelAvailable(barBox, bottom)),
      width: clampedWidth,
    };
  },
  trapPanelTab = function trapPanelTab(
    event: React.KeyboardEvent<HTMLDivElement>,
    panelReference: RefObject<HTMLDivElement | null>,
  ): void {
    const items = [
        ...(panelReference.current?.querySelectorAll<HTMLElement>(
          "button:not([disabled]), input:not([disabled])",
        ) ?? []),
      ],
      first = items.at(0),
      last = items.at(-1);

    if (!first || !last) {
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  },
  BulkPanelHeader = function BulkPanelHeader({
    onClose,
    saving,
    scope,
    title,
    titleId,
  }: {
    onClose: () => void;
    saving: boolean;
    scope: string;
    title: string;
    titleId: string;
  }) {
    return (
      <div className="bulk-panel-header">
        <div>
          <h2 className="bulk-panel-title" id={titleId}>
            {title}
          </h2>
          <p className="bulk-panel-scope">{scope}</p>
        </div>
        <button
          aria-label="Close"
          className="bulk-panel-close"
          disabled={saving}
          onClick={onClose}
          type="button"
        >
          <CloseIcon size={14} strokeLinejoin="round" />
        </button>
      </div>
    );
  },
  BulkPanel = function BulkPanel({
    anchorRef,
    announcer = "",
    children,
    error = "",
    focusRef,
    id,
    onClose,
    onPrimary,
    primaryDisabled = false,
    primaryLabel,
    saving = false,
    scope = "",
    secondary,
    title,
    width = defaultPanelWidth,
  }: BulkPanelProperties) {
    const panelReference = useRef<HTMLDivElement | null>(null),
      titleId = useId(),
      [layout, setLayout] = useState(() => panelLayout(undefined, width)),
      handleKeyDown = function handleKeyDown(
        event: React.KeyboardEvent<HTMLDivElement>,
      ) {
        if (event.key === "Escape") {
          if (saving) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          onClose();
          return;
        }

        if (event.key === "Tab") {
          trapPanelTab(event, panelReference);
        }
      };

    useLayoutEffect(() => {
      const update = () =>
        setLayout(panelLayout(anchorRef.current ?? undefined, width));

      update();
      window.addEventListener("resize", update);
      window.addEventListener("scroll", update, { capture: true });

      return () => {
        window.removeEventListener("resize", update);
        window.removeEventListener("scroll", update, true);
      };
    }, [anchorRef, width]);

    useEffect(() => {
      focusRef.current?.focus();
    }, [focusRef]);

    // A failed write leaves the panel open for a retry, but the disabled Apply
    // Button that had focus is now gone (or re-enabled unfocused). Move focus to
    // The panel itself so Escape and the Tab trap work again.
    useEffect(() => {
      if (error) {
        panelReference.current?.focus();
      }
    }, [error]);

    let content;

    if (saving) {
      content = "Applying…";
    } else {
      content = primaryLabel;
    }
    return createPortal(
      <div
        aria-labelledby={titleId}
        aria-modal="false"
        className="bulk-panel"
        id={id}
        onKeyDown={handleKeyDown}
        ref={panelReference}
        role="dialog"
        style={{
          bottom: layout.bottom,
          left: layout.left,
          maxHeight: layout.maxHeight,
          width: layout.width,
        }}
        tabIndex={-1}
      >
        <BulkPanelHeader
          onClose={onClose}
          saving={saving}
          scope={scope}
          title={title}
          titleId={titleId}
        />

        <div className="bulk-panel-body">{children}</div>

        <span aria-live="polite" className="bulk-panel-announcer">
          {announcer}
        </span>

        {Boolean(error) && (
          <p className="error-text bulk-panel-error" role="alert">
            {error}
          </p>
        )}

        <div className="bulk-panel-footer">
          {secondary}
          <span className="bulk-panel-spacer" />
          <button
            className="button"
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="button button-primary"
            disabled={primaryDisabled || saving}
            onClick={onPrimary}
            type="button"
          >
            {content}
          </button>
        </div>
      </div>,
      document.body,
    );
  };

interface BulkPanelProperties {
  anchorRef: RefObject<Element | null>;
  announcer?: string;
  children: ReactNode;
  error?: string;
  focusRef: RefObject<{ focus: () => void } | null>;
  id: string;
  onClose: () => void;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  primaryLabel: string;
  saving?: boolean;
  scope?: string;
  secondary?: ReactNode;
  title: string;
  width?: number;
}

export default BulkPanel;
