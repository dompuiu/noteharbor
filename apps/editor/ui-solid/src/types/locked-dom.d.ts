// Readonly views of the DOM types the Solid editor reads. They expose only the
// Members the UI needs so parameter contracts stay deeply readonly.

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

type LockedHTMLElement = LockedEventTarget &
  Readonly<Pick<HTMLElement, "contains" | "focus">>;

interface LockedDOMFocusEvent extends LockedDOMEvent {
  readonly currentTarget: LockedHTMLElement;
  readonly relatedTarget: LockedEventTarget | null;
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

type LockedEventTarget = Readonly<
  Pick<
    EventTarget,
    "addEventListener" | "dispatchEvent" | "removeEventListener"
  >
>;

type LockedFile = Readonly<File>;

interface LockedResponse {
  readonly blob: () => Promise<Blob>;
  readonly headers: Readonly<Pick<Headers, "get">>;
  readonly json: () => Promise<unknown>;
  readonly ok: boolean;
  readonly status: number;
}
