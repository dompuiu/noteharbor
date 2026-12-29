/* oxlint-disable eslint/max-lines, typescript/prefer-readonly-parameter-types -- Ambient DOM mirrors stay together in one declaration file and match live DOM signatures. */
// Readonly views of DOM types the Solid editor reads. They expose only the
// Members the UI needs so parameter contracts stay deeply readonly.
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

type LockedPick<Type, Keys extends keyof Type> = Readonly<Pick<Type, Keys>>;

type LockedDOMRect = Readonly<DOMRect>;

type LockedEventTarget = LockedPick<
  EventTarget,
  "addEventListener" | "dispatchEvent" | "removeEventListener"
>;

type LockedCSSStyleDeclaration = LockedPick<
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
  | "top"
  | "transform"
  | "visibility"
  | "width"
  | "zIndex"
>;

type LockedDOMTokenList = Readonly<DOMTokenList>;

type LockedHTMLCollection<Item> = LockedPick<
  HTMLCollectionOf<Item>,
  "item" | "length" | "namedItem"
> & {
  readonly [Symbol.iterator]: () => IterableIterator<Item>;
};

type LockedNodeList<Item> = LockedPick<
  NodeListOf<Item>,
  "forEach" | "item" | "length"
> & {
  readonly [Symbol.iterator]: () => IterableIterator<Item>;
};

type LockedFile = Readonly<File>;

interface LockedNode {
  readonly textContent: string | null;
  readonly childNodes: LockedNodeList<LockedNode>;
  readonly nodeType: number;
  readonly parentElement: LockedHTMLElement | null;
}

interface LockedFileList {
  readonly length: number;
  readonly item: (index: number) => LockedFile | null;
  readonly [Symbol.iterator]: () => IterableIterator<LockedFile>;
  readonly [index: number]: LockedFile;
}

type LockedElement = LockedPick<
  Element,
  | "textContent"
  | "tagName"
  | "setPointerCapture"
  | "setAttribute"
  | "scrollTo"
  | "scrollIntoView"
  | "removeEventListener"
  | "removeAttribute"
  | "remove"
  | "releasePointerCapture"
  | "querySelectorAll"
  | "querySelector"
  | "outerHTML"
  | "matches"
  | "isConnected"
  | "id"
  | "hasPointerCapture"
  | "getBoundingClientRect"
  | "getAttribute"
  | "dispatchEvent"
  | "contains"
  | "compareDocumentPosition"
  | "closest"
  | "cloneNode"
  | "clientHeight"
  | "className"
  | "addEventListener"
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
  LockedPick<
    HTMLElement,
    | "textContent"
    | "tagName"
    | "tabIndex"
    | "setPointerCapture"
    | "setAttribute"
    | "scrollWidth"
    | "scrollTo"
    | "scrollIntoView"
    | "scrollHeight"
    | "scrollBy"
    | "replaceChildren"
    | "removeEventListener"
    | "removeChild"
    | "removeAttribute"
    | "remove"
    | "offsetWidth"
    | "offsetHeight"
    | "matches"
    | "isContentEditable"
    | "isConnected"
    | "id"
    | "getBoundingClientRect"
    | "getAttribute"
    | "focus"
    | "dispatchEvent"
    | "contains"
    | "clientWidth"
    | "clientHeight"
    | "className"
    | "childElementCount"
    | "blur"
    | "before"
    | "appendChild"
    | "append"
    | "addEventListener"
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
  LockedPick<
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
  > & {
    readonly files: LockedFileList | null;
  };

type LockedHTMLButtonElement = LockedHTMLElement &
  LockedPick<HTMLButtonElement, "click" | "type">;

type LockedHTMLAnchorElement = LockedHTMLElement &
  LockedPick<HTMLAnchorElement, "click" | "download" | "href">;

type LockedHTMLTextAreaElement = LockedHTMLElement &
  LockedPick<
    HTMLTextAreaElement,
    | "name"
    | "select"
    | "selectionEnd"
    | "selectionStart"
    | "setSelectionRange"
    | "value"
  >;

type LockedHTMLFormElement = LockedHTMLElement &
  LockedPick<HTMLFormElement, "requestSubmit">;

type LockedHTMLImageElement = LockedHTMLElement &
  LockedPick<
    HTMLImageElement,
    | "complete"
    | "decode"
    | "decoding"
    | "fetchPriority"
    | "naturalHeight"
    | "naturalWidth"
    | "src"
  >;

type LockedHTMLCanvasElement = LockedHTMLElement &
  LockedPick<HTMLCanvasElement, "getContext" | "height" | "width"> & {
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

type LockedHTMLTableRowElement = LockedHTMLElement &
  LockedPick<HTMLTableRowElement, "tabIndex"> & {
    readonly cells: LockedHTMLCollection<LockedHTMLTableCellElement>;
  };

type LockedHTMLTableCellElement = LockedHTMLElement &
  LockedPick<HTMLTableCellElement, "cellIndex">;

type LockedHTMLTableElement = LockedHTMLElement &
  LockedPick<HTMLTableElement, "createTBody">;

type LockedHTMLTableSectionElement = LockedHTMLElement;

type LockedHTMLTableColElement = LockedHTMLElement &
  LockedPick<HTMLTableColElement, "cloneNode">;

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

type LockedShowcaseDragEvent = LockedDOMDragEvent & {
  readonly currentTarget: LockedHTMLElement;
  readonly dataTransfer: LockedDataTransfer;
};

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
  readonly currentTarget: Target;
  readonly currentTargetTag?: Target;
}

interface LockedDOMInputFieldEvent<
  Target = LockedHTMLElement,
> extends LockedDOMEvent {
  readonly currentTarget: Target;
}

interface LockedDOMSubmitEvent<
  Target = LockedHTMLElement,
> extends LockedDOMEvent {
  readonly currentTarget: Target;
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
