/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import { type JSX, Portal } from "@solidjs/web";
import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
} from "solid-js";
import CloseIcon from "./close-icon";
import bulkPanelLayoutModule from "./bulk-panel-layout";
import reactiveModule from "../lib/reactive";

interface BulkPanelProperties {
  readonly anchor: LockedElement | undefined;
  readonly announcer?: string;
  readonly children: ReadonlyContent;
  readonly error?: string;
  readonly focus?: () => void;
  readonly id: string;
  readonly onClose: () => void;
  readonly onPrimary: () => void;
  readonly primaryDisabled?: boolean;
  readonly primaryLabel: string;
  readonly saving?: boolean;
  readonly scope?: string;
  readonly secondary?: ReadonlyContent;
  readonly title: string;
  readonly width?: number;
}

interface BulkPanelLayout {
  readonly bottom: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly width: number;
}

const { defaultPanelWidth, panelLayout, resolvePrimaryContent, trapPanelTab } =
    bulkPanelLayoutModule,
  { createDomId } = reactiveModule,
  layoutStyle = function layoutStyle(
    layout: BulkPanelLayout,
  ): JSX.CSSProperties {
    return {
      bottom: `${layout.bottom}px`,
      left: `${layout.left}px`,
      "max-height": `${layout.maxHeight}px`,
      width: `${layout.width}px`,
    };
  },
  // The shared shell for the panels the selection bar opens (Tags, Ownership).
  // They hang above the bar instead of covering the table as a modal: the rows
  // The change will touch stay visible and the bar underneath stays in place.
  BulkPanel = function BulkPanel(properties: BulkPanelProperties): JSX.Element {
    const titleId = createDomId("bulk-panel"),
      [layout, setLayout] = createSignal<BulkPanelLayout>(
        panelLayout(undefined, defaultPanelWidth),
      ),
      panelState: { element?: LockedHTMLDivElement } = {},
      primaryContent = createMemo(() => {
        const content = resolvePrimaryContent(
          properties.primaryLabel,
          properties.saving ?? false,
        );
        return content;
      }),
      handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (event.key === "Escape") {
          if (properties.saving ?? false) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          properties.onClose();
          return;
        }
        if (event.key === "Tab") {
          trapPanelTab(event, panelState.element);
        }
      };

    createEffect(
      () => {
        const layoutOptions = {
          anchor: properties.anchor,
          width: properties.width ?? defaultPanelWidth,
        };
        return layoutOptions;
      },
      (options) => {
        const update = function update(): void {
          setLayout(panelLayout(options.anchor, options.width));
        };
        update();
        window.addEventListener("resize", update);
        window.addEventListener("scroll", update, { capture: true });
        return (): void => {
          window.removeEventListener("resize", update);
          window.removeEventListener("scroll", update, true);
        };
      },
    );

    createEffect(
      () => properties.error ?? "",
      (error) => {
        if (error) {
          panelState.element?.focus();
        }
      },
    );

    onSettled(() => {
      if ((properties.error ?? "").length > 0) {
        panelState.element?.focus();
        return;
      }
      properties.focus?.();
    });

    return (
      <Portal mount={document.body}>
        <div
          aria-labelledby={titleId}
          aria-modal="false"
          class="bulk-panel"
          id={properties.id}
          onKeyDown={handleKeyDown}
          ref={(element: LockedHTMLDivElement | null): void => {
            panelState.element = element ?? undefined;
          }}
          role="dialog"
          style={layoutStyle(layout())}
          tabindex={-1}
        >
          <div class="bulk-panel-header">
            <div>
              <h2 class="bulk-panel-title" id={titleId}>
                {properties.title}
              </h2>
              <p class="bulk-panel-scope">{properties.scope ?? ""}</p>
            </div>
            <button
              aria-label="Close"
              class="bulk-panel-close"
              disabled={properties.saving ?? false}
              onClick={(): void => {
                properties.onClose();
              }}
              type="button"
            >
              <CloseIcon size={14} strokeLinejoin="round" />
            </button>
          </div>
          <div class="bulk-panel-body">{properties.children}</div>
          <span aria-live="polite" class="bulk-panel-announcer">
            {properties.announcer ?? ""}
          </span>
          <Show when={properties.error}>
            <p class="error-text bulk-panel-error" role="alert">
              {properties.error}
            </p>
          </Show>
          <div class="bulk-panel-footer">
            {properties.secondary}
            <span class="bulk-panel-spacer" />
            <button
              class="button"
              disabled={properties.saving ?? false}
              onClick={(): void => {
                properties.onClose();
              }}
              type="button"
            >
              Cancel
            </button>
            <button
              class="button button-primary"
              disabled={
                (properties.primaryDisabled ?? false) ||
                (properties.saving ?? false)
              }
              onClick={(): void => {
                properties.onPrimary();
              }}
              type="button"
            >
              {primaryContent()}
            </button>
          </div>
        </div>
      </Portal>
    );
  };

export default BulkPanel;
