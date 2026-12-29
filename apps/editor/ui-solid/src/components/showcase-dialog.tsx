/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Showcase dialog shell keeps the backdrop, focus trap, initial focus, and heading together. */
import { Show, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import reactiveModule from "../lib/reactive";
import useFocusTrap from "../lib/use-focus-trap";
import useWindowShortcuts from "../lib/use-window-shortcuts";
import ModalBackdrop from "./modal-backdrop";

interface ShowcaseDialogProperties {
  readonly children: ReadonlyContent;
  readonly panelClass?: string;
  readonly onClose?: () => void;
  readonly subtitle?: string;
  readonly title: string;
}

interface ShowcaseDialogHeadingProperties {
  readonly subtitle: string | undefined;
  readonly title: string;
  readonly titleId: string;
}

// A small modal shell for the showcase's one-off forms (rename, catalog shell
// Details). The Add dialog has its own richer shell; this one is the plain
// Headed dialog both share the backdrop and Escape behaviour with.
const resolveDialogPanelClassSolid = function resolveDialogPanelClassSolid(
    panelClass: string,
  ): string {
    if (panelClass.length > 0) {
      return `showcase-manager showcase-dialog ${panelClass}`;
    }
    return "showcase-manager showcase-dialog";
  },
  ShowcaseDialogHeadingSolid = function ShowcaseDialogHeadingSolid(
    properties: ShowcaseDialogHeadingProperties,
  ): JSX.Element {
    return (
      <div class="showcase-manager-head">
        <h2 class="showcase-manager-title" id={properties.titleId}>
          {properties.title}
        </h2>
        <Show when={Boolean(properties.subtitle)}>
          <p class="showcase-manager-subtitle">{properties.subtitle}</p>
        </Show>
      </div>
    );
  },
  ShowcaseDialog = function ShowcaseDialog(
    properties: ShowcaseDialogProperties,
  ): JSX.Element {
    const { createDomId } = reactiveModule,
      titleIdSolid = createDomId("showcase-dialog-title"),
      panelBox: { value?: LockedHTMLElement } = {},
      focusTrap = useFocusTrap(panelBox, {
        onDismiss: (): void => {
          properties.onClose?.();
        },
      });
    useWindowShortcuts(() => [focusTrap]);
    onSettled((): void => {
      const panel = panelBox.value;
      if (panel && !panel.contains(document.activeElement)) {
        panel.focus();
      }
    });
    return (
      <ModalBackdrop
        ariaLabelledBy={titleIdSolid}
        backdropClassName="showcase-manager-backdrop"
        onClose={properties.onClose}
        panelClassName={resolveDialogPanelClassSolid(
          properties.panelClass ?? "",
        )}
        panelRef={(element: LockedHTMLElement | null): void => {
          panelBox.value = element ?? undefined;
        }}
      >
        <ShowcaseDialogHeadingSolid
          subtitle={properties.subtitle}
          title={properties.title}
          titleId={titleIdSolid}
        />
        {properties.children}
      </ModalBackdrop>
    );
  };

export default ShowcaseDialog;
