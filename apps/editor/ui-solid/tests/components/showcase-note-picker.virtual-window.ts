import { createMemo } from "solid-js";

interface VirtualWindow {
  end: number;
  scrollToIndex:
    | ((index: number, options?: { readonly align?: string }) => void)
    | undefined;
  start: number;
}

interface VirtualItem {
  readonly end: number;
  readonly index: number;
  readonly key: number;
  readonly size: number;
  readonly start: number;
}

interface Virtualizer {
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => VirtualItem[];
  readonly measureElement: () => void;
  readonly scrollToIndex: (
    arguments__0: number,
    arguments__1?: { readonly align?: string },
  ) => void;
  readonly scrollToOffset: () => void;
}

interface VirtualizerArguments {
  readonly count: number;
}

const ROW_HEIGHT = 64,
  LARGE_LIST_SIZE = 50,
  FIRST_LARGE_NOTE_ID = 100,
  VISIBLE_ROW_COUNT = 10,
  SELECTION_TEST_NOTE_ID = 200,
  PREVIEW_ROW_COUNT = 3,
  virtualWindow: VirtualWindow = {
    end: VISIBLE_ROW_COUNT,
    scrollToIndex: undefined,
    start: 0,
  },
  makeVirtualItem = function makeVirtualItem(index: number): VirtualItem {
    return {
      end: (index + 1) * ROW_HEIGHT,
      index,
      key: index,
      size: ROW_HEIGHT,
      start: index * ROW_HEIGHT,
    };
  },
  makeVirtualItemAt = function makeVirtualItemAt(
    _value: unknown,
    index: number,
  ): VirtualItem {
    return makeVirtualItem(index);
  },
  isInVirtualWindow = function isInVirtualWindow(item: {
    readonly index: number;
  }): boolean {
    return item.index >= virtualWindow.start && item.index < virtualWindow.end;
  },
  makeVirtualItems = function makeVirtualItems(count: number): VirtualItem[] {
    return Array.from({ length: count }, makeVirtualItemAt).filter((item) =>
      isInVirtualWindow(item),
    );
  },
  scrollToIndex = function scrollToIndex(
    ...arguments_: readonly [number, { readonly align?: string }?]
  ): void {
    virtualWindow.scrollToIndex?.(...arguments_);
  },
  virtualizer = function virtualizer(
    input: VirtualizerArguments | (() => VirtualizerArguments),
  ): Virtualizer {
    const count = createMemo((): number => {
        if (typeof input === "function") {
          return input().count;
        }
        return input.count;
      }),
      returnValue = {
        getTotalSize: (): number => count() * ROW_HEIGHT,
        getVirtualItems: (): VirtualItem[] => makeVirtualItems(count()),
        measureElement: (): void => undefined,
        scrollToIndex,
        scrollToOffset: (): void => undefined,
      };
    return returnValue;
  },
  pickerVirtualWindow = {
    FIRST_LARGE_NOTE_ID,
    LARGE_LIST_SIZE,
    PREVIEW_ROW_COUNT,
    ROW_HEIGHT,
    SELECTION_TEST_NOTE_ID,
    VISIBLE_ROW_COUNT,
    virtualWindow,
    virtualizer,
  };

export default pickerVirtualWindow;
