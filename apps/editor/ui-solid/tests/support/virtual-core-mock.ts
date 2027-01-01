import { vi } from "vitest";

interface FakeVirtualizerOptions {
  readonly initialMeasurementsCache?: readonly { readonly index: number }[];
  readonly observeElementRect?: (
    instance: {
      readonly scrollElement?: unknown;
      readonly targetWindow?: unknown;
    },
    callback: (rect: {
      readonly height: number;
      readonly width: number;
    }) => void,
  ) => (() => void) | undefined;
  readonly onChange?: (instance: unknown, isSync: boolean) => void;
  readonly [key: string]: unknown;
}

interface FakeVirtualizerInstance {
  readonly _willUpdate: () => void;
  readonly getTotalSize: () => number;
  readonly getVirtualItems: () => { readonly index: number }[];
  readonly measureElement: (node: unknown) => void;
  readonly options: FakeVirtualizerOptions;
  readonly scrollToIndex: (index: number, options?: unknown) => void;
  readonly scrollToOffset: (offset: number, options?: unknown) => void;
  readonly setOptions: (options: FakeVirtualizerOptions) => void;
}

const DEFAULT_TOTAL_SIZE = 123,
  VIRTUAL_ITEM_INDEX = 7,
  getVirtualItems = function getVirtualItems(): {
    readonly index: number;
  }[] {
    return [{ index: VIRTUAL_ITEM_INDEX }];
  },
  captured = {
    didMountCleanup: vi.fn<() => void>(),
    instances: [] as FakeVirtualizerInstance[],
  },
  FakeVirtualizer = class FakeVirtualizer {
    public options: FakeVirtualizerOptions;
    public setOptions = vi.fn<(options: FakeVirtualizerOptions) => void>(
      (options) => {
        this.options = options;
      },
    );
    public _willUpdate = vi.fn<() => void>();
    public _didMount = vi.fn<() => () => void>(() => captured.didMountCleanup);
    public getTotalSize = vi.fn<() => number>(() => DEFAULT_TOTAL_SIZE);
    public getVirtualItems = vi.fn<typeof getVirtualItems>(getVirtualItems);
    public measureElement = vi.fn<(node: unknown) => void>();
    public scrollToIndex = vi.fn<(index: number, options?: unknown) => void>();
    public scrollToOffset =
      vi.fn<(offset: number, options?: unknown) => void>();
    public constructor(options: FakeVirtualizerOptions) {
      this.options = options;
      captured.instances.push(this);
    }
  },
  virtualCoreMock = {
    FakeVirtualizer,
    captured,
    elementScroll: vi.fn(),
    observeElementOffset: vi.fn(),
    observeElementRect: vi.fn(),
  };

export default virtualCoreMock;
