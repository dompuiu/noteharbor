/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn/no-null, unicorn-js/consistent-arrow-return-style, vitest/max-expects, vitest/padding-around-all -- Thumb preview tests drive the hook position math and the portal layer directly. */
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render } from "@solidjs/testing-library";
import TableThumbPreview from "../src/components/table-thumb-preview";
import requireElement from "./support/dom";
import solidHarness from "./support/solid-harness";
import useThumbPreview, {
  type ThumbPreviewState,
} from "../src/lib/use-thumb-preview";

interface RectInput {
  readonly height: number;
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

const { flushStagedWrites } = solidHarness,
  WINDOW_WIDTH = 400,
  WINDOW_HEIGHT = 600,
  makeRect = function makeRect(input: Readonly<RectInput>): DOMRect {
    return {
      bottom: input.top + input.height,
      height: input.height,
      left: input.left,
      right: input.left + input.width,
      toJSON: (): Record<string, never> => ({}),
      top: input.top,
      width: input.width,
      x: input.left,
      y: input.top,
    };
  },
  mockRect = function mockRect(
    element: HTMLElement,
    input: Readonly<RectInput>,
  ): void {
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue(makeRect(input));
  },
  requireHandle = function requireHandle(
    handle: ReturnType<typeof useThumbPreview> | undefined,
  ): ReturnType<typeof useThumbPreview> {
    if (handle === undefined) {
      throw new TypeError("Thumb preview hook did not initialize");
    }
    return handle;
  },
  createScroller = function createScroller(): {
    readonly header: HTMLTableSectionElement;
    readonly scroller: HTMLDivElement;
    readonly setHeaderPresent: (isPresent: boolean) => void;
  } {
    const scroller = document.createElement("div"),
      header = document.createElement("thead"),
      state = { headerPresent: true };
    mockRect(scroller, {
      height: WINDOW_HEIGHT - 100,
      left: 0,
      top: 100,
      width: 300,
    });
    mockRect(header, { height: 40, left: 0, top: 100, width: 300 });
    vi.spyOn(scroller, "querySelector").mockImplementation(
      (selector): Element | null => {
        if (selector === "thead" && state.headerPresent) {
          return header;
        }
        return null;
      },
    );
    document.body.append(scroller);
    return {
      header,
      scroller,
      setHeaderPresent: function setHeaderPresent(isPresent: boolean): void {
        state.headerPresent = isPresent;
      },
    };
  },
  createHookHarness = function createHookHarness(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): {
    readonly handle: ReturnType<typeof useThumbPreview>;
    readonly rendered: ReturnType<typeof render>;
  } {
    const state: {
      handle: ReturnType<typeof useThumbPreview> | undefined;
    } = { handle: undefined };
    const Harness = function Harness(): JSX.Element {
      state.handle = useThumbPreview({ tableScrollRef: scrollReference });
      return <div>thumb</div>;
    };
    const rendered = render(() => <Harness />);
    return {
      handle: requireHandle(state.handle),
      rendered,
    };
  };

describe("thumb preview hook", () => {
  test("positions and syncs the floating preview through scroll and resize", () => {
    expect.hasAssertions();

    vi.stubGlobal("innerWidth", WINDOW_WIDTH);
    const frames: FrameRequestCallback[] = [],
      requestAnimationFrameMock = vi
        .spyOn(globalThis, "requestAnimationFrame")
        .mockImplementation((callback) => {
          frames.push(callback);
          return frames.length;
        }),
      cancelAnimationFrameMock = vi.spyOn(globalThis, "cancelAnimationFrame"),
      scrollReference: LockedReferenceObject<LockedHTMLDivElement | null> = {
        current: null,
      },
      { handle, rendered } = createHookHarness(scrollReference),
      { setHeaderPresent, scroller } = createScroller(),
      previewElement = document.createElement("span"),
      thumbElement = document.createElement("span");
    mockRect(thumbElement, { height: 32, left: 20, top: 250, width: 56 });

    expect(handle.thumbPreviewState).toBeUndefined();

    handle.showThumbPreview(1);
    flushStagedWrites();

    expect(handle.thumbPreviewState).toStrictEqual({ noteId: 1 });

    handle.hideThumbPreview(2);
    flushStagedWrites();

    expect(handle.thumbPreviewState).toStrictEqual({ noteId: 1 });

    scrollReference.current = scroller;
    handle.thumbPreviewElementMapRef.current.set(1, thumbElement);
    handle.showThumbPreview(1);
    flushStagedWrites();

    expect(handle.thumbPreviewState).toStrictEqual({ noteId: 1 });

    handle.thumbPreviewRef.current = previewElement;
    handle.showThumbPreview(1);
    flushStagedWrites();

    expect(previewElement.style.left).toBe("0px");
    expect(previewElement.style.top).toBe("0px");
    expect(previewElement.style.transform).toBe("translate(88px, 197px)");

    mockRect(thumbElement, { height: 32, left: 20, top: 150, width: 56 });
    scroller.dispatchEvent(new Event("scroll"));
    dispatchEvent(new Event("resize"));

    expect(frames).toHaveLength(1);
    expect(previewElement.style.transform).toBe("translate(88px, 197px)");

    frames.pop()?.(0);
    flushStagedWrites();

    expect(previewElement.style.transform).toBe("translate(88px, 148px)");

    setHeaderPresent(false);
    mockRect(thumbElement, { height: 32, left: 440, top: 700, width: 56 });
    dispatchEvent(new Event("resize"));

    expect(frames).toHaveLength(1);

    frames.pop()?.(0);
    flushStagedWrites();

    expect(previewElement.style.transform).toBe("translate(166px, 454px)");

    mockRect(thumbElement, { height: 32, left: 20, top: 100, width: 56 });
    dispatchEvent(new Event("resize"));
    frames.pop()?.(0);
    flushStagedWrites();

    expect(previewElement.style.transform).toBe("translate(88px, 108px)");

    scroller.dispatchEvent(new Event("scroll"));
    handle.hideThumbPreview(1);
    flushStagedWrites();

    expect(cancelAnimationFrameMock).toHaveBeenCalledTimes(1);
    expect(handle.thumbPreviewState).toBeUndefined();

    handle.showThumbPreview(99);
    flushStagedWrites();

    expect(handle.thumbPreviewState).toBeUndefined();
    expect(requestAnimationFrameMock).toHaveBeenCalled();

    rendered.unmount();
  });
});

describe("table thumb preview layer", () => {
  test("portals the floating bubble, updates source and unmounts on error", () => {
    expect.hasAssertions();

    const [state, setState] = createSignal<ThumbPreviewState | undefined>(),
      previewReference: LockedReferenceObject<LockedHTMLElement | null> = {
        current: null,
      },
      onError = vi.fn<() => void>(),
      rowModels = new Map<number, { readonly frontThumb: string | undefined }>([
        [1, { frontThumb: "/thumb-1.jpg" }],
        [2, { frontThumb: "/thumb-2.jpg" }],
      ]),
      Harness = function Harness(): JSX.Element {
        return (
          <TableThumbPreview
            onError={onError}
            rowModelsByNoteId={{
              get: (
                noteId,
              ): { readonly frontThumb: string | undefined } | undefined =>
                rowModels.get(noteId),
            }}
            thumbPreviewRef={previewReference}
            thumbPreviewState={state}
          />
        );
      },
      rendered = render(() => <Harness />);
    flushStagedWrites();

    expect(document.querySelector(".table-thumb-preview")).toBeNull();

    setState({ noteId: 1 });
    flushStagedWrites();

    const preview = requireElement(
      document.body.querySelector(".table-thumb-preview"),
    );
    expect(preview).toHaveClass(
      "table-thumb-preview",
      "table-thumb-preview--floating",
      "is-visible",
    );
    expect(rendered.container.contains(preview)).toBe(false);
    expect(previewReference.current).toBe(preview);
    expect(preview.style.left).toBe("0px");
    expect(preview.style.top).toBe("0px");
    expect(preview.style.transform).toBe("translate(-9999px, -9999px)");

    const image = requireElement(preview.querySelector("img"));
    expect(image).toHaveAttribute("alt", "");
    expect(image).toHaveAttribute("decoding", "async");
    expect(image.getAttribute("src")).toBe("/thumb-1.jpg");

    setState({ noteId: 2 });
    flushStagedWrites();

    expect(document.body.querySelectorAll(".table-thumb-preview")).toHaveLength(
      1,
    );
    expect(image.getAttribute("src")).toBe("/thumb-2.jpg");

    setState({ noteId: 3 });
    flushStagedWrites();

    expect(image.getAttribute("src")).toBeNull();

    setState({ noteId: 1 });
    flushStagedWrites();
    fireEvent.error(image);

    expect(onError).toHaveBeenCalledTimes(1);

    setState(undefined);
    flushStagedWrites();

    expect(document.querySelector(".table-thumb-preview")).toBeNull();
    expect(previewReference.current).toBeNull();
    rendered.unmount();
  });
});
