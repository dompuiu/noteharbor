/* oxlint-disable eslint/func-name-matching, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/one-var, eslint/sort-imports, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/promise-function-async, typescript/require-await, unicorn/consistent-function-scoping, unicorn/no-useless-undefined, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name, vitest/max-expects, vitest/padding-around-all -- Focused screen model coverage tests mock the base and downstream hooks to exercise adapter getters and delete flows. */
import act from "./support/solid-act";
import { describe, expect, test, vi } from "vitest";
import { renderHook } from "./support/solid-testing-library";
import fixturesModule from "./support/fixtures";
import useShowcaseScreenModel from "../src/components/showcase-screen-hooks-work";

const captured = vi.hoisted(() => ({
  actions: undefined as unknown,
  base: undefined as unknown,
  dnd: undefined as unknown,
  noteEditor: undefined as unknown,
  preview: undefined as unknown,
  shortcuts: undefined as unknown,
}));

vi.mock("../src/components/showcase-screen-hooks-base", () => ({
  default: function useShowcaseScreenBaseMock(): unknown {
    return captured.base;
  },
}));

vi.mock("../src/lib/showcase-actions-model", () => ({
  default: function useShowcaseActionsMock(options: unknown): unknown {
    captured.actions = options;
    return {};
  },
}));

vi.mock("../src/lib/showcase-note-editor-model", () => ({
  default: function useShowcaseNoteEditorMock(options: unknown): unknown {
    captured.noteEditor = options;
    return { editingNote: undefined };
  },
}));

vi.mock("../src/lib/use-showcase-preview", () => ({
  default: function useShowcasePreviewMock(options: unknown): unknown {
    captured.preview = options;
    return { presentIndex: undefined, previewOpen: false };
  },
}));

vi.mock("../src/lib/use-showcase-shortcuts", () => ({
  default: function useShowcaseShortcutsMock(options: unknown): unknown {
    captured.shortcuts = options;
    return { focusCardAt: vi.fn<() => void>() };
  },
}));

vi.mock("../src/lib/use-showcase-dnd", () => ({
  default: function useShowcaseDndMock(options: unknown): unknown {
    captured.dnd = options;
    return {};
  },
}));

interface BaseOptions {
  readonly confirm?: () => Promise<boolean>;
  readonly deleteShowcase?: () => Promise<{
    readonly nextShowcaseId?: number | undefined;
  }>;
  readonly isDeleting?: boolean;
  readonly readShowcase?: () =>
    | ReturnType<typeof fixturesModule.makeShowcase>
    | undefined;
}

const makeBase = function makeBase(options: BaseOptions = {}): {
  readonly base: never;
  readonly spies: {
    readonly confirm: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
    readonly deleteShowcase: ReturnType<
      typeof vi.fn<
        () => Promise<{ readonly nextShowcaseId?: number | undefined }>
      >
    >;
    readonly reportActionError: ReturnType<
      typeof vi.fn<(error: unknown, fallback: string) => void>
    >;
    readonly setDeleting: ReturnType<typeof vi.fn<(deleting: boolean) => void>>;
    readonly setNameError: ReturnType<typeof vi.fn<(message: string) => void>>;
    readonly setShowShortcutsHelp: ReturnType<
      typeof vi.fn<(show: boolean) => void>
    >;
  };
} {
  const showcase = fixturesModule.makeShowcase({ id: 1, name: "Summer" }),
    confirm = vi.fn<() => Promise<boolean>>(
      options.confirm ?? (async () => true),
    ),
    deleteShowcase = vi.fn<
      () => Promise<{ readonly nextShowcaseId?: number | undefined }>
    >(options.deleteShowcase ?? (async () => ({ nextShowcaseId: 2 }))),
    reportActionError = vi.fn<(error: unknown, fallback: string) => void>(),
    setDeleting = vi.fn<(isDeleting: boolean) => void>(),
    setNameError = vi.fn<(message: string) => void>(),
    setShowShortcutsHelp = vi.fn<(isShow: boolean) => void>(),
    readShowcase = options.readShowcase ?? (() => showcase),
    isDeleting = options.isDeleting ?? false,
    base = {
      deleteState: {
        get deleting(): boolean {
          return isDeleting;
        },
        setDeleting,
      },
      dialogs: {
        addTarget: undefined,
        editShellId: undefined,
        nameDialog: undefined,
        replaceNodeId: undefined,
        siblingTrayNodeId: undefined,
      },
      identity: {
        navigate: vi.fn(),
        get showcase():
          | ReturnType<typeof fixturesModule.makeShowcase>
          | undefined {
          return readShowcase();
        },
        showcaseId: 1,
        showcaseName: "Summer",
      },
      layout: {
        setShowShortcutsHelp,
        showShortcutsHelp: false,
      },
      libraries: {
        confirm,
        confirmOpen: false,
        deleteShowcase,
        showcases: [showcase],
      },
      name: { setNameError },
      tree: { reportActionError },
      view: {},
    } as unknown as never;

  captured.base = base;

  return {
    base,
    spies: {
      confirm,
      deleteShowcase,
      reportActionError,
      setDeleting,
      setNameError,
      setShowShortcutsHelp,
    },
  };
};

