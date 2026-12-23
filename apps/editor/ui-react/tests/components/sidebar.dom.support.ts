import type ApiTypes from "../../src/types/api";
import { act } from "@testing-library/react";
import deferred from "../support/deferred";
import sidebarSupport from "./sidebar.support";
import { vi } from "vitest";

interface TestDataTransfer {
  readonly effectAllowed: string;
  readonly setData: (format: string, data: string) => void;
  readonly setDragImage: (
    image: LockedElement | null | undefined,
    x: number,
    y: number,
  ) => void;
  readonly getData: (format: string) => string;
}

const { requireHtmlElement, reorderCollections } = sidebarSupport,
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
      setData: vi.fn((): void => {}),
      setDragImage: vi.fn((): void => {}),
    };
  },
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
    {
      const button = requireHtmlElement(root.querySelector("button"));
      button.focus();
      return { button, root };
    }
  },
  appendFocusedTextInput = function appendFocusedTextInput(): HTMLInputElement {
    const field = document.createElement("input");
    field.type = "text";
    document.body.append(field);
    field.focus();
    return field;
  },
  dragCollectionReorder = function dragCollectionReorder(
    deferRow: LockedElement,
    archiveRow: LockedElement,
    dataTransfer: TestDataTransfer,
  ): void {
    act(() => {
      deferRow.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      archiveRow.dispatchEvent(
        dragEvent("dragover", { clientY: 400, dataTransfer }),
      );
    });
    act(() => {
      archiveRow.dispatchEvent(
        dragEvent("drop", { clientY: 400, dataTransfer }),
      );
    });
  },
  mockPendingCollectionReorder = function mockPendingCollectionReorder(): (
    payload: ApiTypes.CollectionsPayload,
  ) => void {
    const pendingReorder = deferred<ApiTypes.CollectionsPayload>();
    vi.mocked(reorderCollections).mockReturnValue(pendingReorder.promise);
    return (payload: ApiTypes.CollectionsPayload): void => {
      pendingReorder.resolve(payload);
    };
  },
  mockPendingCollectionReorderFailure =
    function mockPendingCollectionReorderFailure(): (error: unknown) => void {
      const pendingReorder = deferred<ApiTypes.CollectionsPayload>();
      vi.mocked(reorderCollections).mockImplementation(async () => {
        await Promise.resolve();
        return pendingReorder.promise;
      });
      return (error: unknown): void => {
        pendingReorder.reject(error);
      };
    },
  sidebarDomSupport = {
    appendFocusedControl,
    appendFocusedTextInput,
    appendTableShell,
    dragCollectionReorder,
    dragEvent,
    focusElement,
    makeDataTransfer,
    mockPendingCollectionReorder,
    mockPendingCollectionReorderFailure,
    parseHtml,
  };

export default sidebarDomSupport;
