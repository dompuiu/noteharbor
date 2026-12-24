import type TableViewTypes from "../types/table-view";

type RowHandlers = TableViewTypes.RowHandlers;

type RowHandlerProxyCore = Pick<
  RowHandlers,
  | "onActionsRef"
  | "onApplyTagFilter"
  | "onCopyNote"
  | "onDeleteNote"
  | "onEditNote"
  | "onInsertNoteAfter"
  | "onMoveNote"
  | "onOpenNote"
  | "onReorderNote"
  | "onRowBlur"
>;

type RowHandlerProxyExtras = Pick<
  RowHandlers,
  | "onRowClick"
  | "onRowElement"
  | "onRowFocus"
  | "onRowKeyDown"
  | "onRowMouseDown"
  | "onRowMouseUp"
  | "onThumbElement"
  | "onThumbEnter"
  | "onThumbLeave"
  | "onToggleSelection"
>;

const createRowHandlerProxyCore = function createRowHandlerProxyCore(
    getHandlers: () => RowHandlers | undefined,
  ): RowHandlerProxyCore {
    return {
      onActionsRef: (noteId, instance) =>
        getHandlers()?.onActionsRef(noteId, instance),
      onApplyTagFilter: (tagName, options) =>
        getHandlers()?.onApplyTagFilter(tagName, options),
      onCopyNote: (note) => getHandlers()?.onCopyNote(note),
      onDeleteNote: (noteId) => getHandlers()?.onDeleteNote(noteId),
      onEditNote: (noteId) => getHandlers()?.onEditNote(noteId),
      onInsertNoteAfter: (noteId) => getHandlers()?.onInsertNoteAfter(noteId),
      onMoveNote: (noteId) => getHandlers()?.onMoveNote(noteId),
      onOpenNote: (noteId) => getHandlers()?.onOpenNote(noteId),
      onReorderNote: (noteId, direction) =>
        getHandlers()?.onReorderNote(noteId, direction),
      onRowBlur: (note, event) => getHandlers()?.onRowBlur(note, event),
    };
  },
  createRowHandlerProxyExtras = function createRowHandlerProxyExtras(
    getHandlers: () => RowHandlers | undefined,
  ): RowHandlerProxyExtras {
    return {
      onRowClick: (note, event) => getHandlers()?.onRowClick(note, event),
      onRowElement: (noteId, element) =>
        getHandlers()?.onRowElement(noteId, element),
      onRowFocus: (note) => getHandlers()?.onRowFocus(note),
      onRowKeyDown: (note, event) => getHandlers()?.onRowKeyDown(note, event),
      onRowMouseDown: () => getHandlers()?.onRowMouseDown(),
      onRowMouseUp: () => getHandlers()?.onRowMouseUp(),
      onThumbElement: (noteId, element) =>
        getHandlers()?.onThumbElement(noteId, element),
      onThumbEnter: (noteId) => getHandlers()?.onThumbEnter(noteId),
      onThumbLeave: (noteId) => getHandlers()?.onThumbLeave(noteId),
      onToggleSelection: (noteId) => getHandlers()?.onToggleSelection(noteId),
    };
  },
  createRowHandlerProxy = function createRowHandlerProxy(
    getHandlers: () => RowHandlers | undefined,
  ): RowHandlers {
    return {
      ...createRowHandlerProxyCore(getHandlers),
      ...createRowHandlerProxyExtras(getHandlers),
    };
  },
  rowHandlersProxyModule = {
    createRowHandlerProxy,
  };

export default rowHandlersProxyModule;
