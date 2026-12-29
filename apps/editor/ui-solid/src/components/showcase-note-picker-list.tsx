/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Picker list owns the scrolling listbox, its status lines, empty state and row content. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type ShowcaseNotePickerListTypes from "./showcase-note-picker-list-types";
import showcaseNotePickerListRowsModule from "./showcase-note-picker-list-rows";

type ShowcaseNotePickerListProperties =
  ShowcaseNotePickerListTypes["ShowcaseNotePickerListProperties"];
type PickerListProperties = ShowcaseNotePickerListTypes["PickerListProperties"];

// The scrolling listbox under the picker header. It paints the virtual window
// When the browser has measured the scroll element, and the plain list in
// `jsdom` or on the first paint.
const {
    createNoteRow: createNoteRowSolid,
    rowsPickerContentFor: rowsPickerContentForSolid,
  } = showcaseNotePickerListRowsModule,
  emptyPickerContentForSolid = function emptyPickerContentForSolid(
    properties: ShowcaseNotePickerListProperties,
  ): JSX.Element {
    return (
      <Show
        when={
          !properties.loading &&
          properties.loadError === "" &&
          properties.visible.length === 0
        }
      >
        <Show
          when={properties.availableCount === 0 && properties.notesCount > 0}
          fallback={<p class="muted showcase-picker-empty">No notes match.</p>}
        >
          <p class="muted showcase-picker-empty">
            Every note is already on this entry.
          </p>
        </Show>
      </Show>
    );
  },
  PickerListStatus = function PickerListStatus(
    properties: PickerListProperties,
  ): JSX.Element {
    return (
      <>
        <Show when={properties.properties.loading}>
          <p class="muted showcase-picker-empty">Loading notes…</p>
        </Show>
        <Show
          when={
            !properties.properties.loading &&
            Boolean(properties.properties.loadError)
          }
        >
          <p class="showcase-error" role="alert">
            {properties.properties.loadError}
          </p>
        </Show>
      </>
    );
  },
  ShowcaseNotePickerList = function ShowcaseNotePickerList(
    properties: ShowcaseNotePickerListProperties,
  ): JSX.Element {
    const row = createNoteRowSolid(properties);
    return (
      <div
        class="showcase-picker-list"
        onFocusOut={(
          event: LockedDOMFocusEvent<LockedHTMLDivElement>,
        ): void => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            properties.onSetActiveRow();
          }
        }}
        onKeyDown={(
          event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
        ): void => {
          properties.list.handleListKeyDown(event);
        }}
        ref={(element: LockedHTMLDivElement | null): void => {
          properties.listRef.current = element;
        }}
      >
        <PickerListStatus properties={properties} />
        {emptyPickerContentForSolid(properties)}
        {rowsPickerContentForSolid(properties, row)}
      </div>
    );
  };

export default ShowcaseNotePickerList;
