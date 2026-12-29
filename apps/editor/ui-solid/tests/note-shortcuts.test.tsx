/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-duplicate-imports, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/no-unnecessary-global-this, unicorn/no-null, unicorn/no-useless-undefined, unicorn/prefer-global-this, vitest/max-expects, vitest/padding-around-all -- Keyboard hook tests exercise editor, image popover, and slideshow shortcut rules. */
import { describe, expect, test, vi } from "vitest";
import { render } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import useNoteEditorShortcuts from "../src/lib/use-note-editor-shortcuts";
import useImagePopoverKeys from "../src/lib/use-image-popover-keys";
import type { ImagePopoverKeyOptions } from "../src/lib/use-image-popover-keys";
import useSlideshowKeys from "../src/lib/use-slideshow-keys";
import type { SlideshowKeyOptions } from "../src/lib/use-slideshow-keys";
import type { UseNoteEditorShortcutsOptions } from "../src/lib/use-note-editor-shortcuts";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";

const { makeNote } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  press = function press(
    target: EventTarget,
    key: string,
    modifiers: Readonly<{
      readonly altKey?: boolean;
      readonly ctrlKey?: boolean;
      readonly metaKey?: boolean;
      readonly shiftKey?: boolean;
      readonly repeat?: boolean;
    }> = {},
  ): KeyboardEvent {
    const event = new KeyboardEvent("keydown", {
      altKey: modifiers.altKey ?? false,
      bubbles: true,
      cancelable: true,
      ctrlKey: modifiers.ctrlKey ?? false,
      key,
      metaKey: modifiers.metaKey ?? false,
      repeat: modifiers.repeat ?? false,
      shiftKey: modifiers.shiftKey ?? false,
    });
    target.dispatchEvent(event);
    return event;
  };

