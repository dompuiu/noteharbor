/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- Picker list rows render the virtual window and the plain fallback list while registering row and thumbnail elements. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import type ShowcaseNotePickerListTypes from "./showcase-note-picker-list-types";
import ShowcaseNotePickerRow from "./showcase-note-picker-row";
import domTypeGuards from "../lib/dom-guards";

type VirtualRow = ShowcaseNotePickerListTypes["VirtualRow"];
type PickerList = ShowcaseNotePickerListTypes["PickerList"];
type ShowcaseNotePickerListProperties =
  ShowcaseNotePickerListTypes["ShowcaseNotePickerListProperties"];
type VirtualPickerRowProperties =
  ShowcaseNotePickerListTypes["VirtualPickerRowProperties"];
type PlainPickerRowProperties =
  ShowcaseNotePickerListTypes["PlainPickerRowProperties"];
type NotePickerRowProperties =
  ShowcaseNotePickerListTypes["NotePickerRowProperties"];

interface PickerRowsProperties {
  readonly list: PickerList;
  readonly loadError: string;
  readonly loading: boolean;
  readonly row: (note: DomainTypes.Note) => ReadonlyContent;
  readonly visible: readonly DomainTypes.Note[];
}

interface VirtualPickerRowSlotProperties {
  readonly list: PickerList;
  readonly row: (note: DomainTypes.Note) => ReadonlyContent;
  readonly virtualRow: VirtualRow;
  readonly visible: readonly DomainTypes.Note[];
}

const PREVIEW_OVERLAY_Z_INDEX = 10,
  previewZIndexForSolid = function previewZIndexForSolid(
    isPreviewOpen: boolean,
  ): string | undefined {
    if (isPreviewOpen) {
      return String(PREVIEW_OVERLAY_Z_INDEX);
    }
    return undefined;
  },
  previewRowStyleForSolid = function previewRowStyleForSolid(
    isPreviewOpen: boolean,
  ): JSX.CSSProperties | undefined {
    if (isPreviewOpen) {
      return {
        position: "relative",
        "z-index": String(PREVIEW_OVERLAY_Z_INDEX),
      };
    }
    return undefined;
  },
  previewOffsetForSolid = function previewOffsetForSolid(
    list: PickerList,
    noteId: number,
  ): number {
    const preview = list.thumbPreview;
    if (preview?.noteId === noteId) {
      return preview.offsetY;
    }
    return 0;
  },
  VirtualPickerRow = function VirtualPickerRow(
    properties: VirtualPickerRowProperties,
  ): JSX.Element {
    const isPreviewOpen = (): boolean =>
      properties.list.thumbPreview?.noteId === properties.note.id;
    return (
      <div
        class="showcase-picker-virtual-row"
        data-index={properties.virtualRow.index}
        ref={(element: LockedHTMLDivElement | null): void => {
          if (element) {
            properties.list.rowVirtualizer.measureElement(
              domTypeGuards.requireElement(element),
            );
          }
          properties.list.registerRowElement(properties.note.id, element);
        }}
        style={{
          transform: `translateY(${properties.virtualRow.start}px)`,
          "z-index": previewZIndexForSolid(isPreviewOpen()),
        }}
      >
        {properties.row(properties.note)}
      </div>
    );
  },
  PlainPickerRow = function PlainPickerRow(
    properties: PlainPickerRowProperties,
  ): JSX.Element {
    const isPreviewOpen = (): boolean =>
      properties.list.thumbPreview?.noteId === properties.note.id;
    return (
      <div
        ref={(element: LockedHTMLDivElement | null): void => {
          properties.list.registerRowElement(properties.note.id, element);
        }}
        style={previewRowStyleForSolid(isPreviewOpen())}
      >
        {properties.row(properties.note)}
      </div>
    );
  },
  VirtualPickerRowSlot = function VirtualPickerRowSlot(
    properties: VirtualPickerRowSlotProperties,
  ): JSX.Element {
    return (
      <Show when={properties.visible.at(properties.virtualRow.index)}>
        {(note) => (
          <VirtualPickerRow
            list={properties.list}
            note={note()}
            row={properties.row}
            virtualRow={properties.virtualRow}
          />
        )}
      </Show>
    );
  },
  VirtualPickerRows = function VirtualPickerRows(
    properties: PickerRowsProperties,
  ): JSX.Element {
    return (
      <div
        class="showcase-picker-virtual"
        style={{ height: `${properties.list.totalSize}px` }}
      >
        <For each={properties.list.virtualRows}>
          {(virtualRow) => (
            <VirtualPickerRowSlot
              list={properties.list}
              row={properties.row}
              virtualRow={virtualRow}
              visible={properties.visible}
            />
          )}
        </For>
      </div>
    );
  },
  PlainPickerRows = function PlainPickerRows(
    properties: PickerRowsProperties,
  ): JSX.Element {
    return (
      <For each={properties.visible}>
        {(note) => (
          <PlainPickerRow
            list={properties.list}
            note={note}
            row={properties.row}
          />
        )}
      </For>
    );
  },
  PickerRows = function PickerRows(
    properties: PickerRowsProperties,
  ): JSX.Element {
    return (
      <Show
        when={
          !properties.loading &&
          properties.loadError === "" &&
          properties.visible.length > 0
        }
      >
        <Show
          when={properties.list.useVirtualList}
          fallback={<PlainPickerRows {...properties} />}
        >
          <VirtualPickerRows {...properties} />
        </Show>
      </Show>
    );
  },
  NotePickerRow = function NotePickerRow(
    properties: NotePickerRowProperties,
  ): JSX.Element {
    const source = (): ShowcaseNotePickerListProperties =>
      properties.properties;
    return (
      <ShowcaseNotePickerRow
        added={source().addedIds.has(properties.note.id)}
        catalogFinder={source().catalogFinder}
        note={properties.note}
        onBlur={(): void => {
          source().onHidePreview(properties.note.id);
        }}
        onFocus={(): void => {
          source().onSetActiveRow(properties.note.id);
        }}
        onHidePreview={(): void => {
          source().onHidePreview(properties.note.id);
        }}
        onShowPreview={(): void => {
          source().onShowPreview(properties.note.id);
        }}
        onToggle={(): void => {
          source().onToggle(properties.note.id);
        }}
        previewOffsetY={previewOffsetForSolid(
          source().list,
          properties.note.id,
        )}
        previewVisible={
          source().list.thumbPreview?.noteId === properties.note.id
        }
        registerThumb={(element: LockedHTMLElement | null): void => {
          source().list.registerThumbElement(properties.note.id, element);
        }}
        selected={source().selectedIds.has(properties.note.id)}
      />
    );
  },
  createNoteRowSolid = function createNoteRowSolid(
    properties: ShowcaseNotePickerListProperties,
  ): (note: DomainTypes.Note) => ReadonlyContent {
    return function renderNoteRow(note: DomainTypes.Note): JSX.Element {
      return <NotePickerRow note={note} properties={properties} />;
    };
  },
  rowsPickerContentForSolid = function rowsPickerContentForSolid(
    properties: ShowcaseNotePickerListProperties,
    row: (note: DomainTypes.Note) => ReadonlyContent,
  ): JSX.Element {
    return (
      <PickerRows
        list={properties.list}
        loadError={properties.loadError}
        loading={properties.loading}
        row={row}
        visible={properties.visible}
      />
    );
  },
  showcaseNotePickerListRowsModuleSolid = {
    createNoteRow: createNoteRowSolid,
    rowsPickerContentFor: rowsPickerContentForSolid,
  };

export default showcaseNotePickerListRowsModuleSolid;
