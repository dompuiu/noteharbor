// Readonly views of browser and React object types. They keep only the members
// The UI reads and expose them with readonly properties so parameter contracts
// Can stay deeply readonly without mutable DOM declarations.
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
