/* oxlint-disable eslint/one-var -- DOM helper creates the root before appending parsed HTML, then selects and focuses the button. */
import sidebarSupport from "./sidebar.support";
import { vi } from "vitest";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly getData: (format: string) => string;
  readonly setData: (format: string, data: string) => void;
  readonly setDragImage: (
    image: LockedElement | null | undefined,
    x: number,
    y: number,
  ) => void;
}

const { requireHtmlElement } = sidebarSupport,
  parseHtml = function parseHtml(html: string): readonly Node[] {
    const parser = new DOMParser(),
      parsed = parser.parseFromString(html, "text/html");
    return [...parsed.body.childNodes];
  },
  appendTableShell = function appendTableShell(html: string): HTMLDivElement {
    const shell = document.createElement("div");
    shell.setAttribute("class", "table-shell");
    shell.append(...parseHtml(html));
    document.body.append(shell);
    return shell;
  },
  focusElement = function focusElement(
    root: { readonly querySelector: (selectors: string) => Element | null },
    selector: string,
  ): HTMLElement {
    const element = requireHtmlElement(root.querySelector(selector));
    element.focus();
    return element;
  },
  appendFocusedControl = function appendFocusedControl(options: {
    readonly elementClass?: string;
    readonly html: string;
    readonly role?: string;
    readonly tag: string;
  }): { button: HTMLElement; root: HTMLElement } {
    const { elementClass = "", html, role, tag } = options,
      root = document.createElement(tag);
    root.setAttribute("class", elementClass);
    if (role !== undefined && role !== "") {
      root.setAttribute("role", role);
    }
    root.append(...parseHtml(html));
    document.body.append(root);
    const button = requireHtmlElement(root.querySelector("button"));
    button.focus();
    return { button, root };
  },
  appendFocusedTextInput = function appendFocusedTextInput(): HTMLInputElement {
    const field = document.createElement("input");
    field.type = "text";
    document.body.append(field);
    field.focus();
    return field;
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>> = {},
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): TestDataTransfer {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn<() => void>(),
      setDragImage: vi.fn<() => void>(),
    };
  },
  sidebarDomSupport = {
    appendFocusedControl,
    appendFocusedTextInput,
    appendTableShell,
    dragEvent,
    focusElement,
    makeDataTransfer,
    parseHtml,
  };

export default sidebarDomSupport;
