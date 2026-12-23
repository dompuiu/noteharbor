// Readonly views of HTML elements, documents, and network requests.
// They expose only the members the UI reads so parameters stay deeply
// Readonly without mutable DOM declarations.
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
