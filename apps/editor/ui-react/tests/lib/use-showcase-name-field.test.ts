import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import fixturesModule from "../support/fixtures";
import useShowcaseNameField from "../../src/lib/use-showcase-name-field";

const { makeShowcase } = fixturesModule,
  startRenameWithDraft = function startRenameWithDraft(
    result: { current: ReturnType<typeof useShowcaseNameField> },
    draft: string,
  ): void {
    act(() => result.current.startRename());
    act(() => result.current.setNameDraft(draft));
  },
  beginPendingSubmit = function beginPendingSubmit(result: {
    current: ReturnType<typeof useShowcaseNameField>;
  }): Promise<void> {
    let submit!: Promise<void>;
    act(() => {
      submit = result.current.submitRename({
        preventDefault: vi.fn(),
      } as never);
    });
    return submit;
  },
  expectRenameFailure = function expectRenameFailure(result: {
    current: ReturnType<typeof useShowcaseNameField>;
  }): void {
    expect(result.current.nameError).toBe("rename failed");
    expect(result.current.savingName).toBe(false);
  },
  finishBlockedRenameSave = async function finishBlockedRenameSave(
    result: { current: ReturnType<typeof useShowcaseNameField> },
    getRejectRename: () => (error: unknown) => void,
  ): Promise<void> {
    const submit = beginPendingSubmit(result);

    expect(result.current.savingName).toBe(true);

    act(() => result.current.cancelRename());

    expect(result.current.renamingName).toBe(true);

    await act(async () => {
      getRejectRename()(new Error("rename failed"));
      await submit;
    });

    expectRenameFailure(result);
  },
  setup = function setup(overrides: Record<string, unknown> = {}) {
    const options = {
        renameShowcase: vi.fn(async (id: number, name: string) =>
          makeShowcase({ id, name }),
        ),
        showcase: makeShowcase({ id: 1, name: "Summer" }),
        showcaseName: "Summer",
        ...overrides,
      },
      { result } = renderHook(() => useShowcaseNameField(options as never));
    return { options, result };
  };

describe("useShowcaseNameField guards and failures", () => {
  test("ignores rename start and submit without a showcase", async () => {
    expect.hasAssertions();

    const { result, options } = setup({ showcase: undefined });

    act(() => result.current.startRename());

    expect(result.current.renamingName).toBe(false);

    await act(async () => {
      await result.current.submitRename({
        preventDefault: vi.fn(),
      } as never);
    });

    expect(options.renameShowcase).not.toHaveBeenCalled();
  });

  test("requires a non-blank name", async () => {
    expect.hasAssertions();

    const { result, options } = setup();
    act(() => result.current.startRename());
    act(() => result.current.setNameDraft("  "));

    await act(async () => {
      await result.current.submitRename({
        preventDefault: vi.fn(),
      } as never);
    });

    expect(result.current.nameError).toBe("A showcase name is required.");
    expect(options.renameShowcase).not.toHaveBeenCalled();
  });

  test("reports rename failures and blocks cancel while saving", async () => {
    expect.hasAssertions();

    let rejectRename!: (error: unknown) => void;
    const rename = vi.fn(() => {
        const returnValue = new Promise((_, reject) => {
          rejectRename = reject;
        });
        return returnValue;
      }),
      { result } = setup({ renameShowcase: rename });

    startRenameWithDraft(result, "Winter");
    await finishBlockedRenameSave(result, () => rejectRename);
  });

  test("cancels an unchanged rename", async () => {
    expect.hasAssertions();

    const { result, options } = setup();
    act(() => result.current.startRename());
    await act(async () => {
      await result.current.submitRename({
        preventDefault: vi.fn(),
      } as never);
    });

    expect(options.renameShowcase).not.toHaveBeenCalled();
    expect(result.current.renamingName).toBe(false);
  });
});
