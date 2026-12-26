"use no memo";

import type { JSX } from "react";
import ShowcaseNotePickerBody from "./showcase-note-picker-body";
import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import ShowcasePickerFrame from "./showcase-note-picker-frame";
import showcaseNotePickerPropertiesModule from "./showcase-note-picker-properties";
import useShowcaseNotePickerModel from "./showcase-note-picker-hooks";

type ShowcaseNotePickerProperties =
  ShowcaseNotePickerTypes["ShowcaseNotePickerProperties"];

// One picker surface for every "pick a library note" task: the Add dialog's
// Notes tab, the standalone finder a catalog entry opens, and the Replace
// Finder a card's menu opens. The Table filter bar sits over a virtualized
// Thumbnail list; committed chips, Add/Replace, ranges and negation behave as
// They do in the Table, and a sort control orders the list by any picker field.
//
// Every row is one aligned grid: the checkbox, the thumbnail, the note's
// Caption, its catalog number, its grading, its collection and its Owned/Seen
// (or Added) state. The columns keep their x positions from row to row, so the
// List reads as a compact table even though it is not one.
//
// The list carries the Table's keyboard niceties at its own size: Down/j and
// Up/k walk the rows, Home/End jump to the ends, PageDown/PageUp page, Space
// (or Enter) toggles the focused note, and Up from the first row hands focus
// Back to the filter. Down from the filter lands on the first selectable row.
// A row outside the virtual window scrolls in before it takes focus.
//
// Hovering a thumbnail shows the full-size image in a preview bubble. Keyboard
// Navigation keeps the list quiet: the row cursor paints, but no preview opens
// Under the pointer-less user. The selection accumulates across filter
// Changes, so a user can pull notes from several collections into one batch.
// "Add selected (N)" adds and keeps the popup open; "Add & close" adds and
// Closes it.
//
// Data loading: there is no global notes endpoint, so `getAllNotes` is the one
// Seam that fans out to the per-collection `GET /api/collections/:id/notes`
// For every collection the collections provider already loaded, and tags each
// Note with its collection name so the cross-collection list stays legible.
//
// Embedded is the Add dialog's Notes tab: the finder sits inline below the
// Dialog's tabs instead of owning a second modal shell. It hides notes already
// Attached (`excludeNoteIds`), chips each row Owned/Seen, and leads with owned
// Matches in the default order so a library record is one click away.
// Selection, filtering, and virtualization are the same as the standalone
// Picker.
//
// Edit mode passes `mode`/`onModeChange`/`notice` to add the Notes ↔ Catalog
// Entries switch and the inline skipped-notes line; `onAdd` then receives the
// Active mode as its third argument. The Add dialog's Notes tab leaves all
// Three out.
const {
    pickerBodyDataProperties,
    pickerBodyHandlerProperties,
    pickerBodyUiProperties,
    pickerFrameProperties,
  } = showcaseNotePickerPropertiesModule,
  ShowcaseNotePicker = function ShowcaseNotePicker(
    properties: ShowcaseNotePickerProperties,
  ): JSX.Element {
    const model = useShowcaseNotePickerModel(properties);
    return (
      <ShowcasePickerFrame {...pickerFrameProperties(properties, model)}>
        <ShowcaseNotePickerBody
          {...pickerBodyDataProperties(model)}
          {...pickerBodyHandlerProperties(properties, model)}
          {...pickerBodyUiProperties(properties, model)}
        />
      </ShowcasePickerFrame>
    );
  };

export default ShowcaseNotePicker;
