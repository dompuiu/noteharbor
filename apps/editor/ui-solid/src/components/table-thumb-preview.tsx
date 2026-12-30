/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn/no-null, unicorn-js/consistent-arrow-return-style -- Floating thumb preview portals one table-level bubble beside the hovered row. */
import { type JSX, Portal } from "@solidjs/web";
import { Show, onCleanup } from "solid-js";
import type { ThumbPreviewState } from "../lib/use-thumb-preview";

interface TableThumbPreviewProperties {
  readonly onError: () => void;
  readonly rowModelsByNoteId: {
    readonly get: (
      noteId: number,
    ) => { readonly frontThumb: string | undefined } | undefined;
  };
  readonly thumbPreviewRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly thumbPreviewState: () => ThumbPreviewState | undefined;
}

interface FloatingThumbBubbleProperties {
  readonly onError: () => void;
  readonly previewRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly source: string | undefined;
}

const FLOATING_THUMB_CLASS =
    "table-thumb-preview table-thumb-preview--floating is-visible",
  FloatingThumbBubble = function FloatingThumbBubble(
    properties: Readonly<FloatingThumbBubbleProperties>,
  ): JSX.Element {
    onCleanup((): void => {
      Reflect.set(properties.previewRef, "current", null);
    });
    return (
      <Portal mount={document.body}>
        <span
          class={FLOATING_THUMB_CLASS}
          ref={(element: LockedHTMLElement): void => {
            Reflect.set(properties.previewRef, "current", element);
            Reflect.set(element.style, "left", "0px");
            Reflect.set(element.style, "top", "0px");
            Reflect.set(
              element.style,
              "transform",
              "translate(-9999px, -9999px)",
            );
          }}
        >
          <img
            alt=""
            decoding="async"
            onError={(): void => {
              properties.onError();
            }}
            src={properties.source}
          />
        </span>
      </Portal>
    );
  },
  TableThumbPreview = function TableThumbPreview(
    properties: Readonly<TableThumbPreviewProperties>,
  ): JSX.Element {
    const frontThumbFor = function frontThumbFor(
      noteId: number,
    ): string | undefined {
      return properties.rowModelsByNoteId.get(noteId)?.frontThumb;
    };
    return (
      <Show when={properties.thumbPreviewState()}>
        {(state) => (
          <FloatingThumbBubble
            onError={properties.onError}
            previewRef={properties.thumbPreviewRef}
            source={frontThumbFor(state().noteId)}
          />
        )}
      </Show>
    );
  };

export default TableThumbPreview;
