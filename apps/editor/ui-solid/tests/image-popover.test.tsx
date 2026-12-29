/* oxlint-disable eslint/func-name-matching, eslint/max-classes-per-file, eslint/max-lines, eslint/max-lines-per-function, eslint/max-params, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn-js/no-unnecessary-parameters, unicorn-js/prefer-object-define-properties, unicorn/consistent-function-scoping, vitest/max-expects, vitest/no-conditional-in-test, vitest/padding-around-all -- Image popover tests cover scrim, drag, failure states, thumbnails, zoom reset, and unavailable messages. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@solidjs/testing-library";
import ImagePopover from "../src/components/image-popover";
import solidHarness from "./support/solid-harness";

const { flushStagedWrites } = solidHarness,
  makeProperties = function makeProperties_(
    overrides: Readonly<Record<string, unknown>> = {},
  ): Parameters<typeof ImagePopover>[0] {
    return {
      alt: "One Leu, Front",
      availableSides: ["front", "back"],
      canGoNext: true,
      canGoPrevious: true,
      collectionName: "Default",
      counterPosition: 1,
      counterTotal: 2,
      noteKey: 1,
      noteLabel: "One Leu",
      onClose: vi.fn(),
      onEdit: vi.fn(),
      onJump: vi.fn(),
      onNext: vi.fn(),
      onPrevious: vi.fn(),
      side: "front",
      src: "/img.jpg",
      thumb: "/thumb.jpg",
      ...overrides,
    };
  };

class CompleteImage extends EventTarget {
  public complete = true;
  public decoding = "";
  public fetchPriority = "";
  public naturalWidth = 100;
  public naturalHeight = 50;
  public src = "";
}

class PendingImage extends EventTarget {
  public complete = false;
  public decoding = "";
  public fetchPriority = "";
  public naturalWidth = 0;
  public naturalHeight = 0;
  public src = "";
}

describe("image popover failures and preview states", () => {
  test("handles drag prevention, image errors, file names, and edit action", () => {
    expect.hasAssertions();

    const originalImage = Image;
    vi.stubGlobal("Image", CompleteImage);
    const properties = makeProperties(),
      { unmount } = render(() => <ImagePopover {...properties} />);
    flushStagedWrites();
    const image = screen.getByRole("img", { name: "One Leu, Front" });
    const dragEvent = new Event("dragstart", {
      bubbles: true,
      cancelable: true,
    });
    image.dispatchEvent(dragEvent);
    expect(dragEvent.defaultPrevented).toBe(true);
    fireEvent.error(image);
    flushStagedWrites();
    expect(
      screen.getByText("This image file could not be loaded."),
    ).toBeInTheDocument();
    expect(screen.getByText("img.jpg")).toBeInTheDocument();
    expect(
      document.querySelector(".image-popover-announcer[role='status']"),
    ).toHaveTextContent("image unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));
    expect(properties.onEdit).toHaveBeenCalled();
    unmount();
    vi.stubGlobal("Image", originalImage);
  });

  test("handles scrim zoom reset, close, no-image focus, and thumbnail failure", () => {
    expect.hasAssertions();

    const originalImage = Image;
    vi.stubGlobal("Image", CompleteImage);
    const properties = makeProperties({ thumb: undefined }),
      first = render(() => <ImagePopover {...properties} />);
    flushStagedWrites();
    const image = screen.getByRole("img", { name: "One Leu, Front" }),
      wrap = document.querySelector<HTMLElement>(".image-popover-image-wrap"),
      overlay = document.querySelector<HTMLElement>(".image-popover-overlay");
    Object.defineProperty(image, "naturalWidth", {
      configurable: true,
      value: 100,
    });
    Object.defineProperty(image, "naturalHeight", {
      configurable: true,
      value: 50,
    });
    const rect = (
      left: number,
      top: number,
      width: number,
      height: number,
    ): DOMRect => ({
      bottom: top + height,
      height,
      left,
      right: left + width,
      toJSON: () => ({}),
      top,
      width,
      x: left,
      y: top,
    });
    Reflect.set(image, "getBoundingClientRect", () => rect(0, 0, 100, 50));
    if (wrap) {
      Reflect.set(wrap, "getBoundingClientRect", () => rect(0, 0, 300, 200));
    }
    fireEvent.load(image);
    flushStagedWrites();
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    flushStagedWrites();
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeEnabled();
    if (overlay) {
      fireEvent.click(overlay);
    }
    flushStagedWrites();
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeDisabled();
    expect(properties.onClose).not.toHaveBeenCalled();
    if (overlay) {
      fireEvent.click(overlay);
    }
    expect(properties.onClose).toHaveBeenCalledTimes(1);
    first.unmount();

    vi.stubGlobal("Image", PendingImage);
    const thumbProperties = makeProperties(),
      second = render(() => <ImagePopover {...thumbProperties} />);
    flushStagedWrites();
    const thumb = document.querySelector<HTMLImageElement>(
      ".image-popover-thumb",
    );
    if (thumb) {
      fireEvent.error(thumb);
    }
    flushStagedWrites();
    expect(screen.getByText("thumb.jpg")).toBeInTheDocument();
    expect(
      document.querySelector(".image-popover-announcer[role='status']"),
    ).toHaveTextContent("image unavailable");
    second.unmount();

    const emptyProperties = makeProperties({
        src: undefined,
        thumb: undefined,
      }),
      third = render(() => <ImagePopover {...emptyProperties} />);
    flushStagedWrites();
    expect(screen.getByText("no image", { exact: false })).toBeInTheDocument();
    third.unmount();

    const failedFocus = makeProperties({
        onEdit: undefined,
        src: undefined,
        thumb: undefined,
      }),
      fourth = render(() => <ImagePopover {...failedFocus} />);
    flushStagedWrites();
    fourth.unmount();
    vi.stubGlobal("Image", originalImage);
  });
});