describe("showcase coverage screen model: adapters", () => {
  test("forwards confirm, action errors, and the shortcuts help handler", () => {
    expect.hasAssertions();

    const { spies } = makeBase();
    const { result } = renderHook(() => useShowcaseScreenModel()),
      noteEditorOptions = captured.noteEditor as {
        readonly confirm: () => Promise<boolean>;
        readonly reportActionError: (error: unknown, fallback: string) => void;
      },
      shortcutOptions = captured.shortcuts as {
        readonly onShowHelp: () => () => void;
      };

    expect(result.current.handleDelete).toBeTypeOf("function");
    expect(noteEditorOptions.confirm).toBe(spies.confirm);
    expect(noteEditorOptions.reportActionError).toBe(spies.reportActionError);

    const showHelp = shortcutOptions.onShowHelp;
    expect(showHelp).toBeTypeOf("function");
    showHelp();

    expect(spies.setShowShortcutsHelp).toHaveBeenCalledWith(true);
  });
});

describe("showcase coverage screen model: delete flows", () => {
  test("stops when the showcase disappears after confirmation", async () => {
    expect.hasAssertions();

    const showcase = fixturesModule.makeShowcase({ id: 1, name: "Summer" });
    let currentShowcase: typeof showcase | undefined = showcase;
    const confirm = vi.fn<() => Promise<boolean>>(async () => {
        currentShowcase = undefined;
        return true;
      }),
      { spies } = makeBase({
        confirm,
        readShowcase: () => currentShowcase,
      });

    const { result } = renderHook(() => useShowcaseScreenModel());
    await act(async () => {
      await result.current.handleDelete();
    });

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(spies.deleteShowcase).not.toHaveBeenCalled();
    expect(spies.setDeleting).toHaveBeenCalledWith(true);
  });

  test("reports delete failures and clears the deleting flag", async () => {
    expect.hasAssertions();

    const { spies } = makeBase({
      deleteShowcase: async () => {
        throw new Error("Server down");
      },
    });
    const { result } = renderHook(() => useShowcaseScreenModel());
    await act(async () => {
      await result.current.handleDelete();
    });

    expect(spies.deleteShowcase).toHaveBeenCalledWith(1);
    expect(spies.setNameError).toHaveBeenCalledWith("Server down");
    expect(spies.setDeleting).toHaveBeenLastCalledWith(false);
  });

  test("ignores delete while another delete is already running", async () => {
    expect.hasAssertions();

    const { spies } = makeBase({ isDeleting: true });
    const { result } = renderHook(() => useShowcaseScreenModel());
    await act(async () => {
      await result.current.handleDelete();
    });

    expect(spies.confirm).not.toHaveBeenCalled();
    expect(spies.deleteShowcase).not.toHaveBeenCalled();
  });

  test("ignores delete when no showcase is loaded", async () => {
    expect.hasAssertions();

    const { spies } = makeBase({ readShowcase: () => undefined });
    const { result } = renderHook(() => useShowcaseScreenModel());
    await act(async () => {
      await result.current.handleDelete();
    });

    expect(spies.confirm).not.toHaveBeenCalled();
    expect(spies.setDeleting).not.toHaveBeenCalled();
  });
});