describe("note editor shortcuts", () => {
  test("handles navigation, save intents, delete, add, editable targets, and blocks", () => {
    expect.hasAssertions();

    const onSaveRequest = vi.fn(),
      onDelete = vi.fn(),
      onAddBefore = vi.fn(),
      onNavigateNext = vi.fn(),
      onNavigatePrevious = vi.fn();
    let options: UseNoteEditorShortcutsOptions = {
      canNavigateNext: true,
      canNavigatePrevious: true,
      imagePreviewOpen: false,
      isCreateMode: false,
      loading: false,
      onAddBefore,
      onDelete,
      onNavigateNext,
      onNavigatePrevious,
      onSaveRequest,
      positionInvalid: false,
      saving: false,
      scrapeConflictOpen: false,
      shortcutsDisabled: false,
    };
    const Harness = function Harness(): JSX.Element {
        useNoteEditorShortcuts(() => options);
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    flushStagedWrites();

    expect(press(window, "ArrowRight").defaultPrevented).toBe(false);
    expect(onNavigateNext).not.toHaveBeenCalled();

    let event = press(window, "ArrowRight", { altKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(onNavigateNext).toHaveBeenCalledTimes(1);

    event = press(window, "ArrowLeft", { altKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(onNavigatePrevious).toHaveBeenCalledTimes(1);

    options = {
      ...options,
      canNavigateNext: false,
      canNavigatePrevious: false,
    };
    event = press(window, "ArrowRight", { altKey: true });

    expect(event.defaultPrevented).toBe(false);

    press(window, "ArrowRight", {
      altKey: true,
      ctrlKey: true,
    });
    press(window, "ArrowRight", {
      altKey: true,
      metaKey: true,
    });
    press(window, "ArrowRight", {
      altKey: true,
      shiftKey: true,
    });

    expect(onNavigateNext).toHaveBeenCalledTimes(1);

    options = {
      ...options,
      canNavigateNext: true,
      canNavigatePrevious: true,
      imagePreviewOpen: true,
    };
    event = press(window, "ArrowLeft", { altKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(onNavigatePrevious).toHaveBeenCalledTimes(1);

    press(window, "ArrowRight", {
      altKey: true,
      ctrlKey: true,
    });
    options = {
      ...options,
      canNavigateNext: true,
      canNavigatePrevious: true,
      imagePreviewOpen: true,
    };
    event = press(window, "ArrowLeft", { altKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(onNavigatePrevious).toHaveBeenCalledTimes(1);

    options = {
      ...options,
      canNavigateNext: true,
      canNavigatePrevious: true,
      imagePreviewOpen: false,
    };
    event = press(window, "s", { ctrlKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(onSaveRequest).toHaveBeenLastCalledWith("stay");

    press(window, "S", { ctrlKey: true, shiftKey: true });

    expect(onSaveRequest).toHaveBeenLastCalledWith("return");

    press(window, "s", { metaKey: true });

    expect(onSaveRequest).toHaveBeenLastCalledWith("stay");

    press(window, "s");
    press(window, "x", { ctrlKey: true });
    press(window, "s", { altKey: true, ctrlKey: true });

    expect(onSaveRequest).toHaveBeenCalledTimes(3);

    options = { ...options, positionInvalid: true };
    event = press(window, "s", { ctrlKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(onSaveRequest).toHaveBeenCalledTimes(3);

    options = { ...options, positionInvalid: false };

    press(window, "d", { ctrlKey: true });

    expect(onDelete).toHaveBeenCalledTimes(1);

    press(window, "D", { metaKey: true });

    expect(onDelete).toHaveBeenCalledTimes(2);

    press(window, "a", { ctrlKey: true });

    expect(onAddBefore).toHaveBeenCalledTimes(1);

    const input = document.createElement("input");
    document.body.append(input);
    press(input, "a", { ctrlKey: true });

    expect(onAddBefore).toHaveBeenCalledTimes(1);

    press(input, "d", { ctrlKey: true });

    expect(onDelete).toHaveBeenCalledTimes(3);

    input.remove();

    options = { ...options, isCreateMode: true };
    press(window, "d", { ctrlKey: true });
    press(window, "a", { ctrlKey: true });

    expect(onDelete).toHaveBeenCalledTimes(3);
    expect(onAddBefore).toHaveBeenCalledTimes(1);

    options = { ...options, isCreateMode: false };
    for (const blocked of [
      { loading: true },
      { saving: true },
      { shortcutsDisabled: true },
    ]) {
      options = { ...options, ...blocked };
      event = press(window, "s", { ctrlKey: true });

      expect(event.defaultPrevented).toBe(true);

      press(window, "a", { ctrlKey: true });
    }
    options = { ...options, scrapeConflictOpen: true };
    event = press(window, "s", { ctrlKey: true });

    expect(event.defaultPrevented).toBe(false);

    press(window, "a", { ctrlKey: true });
    options = {
      ...options,
      loading: false,
      saving: false,
      scrapeConflictOpen: false,
      shortcutsDisabled: false,
    };
    press(window, "s", { ctrlKey: true, repeat: true });

    expect(onSaveRequest).toHaveBeenCalledTimes(3);

    press(window, "a", { ctrlKey: true });

    expect(onAddBefore).toHaveBeenCalledTimes(2);

    options = { ...options, onAddBefore: undefined, onDelete: undefined };
    press(window, "d", { ctrlKey: true });
    press(window, "a", { ctrlKey: true });
    unmount();
    event = press(window, "s", { ctrlKey: true });

    expect(event.defaultPrevented).toBe(false);
  });
});

describe("image popover keys", () => {
  test("handles escape, zoom, paging, pan, jumps, modifiers, and tab trapping", () => {
    expect.hasAssertions();

    const keyHeldReference = { current: false },
      onClose = vi.fn(),
      onNext = vi.fn(),
      onPrevious = vi.fn(),
      onPan = vi.fn(),
      onResetZoom = vi.fn(),
      onZoomIn = vi.fn(),
      onZoomOut = vi.fn(),
      onPreviewEnd = vi.fn(() => true),
      onPreviewStart = vi.fn(() => false),
      pageWithKey = vi.fn((event: KeyboardEvent, move: () => void): void => {
        event.preventDefault();
        move();
      }),
      overlay = document.createElement("div"),
      firstButton = document.createElement("button");
    overlay.tabIndex = -1;
    overlay.append(firstButton);
    document.body.append(overlay);
    let options: ImagePopoverKeyOptions = {
      keyHeldRef: keyHeldReference,
      onClose,
      onNext,
      onPan,
      onPreviewEnd,
      onPreviewStart,
      onPrevious,
      onResetZoom,
      onZoomIn,
      onZoomOut,
      overlayRef: { current: overlay as LockedHTMLElement | null },
      pageWithKey,
      pannable: false,
      zoomed: false,
    } as unknown as ImagePopoverKeyOptions;
    const Harness = function Harness(): JSX.Element {
      useImagePopoverKeys(() => options);
      return <div />;
    };
    const { unmount } = render(() => <Harness />);
    flushStagedWrites();

    press(window, "Escape");
    expect(onClose).toHaveBeenCalledTimes(1);
    options = { ...options, zoomed: true };
    press(window, "Escape");
    expect(onResetZoom).toHaveBeenCalledTimes(1);
    press(window, "Escape", { ctrlKey: true });
    expect(onResetZoom).toHaveBeenCalledTimes(1);

    let event = press(window, "+");
    expect(event.defaultPrevented).toBe(true);
    expect(onZoomIn).toHaveBeenCalledTimes(1);
    event = press(window, "-");
    expect(event.defaultPrevented).toBe(true);
    press(window, "_");
    expect(onZoomOut).toHaveBeenCalledTimes(2);

    press(window, "ArrowRight");
    expect(pageWithKey).toHaveBeenLastCalledWith(expect.anything(), onNext);
    expect(onNext).toHaveBeenCalledTimes(1);
    press(window, "ArrowLeft");
    expect(pageWithKey).toHaveBeenLastCalledWith(expect.anything(), onPrevious);
    expect(onPrevious).toHaveBeenCalledTimes(1);
    press(window, "ArrowUp");
    expect(keyHeldReference.current).toBe(true);

    press(window, "ArrowRight", { shiftKey: true });

    expect(pageWithKey).toHaveBeenLastCalledWith(expect.anything(), onNext);
    expect(onNext).toHaveBeenCalledTimes(2);

    press(window, "ArrowLeft", { shiftKey: true });

    expect(onPrevious).toHaveBeenCalledTimes(2);

    options = { ...options, pannable: true };
    event = press(window, "ArrowLeft", { shiftKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(onPan).toHaveBeenCalledWith("left");

    press(window, "ArrowRight", { ctrlKey: true });

    expect(onPan).toHaveBeenCalledTimes(2);

    press(window, "ArrowRight", { metaKey: true });
    press(window, "ArrowUp", { shiftKey: true });

    expect(onPan).toHaveBeenCalledTimes(4);

    press(window, "ArrowLeft", { altKey: true, shiftKey: true });

    expect(onPan).toHaveBeenCalledTimes(4);

    event = press(window, "Home");

    expect(event.defaultPrevented).toBe(false);
    expect(onPreviewStart).toHaveBeenCalledTimes(1);

    event = press(window, "End");

    expect(event.defaultPrevented).toBe(true);
    expect(onPreviewEnd).toHaveBeenCalledTimes(1);

    options = {
      ...options,
      onPreviewEnd: undefined,
      onPreviewStart: undefined,
    };
    press(window, "Home");
    press(window, "End");

    press(window, "x", { ctrlKey: true });
    press(window, "x", { metaKey: true });
    const prevented = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Escape",
    });
    prevented.preventDefault();
    globalThis.dispatchEvent(prevented);

    expect(onClose).toHaveBeenCalledTimes(1);

    firstButton.focus();
    let tabEvent = press(firstButton, "Tab");

    expect(tabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(firstButton);

    firstButton.remove();
    tabEvent = press(window, "Tab");

    expect(tabEvent.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(overlay);

    options = {
      ...options,
      onPreviewEnd: () => true,
      onPreviewStart: () => false,
      overlayRef: { current: null },
      zoomed: false,
    };
    press(window, "Escape");

    expect(onClose).toHaveBeenCalledTimes(2);

    unmount();
    overlay.remove();
  });
});

const slideshowOptions = function slideshowOptions(): {
  readonly cancelMove: ReturnType<typeof vi.fn>;
  readonly currentIndex: number;
  readonly enabled: boolean;
  readonly failedPlateSources: Set<string>;
  readonly move: ReturnType<typeof vi.fn>;
  readonly note: ReturnType<typeof makeNote> | undefined;
  readonly notesLength: number;
  readonly onAdd: ReturnType<typeof vi.fn>;
  readonly onChangeIndex: ReturnType<typeof vi.fn>;
  readonly onClose: ReturnType<typeof vi.fn>;
  readonly onEdit: ReturnType<typeof vi.fn>;
  readonly onOpenPreview: ReturnType<typeof vi.fn>;
  readonly previewItems: readonly Readonly<{
    readonly kind: string;
    readonly thumb: string | undefined;
  }>[];
  readonly previewOpen: boolean;
  readonly readOnly: boolean;
  readonly screenRef: { current: LockedHTMLElement | null };
} {
  return {
    cancelMove: vi.fn(),
    currentIndex: 0,
    enabled: true,
    failedPlateSources: new Set<string>(),
    move: vi.fn(),
    note: makeNote({ id: 5 }),
    notesLength: 3,
    onAdd: vi.fn(),
    onChangeIndex: vi.fn(),
    onClose: vi.fn(),
    onEdit: vi.fn(),
    onOpenPreview: vi.fn(),
    previewItems: [
      { kind: "front", thumb: undefined },
      { kind: "back", thumb: "" },
      { kind: "front", thumb: "failed-thumb" },
      { kind: "front", thumb: "good-thumb" },
    ],
    previewOpen: false,
    readOnly: false,
    screenRef: { current: null },
  };
};

describe("slideshow keys", () => {
  test("handles escape, note actions, navigation, jumps, scrolling, preview open, and guards", () => {
    expect.hasAssertions();

    let options = slideshowOptions();
    const Harness = function Harness(): JSX.Element {
        useSlideshowKeys(() => options as unknown as SlideshowKeyOptions);
        return <div />;
      },
      { unmount } = render(() => <Harness />);
    flushStagedWrites();

    press(window, "Escape");

    expect(options.cancelMove).toHaveBeenCalledTimes(1);
    expect(options.onClose).toHaveBeenCalledTimes(1);

    press(window, "a");

    expect(options.onAdd).toHaveBeenCalledWith(5);

    press(window, "e");

    expect(options.onEdit).toHaveBeenCalledWith(5);

    options.onAdd.mockClear();
    options.onEdit.mockClear();
    options = { ...options, readOnly: true };
    press(window, "a");
    press(window, "e");

    expect(options.onAdd).not.toHaveBeenCalled();
    expect(options.onEdit).not.toHaveBeenCalled();

    options = { ...options, note: undefined, readOnly: false };
    press(window, "a");
    options = {
      ...options,
      note: makeNote({ id: 5 }),
      onAdd: vi.fn(),
      onEdit: vi.fn(),
    };
    options.onAdd.mockReturnValueOnce(undefined);
    press(window, "a");
    press(window, "e");
    options = { ...options, onAdd: undefined, onEdit: undefined } as never;
    press(window, "a");
    press(window, "e");
    options = {
      ...slideshowOptions(),
      currentIndex: 1,
      onAdd: undefined,
      onEdit: undefined,
    } as never;

    press(window, "ArrowRight");

    expect(options.move).toHaveBeenCalledWith(1);

    press(window, "ArrowLeft");

    expect(options.move).toHaveBeenCalledWith(-1);

    press(window, "ArrowRight", { ctrlKey: true });
    press(window, "ArrowRight", { altKey: true });
    press(window, "l", { shiftKey: true });
    press(window, "x", { ctrlKey: true });

    expect(options.move).toHaveBeenCalledTimes(2);

    press(window, "Home");

    expect(options.cancelMove).toHaveBeenCalledTimes(1);
    expect(options.onChangeIndex).toHaveBeenCalledWith(0);

    press(window, "End");

    expect(options.onChangeIndex).toHaveBeenCalledWith(2);

    options = { ...options, currentIndex: 0 };
    press(window, "Home");

    expect(options.cancelMove).toHaveBeenCalledTimes(2);

    options = { ...options, currentIndex: 2 };
    press(window, "End");

    expect(options.cancelMove).toHaveBeenCalledTimes(2);

    const screen = document.createElement("section"),
      scrollBy = vi.fn();
    Object.defineProperties(screen, {
      scrollHeight: {
        configurable: true,
        value: 400,
      },
      clientHeight: {
        configurable: true,
        value: 100,
      },
    });
    Reflect.set(screen, "scrollBy", scrollBy);
    options = {
      ...options,
      screenRef: { current: screen },
    };
    let event = press(window, "ArrowDown");

    expect(event.defaultPrevented).toBe(true);
    expect(scrollBy).toHaveBeenLastCalledWith({ top: 80 });

    event = press(window, "ArrowUp");

    expect(event.defaultPrevented).toBe(true);
    expect(scrollBy).toHaveBeenLastCalledWith({ top: -80 });

    options = {
      ...options,
      screenRef: { current: null },
    };
    event = press(window, "ArrowDown");

    expect(event.defaultPrevented).toBe(false);

    event = press(window, "Enter");

    expect(event.defaultPrevented).toBe(true);
    expect(options.cancelMove).toHaveBeenCalledTimes(3);
    expect(options.onOpenPreview).toHaveBeenCalledWith(5, "front");

    press(window, " ");

    expect(options.onOpenPreview).toHaveBeenCalledTimes(2);

    options = {
      ...options,
      failedPlateSources: new Set(["failed-thumb"]),
      previewItems: [{ kind: "front", thumb: "failed-thumb" }],
    };
    press(window, "Enter");

    expect(options.onOpenPreview).toHaveBeenCalledTimes(2);

    options = {
      ...options,
      failedPlateSources: new Set(),
      onOpenPreview: undefined,
      previewItems: [{ kind: "front", thumb: "good-thumb" }],
    } as never;
    press(window, "Enter");
    options = {
      ...options,
      note: undefined,
      onOpenPreview: vi.fn(),
    };
    press(window, "Enter");

    const button = document.createElement("button");
    document.body.append(button);
    options = { ...options, note: makeNote({ id: 5 }) };
    press(button, "Enter");

    expect(options.onOpenPreview).not.toHaveBeenCalled();

    button.remove();
    options = { ...options, previewOpen: true };
    press(window, "ArrowRight");

    expect(options.move).toHaveBeenCalledTimes(2);

    options = { ...options, enabled: false, previewOpen: false };
    press(window, "ArrowRight");

    expect(options.move).toHaveBeenCalledTimes(2);

    options = { ...options, enabled: true };
    const input = document.createElement("input");
    document.body.append(input);
    press(input, "ArrowRight");

    expect(options.move).toHaveBeenCalledTimes(2);

    input.remove();

    const prevented = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Escape",
    });
    prevented.preventDefault();
    globalThis.dispatchEvent(prevented);

    expect(options.onClose).toHaveBeenCalledTimes(0);

    const overlay = document.createElement("section"),
      tabButton = document.createElement("button");
    overlay.tabIndex = -1;
    overlay.append(tabButton);
    document.body.append(overlay);
    tabButton.focus();
    options = {
      ...options,
      screenRef: { current: overlay },
    };
    press(tabButton, "Tab");

    expect(document.activeElement).toBe(tabButton);

    tabButton.remove();
    press(window, "Tab");

    expect(document.activeElement).toBe(overlay);

    unmount();
    overlay.remove();
  });
});
