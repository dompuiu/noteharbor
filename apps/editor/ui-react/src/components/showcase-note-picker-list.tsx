"use no memo";

import type { JSX, ReactNode } from "react";
import type ShowcaseNotePickerListTypes from "./showcase-note-picker-list-types";
import showcaseNotePickerListRowsModule from "./showcase-note-picker-list-rows";

type ShowcaseNotePickerListProperties =
  ShowcaseNotePickerListTypes["ShowcaseNotePickerListProperties"];
type PickerEmptyOptions = ShowcaseNotePickerListTypes["PickerEmptyOptions"];
type PickerListProperties = ShowcaseNotePickerListTypes["PickerListProperties"];

// The scrolling listbox under the picker header. It paints the virtual window
// When the browser has measured the scroll element, and the plain list in
// `jsdom` or on the first paint.
const { createNoteRow, rowsPickerContentFor } =
    showcaseNotePickerListRowsModule,
  pickerEmptyContent = function pickerEmptyContent(
    options: PickerEmptyOptions,
  ): ReactNode {
    const { availableCount, loadError, loading, notesCount, visibleCount } =
      options;
    if (loading || loadError || visibleCount > 0) {
      return undefined;
    }
    if (availableCount === 0 && notesCount > 0) {
      return (
        <p className="muted showcase-picker-empty">
          Every note is already on this entry.
        </p>
      );
    }
    return <p className="muted showcase-picker-empty">No notes match.</p>;
  },
  emptyPickerContentFor = function emptyPickerContentFor(
    properties: ShowcaseNotePickerListProperties,
  ): ReactNode {
    return pickerEmptyContent({
      availableCount: properties.availableCount,
      loadError: properties.loadError,
      loading: properties.loading,
      notesCount: properties.notesCount,
      visibleCount: properties.visible.length,
    });
  },
  createDivReferenceSetter = function createDivReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  createListBlurHandler = function createListBlurHandler(
    onSetActiveRow: (noteId?: number) => void,
  ): (event: LockedReactFocusEvent<LockedHTMLDivElement>) => void {
    return (event): void => {
      if (
        !(event.relatedTarget instanceof Node) ||
        !event.currentTarget.contains(event.relatedTarget)
      ) {
        onSetActiveRow();
      }
    };
  },
  PickerListStatus = function PickerListStatus({
    properties,
  }: PickerListProperties): JSX.Element {
    return (
      <>
        {properties.loading && (
          <p className="muted showcase-picker-empty">Loading notes…</p>
        )}
        {Boolean(!properties.loading && properties.loadError) && (
          <p className="showcase-error" role="alert">
            {properties.loadError}
          </p>
        )}
      </>
    );
  },
  ShowcaseNotePickerList = function ShowcaseNotePickerList(
    properties: ShowcaseNotePickerListProperties,
  ): JSX.Element {
    const row = createNoteRow(properties);
    return (
      <div
        className="showcase-picker-list"
        onBlur={createListBlurHandler(properties.onSetActiveRow)}
        onKeyDown={properties.list.handleListKeyDown}
        ref={createDivReferenceSetter(properties.listRef)}
      >
        <PickerListStatus properties={properties} />
        {emptyPickerContentFor(properties)}
        {rowsPickerContentFor(properties, row)}
      </div>
    );
  };

export default ShowcaseNotePickerList;
