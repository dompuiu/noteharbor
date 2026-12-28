/* oxlint-disable eslint/max-lines, typescript/prefer-readonly-parameter-types -- Ambient DOM mirrors stay together in one declaration file and match live DOM signatures. */
// Readonly views of DOM types the Solid editor reads. They expose only the
// Members the UI needs so parameter contracts stay deeply readonly.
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

type LockedHTMLFormElement = LockedHTMLElement &
  Readonly<Pick<HTMLFormElement, "requestSubmit">>;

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

type LockedSVGElement = LockedHTMLElement;

interface LockedDataTransfer {
  readonly dropEffect: string;
  readonly effectAllowed: string;
  readonly files: LockedFileList;
  readonly types: readonly string[];
  readonly getData: (format: string) => string;
  readonly setData: (format: string, data: string) => void;
  readonly setDragImage: (
    image: Element,
    xOffset: number,
    yOffset: number,
  ) => void;
}

interface LockedDOMEvent {
  readonly bubbles: boolean;
  readonly cancelable: boolean;
  readonly currentTarget: LockedEventTarget | null;
  readonly defaultPrevented: boolean;
  readonly eventPhase: number;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
  readonly target: LockedEventTarget | null;
  readonly timeStamp: number;
  readonly type: string;
}

interface LockedDOMKeyboardEvent<
  Target = LockedHTMLElement,
> extends LockedDOMEvent {
  readonly altKey: boolean;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly getModifierState: (key: string) => boolean;
  readonly key: string;
  readonly metaKey: boolean;
  readonly repeat: boolean;
  readonly shiftKey: boolean;
  readonly currentTargetTag?: Target;
}

interface LockedDOMFocusEvent<
  Target = LockedHTMLElement,
> extends LockedDOMEvent {
  readonly currentTarget: LockedHTMLElement;
  readonly relatedTarget: LockedEventTarget | null;
  readonly currentTargetTag?: Target;
}

interface LockedDOMInputFocusEvent extends LockedDOMEvent {
  readonly currentTarget: LockedHTMLInputElement;
  readonly relatedTarget: LockedEventTarget | null;
}

interface LockedDOMMouseEvent<
  Target = LockedHTMLElement,
> extends LockedDOMEvent {
  readonly altKey: boolean;
  readonly button: number;
  readonly buttons: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly relatedTarget: LockedEventTarget | null;
  readonly shiftKey: boolean;
  readonly currentTargetTag?: Target;
}

interface LockedDOMPointerEvent<
  Target = LockedHTMLElement,
> extends LockedDOMMouseEvent<Target> {
  readonly isPrimary: boolean;
  readonly pointerId: number;
  readonly pointerType: string;
}

interface LockedDOMDragEvent<
  Target = LockedHTMLElement,
> extends LockedDOMMouseEvent<Target> {
  readonly dataTransfer: LockedDataTransfer | null;
}

interface LockedDOMWheelEvent extends LockedDOMMouseEvent {
  readonly deltaY: number;
}

interface LockedDOMInputElementEvent extends LockedDOMEvent {
  readonly currentTarget: LockedHTMLInputElement;
  readonly target: LockedHTMLInputElement;
}

interface LockedDOMButtonEvent extends LockedDOMEvent {
  readonly currentTarget: LockedHTMLButtonElement;
  readonly detail: number;
}

interface LockedDOMClipboardEvent extends LockedDOMEvent {
  readonly clipboardData: {
    readonly getData: (format: string) => string;
    readonly items: {
      readonly [Symbol.iterator]: () => Iterator<{
        readonly getAsFile: () => unknown;
        readonly type: string;
      }>;
    };
  } | null;
}

interface LockedDOMFormEvent extends LockedDOMEvent {
  readonly currentTarget: LockedHTMLFormElement;
}

interface LockedDOMChangeEvent<
  Target = LockedHTMLElement,
> extends LockedDOMEvent {
  readonly currentTargetTag?: Target;
}

interface LockedDOMSubmitEvent<
  Target = LockedHTMLElement,
> extends LockedDOMEvent {
  readonly currentTargetTag?: Target;
}

interface LockedReferenceObject<Value> {
  current: Value;
}

type LockedReference<Value> =
  | ((instance: Value | null) => void)
  | LockedReferenceObject<Value | null>;

type LockedForwardedReference<Value> = LockedReference<Value>;

interface LockedResponse {
  readonly blob: () => Promise<Blob>;
  readonly headers: Readonly<Pick<Headers, "get">>;
  readonly json: () => Promise<unknown>;
  readonly ok: boolean;
  readonly status: number;
}
