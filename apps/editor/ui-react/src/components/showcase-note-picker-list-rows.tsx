"use no memo";

import type { CSSProperties, ComponentProps, JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseNotePickerListTypes from "./showcase-note-picker-list-types";
import ShowcaseNotePickerRow from "./showcase-note-picker-row";
import domTypeGuards from "../lib/dom-guards";

type VirtualRow = ShowcaseNotePickerListTypes["VirtualRow"];
type PickerList = ShowcaseNotePickerListTypes["PickerList"];
type ShowcaseNotePickerListProperties =
  ShowcaseNotePickerListTypes["ShowcaseNotePickerListProperties"];
type PickerRowsOptions = ShowcaseNotePickerListTypes["PickerRowsOptions"];
type VirtualPickerRowProperties =
  ShowcaseNotePickerListTypes["VirtualPickerRowProperties"];
type PlainPickerRowProperties =
  ShowcaseNotePickerListTypes["PlainPickerRowProperties"];
type NotePickerRowProperties =
  ShowcaseNotePickerListTypes["NotePickerRowProperties"];

const PREVIEW_OVERLAY_Z_INDEX = 10,
  previewZIndexFor = function previewZIndexFor(
    isPreviewOpen: boolean,
  ): number | undefined {
    if (isPreviewOpen) {
      return PREVIEW_OVERLAY_Z_INDEX;
    }
    return undefined;
  },
  previewRowStyleFor = function previewRowStyleFor(
    isPreviewOpen: boolean,
  ): CSSProperties | undefined {
    if (isPreviewOpen) {
      return { position: "relative", zIndex: 10 };
    }
    return undefined;
  },
  previewOffsetFor = function previewOffsetFor(
    list: PickerList,
    noteId: number,
  ): number {
    const preview = list.thumbPreview;
    if (preview?.noteId === noteId) {
      return preview.offsetY;
    }
    return 0;
  },
  virtualRowReference = function virtualRowReference(
    list: PickerList,
    noteId: number,
  ): (element: LockedHTMLDivElement | null) => void {
    return (element): void => {
      if (element) {
        list.rowVirtualizer.measureElement(
          domTypeGuards.requireElement(element),
        );
      }
      list.registerRowElement(noteId, element);
    };
  },
  VirtualPickerRow = function VirtualPickerRow(
    properties: VirtualPickerRowProperties,
  ): JSX.Element {
    const { list, note, row, virtualRow } = properties,
      isPreviewOpen = list.thumbPreview?.noteId === note.id;
    return (
      <div
        className="showcase-picker-virtual-row"
        data-index={virtualRow.index}
        ref={virtualRowReference(list, note.id)}
        style={{
          transform: `translateY(${virtualRow.start}px)`,
          zIndex: previewZIndexFor(isPreviewOpen),
        }}
      >
        {row(note)}
      </div>
    );
  },
  virtualRowProperties = function virtualRowProperties(
    options: PickerRowsOptions,
    note: DomainTypes.Note,
    virtualRow: VirtualRow,
  ): VirtualPickerRowProperties {
    return {
      list: options.list,
      note,
      row: options.row,
      virtualRow,
    };
  },
  createVirtualRowRenderer = function createVirtualRowRenderer(
    options: PickerRowsOptions,
  ): (virtualRow: VirtualRow) => JSX.Element | undefined {
    return function renderVirtualRow(
      virtualRow: VirtualRow,
    ): JSX.Element | undefined {
      const note = options.visible.at(virtualRow.index);
      if (!note) {
        return undefined;
      }
      return (
        <VirtualPickerRow
          key={note.id}
          {...virtualRowProperties(options, note, virtualRow)}
        />
      );
    };
  },
  virtualPickerRows = function virtualPickerRows(
    options: PickerRowsOptions,
  ): ReactNode {
    const { list } = options;
    return (
      <div
        className="showcase-picker-virtual"
        style={{ height: `${list.totalSize}px` }}
      >
        {list.virtualRows.map(createVirtualRowRenderer(options))}
      </div>
    );
  },
  plainRowReference = function plainRowReference(
    list: PickerList,
    noteId: number,
  ): (element: LockedHTMLDivElement | null) => void {
    return (element): void => {
      list.registerRowElement(noteId, element);
    };
  },
  PlainPickerRow = function PlainPickerRow({
    list,
    note,
    row,
  }: PlainPickerRowProperties): JSX.Element {
    const isPreviewOpen = list.thumbPreview?.noteId === note.id;
    return (
      <div
        ref={plainRowReference(list, note.id)}
        style={previewRowStyleFor(isPreviewOpen)}
      >
        {row(note)}
      </div>
    );
  },
  plainPickerRows = function plainPickerRows(
    options: PickerRowsOptions,
  ): ReactNode {
    const { list, row, visible } = options;
    return visible.map((note) => {
      const returnValue = (
        <PlainPickerRow key={note.id} list={list} note={note} row={row} />
      );
      return returnValue;
    });
  },
  pickerRowsContent = function pickerRowsContent(options: {
    readonly list: PickerList;
    readonly loadError: string;
    readonly loading: boolean;
    readonly row: (note: DomainTypes.Note) => LockedReactNode;
    readonly visible: readonly DomainTypes.Note[];
  }): ReactNode {
    const { list, loadError, loading, row, visible } = options;
    if (loading || loadError || visible.length === 0) {
      return undefined;
    }
    if (list.useVirtualList) {
      return virtualPickerRows({ list, row, visible });
    }
    return plainPickerRows({ list, row, visible });
  },
  createIdCallback = function createIdCallback(
    callback: (noteId: number) => void,
    noteId: number,
  ): () => void {
    return (): void => {
      callback(noteId);
    };
  },
  createThumbRegistrar = function createThumbRegistrar(
    list: PickerList,
    noteId: number,
  ): (element: LockedHTMLElement | null) => void {
    return (element): void => {
      list.registerThumbElement(noteId, element);
    };
  },
  noteRowProperties = function noteRowProperties(
    properties: ShowcaseNotePickerListProperties,
    note: DomainTypes.Note,
  ): ComponentProps<typeof ShowcaseNotePickerRow> {
    const isPreviewOpen = properties.list.thumbPreview?.noteId === note.id;
    return {
      added: properties.addedIds.has(note.id),
      catalogFinder: properties.catalogFinder,
      note,
      onBlur: createIdCallback(properties.onHidePreview, note.id),
      onFocus: createIdCallback(properties.onSetActiveRow, note.id),
      onHidePreview: createIdCallback(properties.onHidePreview, note.id),
      onShowPreview: createIdCallback(properties.onShowPreview, note.id),
      onToggle: createIdCallback(properties.onToggle, note.id),
      previewOffsetY: previewOffsetFor(properties.list, note.id),
      previewVisible: isPreviewOpen,
      registerThumb: createThumbRegistrar(properties.list, note.id),
      selected: properties.selectedIds.has(note.id),
    };
  },
  NotePickerRow = function NotePickerRow({
    note,
    properties,
  }: NotePickerRowProperties): JSX.Element {
    return <ShowcaseNotePickerRow {...noteRowProperties(properties, note)} />;
  },
  createNoteRow = function createNoteRow(
    properties: ShowcaseNotePickerListProperties,
  ): (note: DomainTypes.Note) => LockedReactNode {
    return function renderNoteRow(note: DomainTypes.Note): JSX.Element {
      const returnValue = (
        <NotePickerRow key={note.id} note={note} properties={properties} />
      );
      return returnValue;
    };
  },
  rowsPickerContentFor = function rowsPickerContentFor(
    properties: ShowcaseNotePickerListProperties,
    row: (note: DomainTypes.Note) => LockedReactNode,
  ): ReactNode {
    return pickerRowsContent({
      list: properties.list,
      loadError: properties.loadError,
      loading: properties.loading,
      row,
      visible: properties.visible,
    });
  },
  showcaseNotePickerListRowsModule = {
    createNoteRow,
    rowsPickerContentFor,
  };

export default showcaseNotePickerListRowsModule;
