import type {
  CSSProperties,
  ReactElement,
  ReactNode,
  ReactPortal,
} from "react";
import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import type DomainTypes from "./domain";

// Readonly views of browser and React object types. They keep only the members
// The UI reads and expose them with readonly properties so parameter contracts
// Can stay deeply readonly without mutable DOM declarations.
declare global {
  type LockNode<Value> = Value extends (
    ...arguments_: readonly never[]
  ) => unknown
    ? Value
    : Value extends abstract new (...arguments_: readonly never[]) => unknown
      ? Value
      : Value extends readonly (infer Item)[]
        ? readonly LockNode<Item>[]
        : Value extends object
          ? { readonly [Key in keyof Value]: LockNode<Value[Key]> }
          : Value;

  type LockedDOMRect = Readonly<DOMRect>;

  type LockedEventTarget = Readonly<
    Pick<
      EventTarget,
      "addEventListener" | "dispatchEvent" | "removeEventListener"
    >
  >;

  type LockedCSSStyleDeclaration = Readonly<
    Pick<
      CSSStyleDeclaration,
      | "fontFamily"
      | "fontSize"
      | "fontStyle"
      | "fontWeight"
      | "getPropertyValue"
      | "height"
      | "left"
      | "maxHeight"
      | "maxWidth"
      | "overflowY"
      | "pointerEvents"
      | "position"
      | "transform"
      | "visibility"
      | "width"
      | "zIndex"
    >
  >;

  type LockedDOMTokenList = Readonly<DOMTokenList>;

  type LockedHTMLCollection<Item> = Readonly<
    Pick<HTMLCollectionOf<Item>, "item" | "length" | "namedItem">
  > & {
    readonly [Symbol.iterator]: () => IterableIterator<Item>;
  };

  type LockedNodeList<Item> = Readonly<
    Pick<NodeListOf<Item>, "forEach" | "item" | "length">
  > & {
    readonly [Symbol.iterator]: () => IterableIterator<Item>;
  };

  type LockedFile = Readonly<File>;

  interface LockedNode {
    readonly childNodes: LockedNodeList<LockedNode>;
    readonly nodeType: number;
    readonly parentElement: LockedHTMLElement | null;
    readonly textContent: string | null;
  }

  interface LockedFileList {
    readonly [index: number]: LockedFile;
    readonly [Symbol.iterator]: () => IterableIterator<LockedFile>;
    readonly item: (index: number) => LockedFile | null;
    readonly length: number;
  }

  type LockedDataTransferItem = Readonly<
    Pick<DataTransferItem, "getAsFile" | "kind" | "type">
  >;

  interface LockedDataTransferItemList {
    readonly [index: number]: LockedDataTransferItem;
    readonly [Symbol.iterator]: () => IterableIterator<LockedDataTransferItem>;
    readonly length: number;
  }

  type LockedDataTransfer = Readonly<
    Pick<DataTransfer, "dropEffect" | "effectAllowed" | "getData" | "setData">
  > & {
    readonly files: LockedFileList;
    readonly items: LockedDataTransferItemList;
    readonly setDragImage: DataTransfer["setDragImage"];
  };

  interface LockedDOMEvent {
    readonly bubbles: boolean;
    readonly cancelable: boolean;
    readonly currentTarget: LockedEventTarget | null;
    readonly defaultPrevented: boolean;
    readonly preventDefault: () => void;
    readonly stopPropagation: () => void;
    readonly target: LockedEventTarget | null;
    readonly timeStamp: number;
    readonly type: string;
  }

  interface LockedDOMKeyboardEvent extends LockedDOMEvent {
    readonly altKey: boolean;
    readonly code: string;
    readonly ctrlKey: boolean;
    readonly getModifierState: (key: string) => boolean;
    readonly key: string;
    readonly metaKey: boolean;
    readonly repeat: boolean;
    readonly shiftKey: boolean;
  }

  interface LockedDOMFocusEvent extends LockedDOMEvent {
    readonly relatedTarget: LockedEventTarget | null;
  }

  interface LockedDOMMouseEvent extends LockedDOMEvent {
    readonly altKey: boolean;
    readonly button: number;
    readonly clientX: number;
    readonly clientY: number;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly relatedTarget: LockedEventTarget | null;
    readonly shiftKey: boolean;
  }

  interface LockedDOMPointerEvent extends LockedDOMMouseEvent {
    readonly pointerId: number;
    readonly pointerType: string;
  }

  interface LockedDOMWheelEvent extends LockedDOMMouseEvent {
    readonly deltaY: number;
  }

  type LockedElement = Readonly<
    Pick<
      Element,
      | "addEventListener"
      | "className"
      | "clientHeight"
      | "cloneNode"
      | "closest"
      | "compareDocumentPosition"
      | "contains"
      | "dispatchEvent"
      | "getAttribute"
      | "getBoundingClientRect"
      | "hasPointerCapture"
      | "id"
      | "isConnected"
      | "matches"
      | "outerHTML"
      | "querySelector"
      | "querySelectorAll"
      | "releasePointerCapture"
      | "remove"
      | "removeAttribute"
      | "removeEventListener"
      | "scrollIntoView"
      | "scrollTo"
      | "setAttribute"
      | "setPointerCapture"
      | "tagName"
      | "textContent"
    >
  > & {
    readonly ["classList"]: LockedDOMTokenList;
    readonly children: LockedHTMLCollection<LockedElement>;
    readonly lastElementChild: LockedElement | null;
    readonly parentElement: LockedHTMLElement | null;
    readonly previousElementSibling: LockedElement | null;
    readonly scrollLeft: number;
    readonly scrollTop: number;
  };

  type LockedHTMLElement = LockedElement &
    Readonly<
      Pick<
        HTMLElement,
        | "addEventListener"
        | "append"
        | "appendChild"
        | "before"
        | "blur"
        | "childElementCount"
        | "className"
        | "clientHeight"
        | "clientWidth"
        | "contains"
        | "dispatchEvent"
        | "focus"
        | "getAttribute"
        | "getBoundingClientRect"
        | "id"
        | "isConnected"
        | "isContentEditable"
        | "matches"
        | "offsetHeight"
        | "offsetWidth"
        | "remove"
        | "removeAttribute"
        | "removeChild"
        | "removeEventListener"
        | "replaceChildren"
        | "scrollBy"
        | "scrollHeight"
        | "scrollIntoView"
        | "scrollTo"
        | "scrollWidth"
        | "setAttribute"
        | "setPointerCapture"
        | "tabIndex"
        | "tagName"
        | "textContent"
      >
    > & {
      readonly childNodes: LockedNodeList<LockedNode>;
      readonly dataset: Readonly<Record<string, string | undefined>>;
      readonly firstChild: LockedNode | null;
      readonly firstElementChild: LockedElement | null;
      readonly nextElementSibling: LockedElement | null;
      readonly offsetParent: LockedElement | null;
      readonly style: LockedCSSStyleDeclaration;
    };

  type LockedHTMLDivElement = LockedHTMLElement & {
    readonly scrollLeft: number;
    readonly scrollTop: number;
  };

  type LockedHTMLInputElement = LockedHTMLElement &
    Readonly<
      Pick<
        HTMLInputElement,
        | "checked"
        | "click"
        | "disabled"
        | "indeterminate"
        | "name"
        | "select"
        | "selectionEnd"
        | "selectionStart"
        | "setSelectionRange"
        | "type"
        | "value"
      >
    > & {
      readonly files: LockedFileList | null;
    };

  type LockedHTMLButtonElement = LockedHTMLElement &
    Readonly<Pick<HTMLButtonElement, "click" | "type">>;

  type LockedHTMLImageElement = LockedHTMLElement &
    Readonly<
      Pick<
        HTMLImageElement,
        | "complete"
        | "decode"
        | "decoding"
        | "fetchPriority"
        | "naturalHeight"
        | "naturalWidth"
        | "src"
      >
    >;

  type LockedHTMLTableRowElement = LockedHTMLElement &
    Readonly<Pick<HTMLTableRowElement, "tabIndex">> & {
      readonly cells: LockedHTMLCollection<LockedHTMLTableCellElement>;
    };

  type LockedHTMLTableCellElement = LockedHTMLElement &
    Readonly<Pick<HTMLTableCellElement, "cellIndex">>;

  type LockedHTMLTableElement = LockedHTMLElement &
    Readonly<Pick<HTMLTableElement, "createTBody">>;

  type LockedHTMLTableSectionElement = LockedHTMLElement;

  type LockedHTMLTableColElement = LockedHTMLElement &
    Readonly<Pick<HTMLTableColElement, "cloneNode">>;

  type LockedHTMLSpanElement = LockedHTMLElement;

  type LockedHTMLLabelElement = LockedHTMLElement;

  type LockedHTMLLIElement = LockedHTMLElement;

  type LockedHTMLHeadingElement = LockedHTMLElement;

  type LockedHTMLAnchorElement = LockedHTMLElement &
    Readonly<Pick<HTMLAnchorElement, "click" | "download" | "href">>;

  type LockedHTMLTextAreaElement = LockedHTMLElement &
    Readonly<
      Pick<
        HTMLTextAreaElement,
        | "name"
        | "select"
        | "selectionEnd"
        | "selectionStart"
        | "setSelectionRange"
        | "value"
      >
    >;

  type LockedHTMLCanvasElement = LockedHTMLElement &
    Readonly<Pick<HTMLCanvasElement, "getContext" | "height" | "width">> & {
      readonly convertToBlob?: (options?: {
        readonly quality?: number;
        readonly type?: string;
      }) => Promise<Blob>;
      readonly toBlob: (
        callback: (blob: Readonly<Blob> | null) => void,
        type?: string,
        quality?: number,
      ) => void;
    };

  type LockedHTMLFormElement = LockedHTMLElement &
    Readonly<Pick<HTMLFormElement, "requestSubmit">>;

  type LockedSVGElement = LockedHTMLElement;

  interface LockedXMLHttpRequestUpload {
    readonly addEventListener: (
      type: string,
      listener: (event: LockedDOMEvent) => void,
    ) => void;
  }

  interface LockedXMLHttpRequest {
    readonly addEventListener: (
      type: string,
      listener: (event: LockedDOMEvent) => void,
    ) => void;
    readonly open: (method: string, url: string) => void;
    readonly responseText: string;
    readonly send: (body?: unknown) => void;
    readonly status: number;
    readonly upload: LockedXMLHttpRequestUpload;
  }

  type LockedDocument = Readonly<
    Pick<
      Document,
      | "addEventListener"
      | "createElement"
      | "execCommand"
      | "querySelector"
      | "querySelectorAll"
      | "removeEventListener"
    >
  > & {
    readonly activeElement: LockedElement | null;
    readonly body: LockedHTMLElement | null;
    readonly documentElement: LockedHTMLElement;
    readonly scrollingElement: LockedElement | null;
  };

  type LockedRequestInit = Readonly<RequestInit>;

  interface LockedResponse {
    readonly blob: () => Promise<Blob>;
    readonly headers: Readonly<Pick<Headers, "get">>;
    readonly json: () => Promise<unknown>;
    readonly ok: boolean;
    readonly status: number;
  }

  type LockedReactModifierKey =
    | "Alt"
    | "AltGraph"
    | "CapsLock"
    | "Control"
    | "Fn"
    | "FnLock"
    | "Hyper"
    | "Meta"
    | "NumLock"
    | "ScrollLock"
    | "Shift"
    | "Super"
    | "Symbol"
    | "SymbolLock";

  interface LockedReactNativeEvent extends LockedDOMEvent {
    readonly altKey?: boolean;
    readonly button?: number;
    readonly clientX?: number;
    readonly clientY?: number;
    readonly code?: string;
    readonly ctrlKey?: boolean;
    readonly key?: string;
    readonly metaKey?: boolean;
    readonly pointerId?: number;
    readonly pointerType?: string;
    readonly relatedTarget?: LockedEventTarget | null;
    readonly repeat?: boolean;
    readonly shiftKey?: boolean;
  }

  interface LockedReactSyntheticEvent<
    Target = LockedElement,
    NativeEvent = LockedReactNativeEvent,
  > {
    readonly bubbles: boolean;
    readonly cancelable: boolean;
    readonly currentTarget: LockedEventTarget & Target;
    readonly defaultPrevented: boolean;
    readonly eventPhase: number;
    readonly isDefaultPrevented: () => boolean;
    readonly isPropagationStopped: () => boolean;
    readonly isTrusted: boolean;
    readonly nativeEvent: NativeEvent;
    readonly persist: () => void;
    readonly preventDefault: () => void;
    readonly stopPropagation: () => void;
    readonly target: LockedEventTarget;
    readonly timeStamp: number;
    readonly type: string;
  }

  type LockedReactUIEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly detail: number;
    };

  type LockedReactKeyboardEvent<Target = LockedElement> =
    LockedReactUIEvent<Target> & {
      readonly altKey: boolean;
      readonly charCode: number;
      readonly code: string;
      readonly ctrlKey: boolean;
      readonly getModifierState: (key: LockedReactModifierKey) => boolean;
      readonly key: string;
      readonly keyCode: number;
      readonly locale: string;
      readonly location: number;
      readonly metaKey: boolean;
      readonly nativeEvent: LockedDOMKeyboardEvent;
      readonly repeat: boolean;
      readonly shiftKey: boolean;
      readonly which: number;
    };

  type LockedReactMouseEvent<Target = LockedElement> =
    LockedReactUIEvent<Target> & {
      readonly altKey: boolean;
      readonly button: number;
      readonly buttons: number;
      readonly clientX: number;
      readonly clientY: number;
      readonly ctrlKey: boolean;
      readonly getModifierState: (key: LockedReactModifierKey) => boolean;
      readonly metaKey: boolean;
      readonly movementX: number;
      readonly movementY: number;
      readonly pageX: number;
      readonly pageY: number;
      readonly relatedTarget: LockedEventTarget | null;
      readonly screenX: number;
      readonly screenY: number;
      readonly shiftKey: boolean;
    };

  type LockedReactDragEvent<Target = LockedElement> =
    LockedReactMouseEvent<Target> & {
      readonly dataTransfer: LockedDataTransfer;
    };

  type LockedReactPointerEvent<Target = LockedElement> =
    LockedReactMouseEvent<Target> & {
      readonly height: number;
      readonly isPrimary: boolean;
      readonly pointerId: number;
      readonly pointerType: "mouse" | "pen" | "touch";
      readonly pressure: number;
      readonly tangentialPressure: number;
      readonly tiltX: number;
      readonly tiltY: number;
      readonly twist: number;
      readonly width: number;
    };

  type LockedReactFocusEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly relatedTarget: LockedElement | null;
      readonly target: LockedEventTarget & Target;
    };

  type LockedReactChangeEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly target: LockedEventTarget & Target;
    };

  type LockedReactFormEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target>;

  type LockedReactClipboardEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly clipboardData: LockedDataTransfer;
    };

  type LockedReactSubmitEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly target: LockedEventTarget & Target;
    };

  type LockedReactPortal = Readonly<Omit<ReactPortal, "children">> & {
    readonly children: LockedReactNode;
  };

  type LockedReactElement = Readonly<ReactElement>;

  type LockedReactNode = LockNode<ReactNode>;

  interface LockedReferenceObject<Value> {
    readonly current: Value;
  }

  type LockedForwardedReference<Value> =
    | ((instance: Value | null) => void)
    | LockedReferenceObject<Value | null>
    | null;

  type LockedReference<Value> =
    | LockedForwardedReference<Value>
    | ((instance: Value | null) => void);
  // The API payloads and the table view's shared shapes live alongside the
  // Locked DOM views so the type-only modules can keep their default namespace
  // Shape without declaring a namespace in an ES module file.
  namespace ApiTypes {
    type ConnectionReason = "server" | "database" | "generic";

    interface ApiError extends Error {
      readonly reason?: ConnectionReason;
    }

    interface HealthConnected {
      readonly connected: true;
    }

    interface HealthDisconnected {
      readonly connected: false;
      readonly reason: ConnectionReason;
    }

    type HealthResult = HealthConnected | HealthDisconnected;

    type UploadPhase = "uploading" | "processing";

    interface UploadProgressEvent {
      readonly loaded: number | undefined;
      readonly total: number | undefined;
      readonly percent: number | undefined;
      readonly phase: UploadPhase;
    }

    type UploadProgressHandler = (event: UploadProgressEvent) => void;

    interface NoteInput {
      readonly denomination: string;
      readonly issue_date: string;
      readonly catalog_number: string;
      readonly grading_company: string;
      readonly grade: string;
      readonly watermark: string;
      readonly serial: string;
      readonly url: string;
      readonly notes: string;
      readonly owned: boolean;
      readonly tags: readonly string[];
      readonly scraped_data?: DomainTypes.JsonValue;
      readonly [key: string]:
        | DomainTypes.JsonValue
        | LockedFile
        | Readonly<Blob>
        | undefined;
    }

    interface PositionInput {
      readonly mode: string;
      readonly referenceId?: number;
    }

    interface NotePayload {
      readonly note: DomainTypes.Note;
    }

    interface NotesPayload {
      readonly notes: readonly DomainTypes.Note[];
    }

    interface SiblingPayload {
      readonly siblings?: readonly DomainTypes.Note[];
    }

    interface CollectionsPayload {
      readonly collections: readonly DomainTypes.Collection[];
    }

    interface CollectionPayload {
      readonly collection: DomainTypes.Collection;
    }

    interface ShowcasesPayload {
      readonly showcases: readonly DomainTypes.Showcase[];
    }

    interface ShowcasePayload {
      readonly showcase: DomainTypes.Showcase;
    }

    interface CategoriesPayload {
      readonly categories: readonly DomainTypes.Category[];
    }

    interface ShowcaseTreePayload {
      readonly showcase_id: number;
      readonly nodes: readonly DomainTypes.ShowcaseNode[];
    }

    interface ShowcaseNodePayload {
      readonly node: DomainTypes.ShowcaseNode;
    }

    interface ShowcaseNodesPayload {
      readonly nodes: readonly DomainTypes.ShowcaseNode[];
    }

    interface TagsPayload {
      readonly tags: readonly DomainTypes.Tag[];
    }

    interface OperationStatus {
      readonly currentOperation: string;
      readonly isBusy: boolean;
      readonly startedAt: string | undefined;
      readonly details: DomainTypes.JsonValue | undefined;
    }

    interface ExportArchiveResult {
      readonly filename: string;
      /** Present when the desktop shell saved the archive to disk. */
      readonly path?: string;
      readonly omittedShowcases: readonly string[];
    }

    interface CreateCatalogEntryInput {
      readonly parentId?: number;
      readonly entry: DomainTypes.CatalogEntry;
    }

    interface ScrapePreviewImage {
      readonly type: string;
      readonly variant: string;
      readonly sourceUrl: string | undefined;
    }

    interface ScrapePreviewResult {
      readonly scraped_data: Readonly<Record<string, unknown>>;
      readonly images: readonly ScrapePreviewImage[];
    }
  }

  namespace TableViewTypes {
    type DropPlacement = "before" | "after";

    interface TableRowVirtualizer {
      readonly getTotalSize: () => number;
      readonly getVirtualItems: () => readonly Readonly<VirtualItem>[];
      readonly options: Readonly<
        Pick<
          ReactVirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
          "count" | "estimateSize" | "getScrollElement"
        >
      >;
      readonly renderVersion: number;
      readonly scrollToIndex: (
        index: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
      readonly scrollToOffset: (
        toOffset: number,
        options?: Readonly<ScrollToOptions>,
      ) => void;
    }

    interface TableCursor {
      readonly activeNoteId: number | undefined;
      readonly bottomSpacerHeight: number;
      readonly cancelPendingFocus: () => void;
      readonly clearRowCursor: () => void;
      readonly ensureRowVisible: (element: LockedHTMLElement) => void;
      readonly focusFirstRow: () => void;
      readonly focusLastRow: () => void;
      readonly focusRowByNoteId: (
        noteId: number | undefined,
        options?: {
          readonly after?: () => void;
          readonly pinToTop?: boolean;
          readonly selector?: string;
        },
      ) => void;
      readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
      readonly lastActiveNoteIdRef: LockedReferenceObject<number | undefined>;
      readonly markActiveNote: (noteId: number) => void;
      readonly moveRowFocus: (
        offset: number,
        {
          onAfterFocus,
          onBeforeFirst,
        }?: {
          readonly onAfterFocus?: (noteId: number) => void;
          readonly onBeforeFirst?: () => void;
        },
      ) => number | undefined;
      readonly pageRows: (
        direction: number,
        { onAfterFocus }?: { readonly onAfterFocus?: (noteId: number) => void },
      ) => number | undefined;
      readonly pinRowToTop: (element: LockedHTMLElement) => void;
      readonly registerRowElement: (
        noteId: number,
        element: LockedHTMLElement | null | undefined,
      ) => void;
      readonly requestFocus: (
        noteId: number | undefined,
        {
          after,
          pinToTop,
          selector,
        }?: {
          readonly after?: () => void;
          readonly pinToTop?: boolean;
          readonly selector?: string;
        },
      ) => void;
      readonly revealRow: (noteId: number) => void;
      readonly rowElementMapRef: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      >;
      readonly rowVirtualizer: TableRowVirtualizer;
      readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly setActiveNoteId: (
        updater:
          | number
          | undefined
          | ((current: number | undefined) => number | undefined),
      ) => void;
      readonly topSpacerHeight: number;
      readonly virtualRows: readonly Readonly<VirtualItem>[];
    }

    interface TableFindBarProperties {
      readonly canSearchAll: boolean;
      readonly currentIndex: number;
      readonly filtersActive: boolean;
      readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
      readonly matchCount: number;
      readonly onClose: () => void;
      readonly onQueryChange: (query: string) => void;
      readonly onSearchAll: () => void;
      readonly onStep: (direction: number) => void;
      readonly pending: boolean;
      readonly query: string;
    }

    interface TableFindController {
      readonly barProps: TableFindBarProperties;
      readonly canSearchAll: boolean;
      readonly close: () => void;
      readonly currentIndex: number;
      readonly currentMatchId: number | undefined;
      readonly handleShortcut: (event: LockedDOMKeyboardEvent) => boolean;
      readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
      readonly isOpen: boolean;
      readonly marksByNoteId: Readonly<
        Map<number, Readonly<Record<string, readonly string[]>>>
      >;
      readonly matches: readonly DomainTypes.Note[];
      readonly open: () => void;
      readonly pending: boolean;
      readonly query: string;
      readonly queryActive: boolean;
      readonly searchAll: () => void;
      readonly setQuery: (query: string) => void;
      readonly status: string;
      readonly step: (direction: number) => void;
    }

    interface TableColumnPanView {
      readonly columnPanAvailable: boolean;
      readonly scrollHandlers: ColumnPanScrollHandlers;
      readonly syncColumnScroll: (
        scroller: LockedHTMLDivElement | undefined,
      ) => boolean;
    }

    interface TableCursorView {
      readonly activeNoteId: number | undefined;
      readonly bottomSpacerHeight: number;
      readonly focusFirstRow: () => void;
      readonly focusLastRow: () => void;
      readonly pageRows: (direction: number) => number | undefined;
      readonly rowElementMapRef: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      >;
      readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly topSpacerHeight: number;
      readonly virtualRows: readonly { readonly index: number }[];
    }

    interface TableFindView {
      readonly barProps: TableFindBarProperties;
      readonly currentMatchId: number | undefined;
      readonly isOpen: boolean;
      readonly marksByNoteId: {
        readonly get: (
          noteId: number,
        ) => Readonly<Record<string, readonly string[]>> | undefined;
      };
      readonly open: () => void;
    }

    interface NotesTableViewTable {
      readonly columnPan: TableColumnPanView;
      readonly columnWidths: Readonly<Record<string, number>>;
      readonly cursor: TableCursorView;
      readonly find: TableFindView;
      readonly rowModelsByNoteId: {
        readonly get: (noteId: number) => NoteRowModel | undefined;
      };
      readonly setVScrollVisible: (isVisible: boolean) => void;
      readonly tableCellAttributes: (
        column: DomainTypes.TableColumn,
      ) => StickyCellAttributes;
      readonly tableWidth: number | undefined;
      readonly totalColumnCount: number;
      readonly vScrollVisible: boolean;
    }

    interface ColumnPanScrollHandlers {
      readonly onClickCapture: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onLostPointerCapture: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onMouseDown: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerCancel: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerDown: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerMove: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly onPointerUp: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
    }

    interface ColumnPan {
      readonly columnPanAvailable: boolean;
      readonly handleColumnPanClickCapture: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanMouseDown: (
        event: LockedReactMouseEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerDown: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerEnd: (
        event?: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly handleColumnPanPointerMove: (
        event: LockedReactPointerEvent<LockedHTMLDivElement>,
      ) => void;
      readonly panColumnsBy: (delta: number) => boolean;
      readonly panColumnsToEdge: (isForward: boolean) => boolean;
      readonly resetColumnScroll: () => void;
      readonly scrollHandlers: ColumnPanScrollHandlers;
      readonly syncColumnScroll: (
        scroller: LockedHTMLDivElement | undefined,
      ) => boolean;
    }

    interface DragState {
      readonly draggedNoteId: number | undefined;
      readonly dropTarget:
        | { readonly noteId: number; readonly placement: DropPlacement }
        | undefined;
    }

    interface ActionsMenuHandle {
      readonly open: () => void;
    }

    interface RowHandlers {
      readonly onActionsRef: (
        noteId: number,
        instance: ActionsMenuHandle | null,
      ) => void;
      readonly onApplyTagFilter: (
        tagName: string,
        options?: { readonly replace?: boolean },
      ) => void;
      readonly onCopyNote: (note: DomainTypes.Note) => void;
      readonly onDeleteNote: (noteId: number) => void;
      readonly onEditNote: (noteId: number) => void;
      readonly onInsertNoteAfter: (noteId: number) => void;
      readonly onMoveNote: (noteId: number) => void;
      readonly onOpenNote: (noteId: number) => void;
      readonly onReorderNote: (noteId: number, direction: number) => void;
      readonly onRowBlur: (
        note: DomainTypes.Note,
        event: LockedReactFocusEvent<LockedHTMLElement>,
      ) => void;
      readonly onRowClick: (
        note: DomainTypes.Note,
        event: LockedReactMouseEvent<LockedHTMLElement>,
      ) => void;
      readonly onRowElement: (
        noteId: number,
        element: LockedHTMLElement | null,
      ) => void;
      readonly onRowFocus: (note: DomainTypes.Note) => void;
      readonly onRowKeyDown: (
        note: DomainTypes.Note,
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ) => void;
      readonly onRowMouseDown: () => void;
      readonly onRowMouseUp: () => void;
      readonly onThumbElement: (
        noteId: number,
        element: LockedHTMLElement | null,
      ) => void;
      readonly onThumbEnter: (noteId: number) => void;
      readonly onThumbLeave: (noteId: number) => void;
      readonly onToggleSelection: (noteId: number) => void;
    }

    interface DragRowHandlers {
      readonly onDragEnd: () => void;
      readonly onDragStart: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLButtonElement>,
      ) => void;
      readonly onRowDragLeave: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly onRowDragOver: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
      readonly onRowDrop: (
        note: DomainTypes.Note,
        event: LockedReactDragEvent<LockedHTMLTableRowElement>,
      ) => void;
    }

    interface TagPlan {
      readonly visibleTags: DomainTypes.Note["tags"];
      readonly hiddenTags: DomainTypes.Note["tags"];
    }

    interface StickyCellAttributes {
      readonly elementClass?: string;
      readonly style?: CSSProperties & Readonly<Record<string, string>>;
    }

    interface NoteRowModel {
      readonly cells: Readonly<Map<string, StickyCellAttributes>>;
      readonly frontThumb: string | undefined;
      readonly marks: Readonly<Record<string, readonly string[]>>;
      readonly tagPlan: TagPlan | undefined;
    }

    type ConditionsUpdater =
      | readonly DomainTypes.FilterCondition[]
      | ((
          current: readonly DomainTypes.FilterCondition[],
        ) => readonly DomainTypes.FilterCondition[]);
  }
}
