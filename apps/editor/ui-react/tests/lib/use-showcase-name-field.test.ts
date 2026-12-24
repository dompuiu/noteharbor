import type { Dispatch, SetStateAction } from "react";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useShowcaseNameField from "../../src/lib/use-showcase-name-field";

interface RenameResult {
  readonly current: {
    readonly cancelRename: () => void;
    readonly nameError: string;
    readonly renamingName: boolean;
    readonly savingName: boolean;
    readonly setNameDraft: Dispatch<SetStateAction<string>>;
    readonly startRename: () => void;
    readonly submitRename: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => Promise<void>;
  };
}

interface NameFieldOptions {
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
}

interface NameFieldResult {
  current: {
    cancelRename: () => void;
    nameDraft: string;
    nameError: string;
    nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
    nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    renamingName: boolean;
    savingName: boolean;
    setNameDraft: Dispatch<SetStateAction<string>>;
    setNameError: Dispatch<SetStateAction<string>>;
    startRename: () => void;
    submitRename: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => Promise<void>;
  };
}

interface NameFieldSetup {
  options: NameFieldOptions;
  result: NameFieldResult;
}

const { makeShowcase } = fixturesModule,
  requirePendingReject = function requirePendingReject(pending: {
    readonly reject?: (error: unknown) => void;
  }): (error: unknown) => void {
    const handler = pending.reject;
    if (handler === undefined) {
      throw new TypeError("Expected rename rejection handler");
    }
    return handler;
  },
  isLockedFormEvent = function isLockedFormEvent(
    value: unknown,
  ): value is LockedReactFormEvent<LockedHTMLFormElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "preventDefault" in value &&
      typeof value.preventDefault === "function"
    );
  },
  makeSubmitEvent =
    function makeSubmitEvent(): LockedReactFormEvent<LockedHTMLFormElement> {
      const event = { preventDefault: vi.fn() };
      if (!isLockedFormEvent(event)) {
        throw new TypeError("Expected a form event");
      }
      return event;
    },
  startRenameWithDraft = function startRenameWithDraft(
    result: RenameResult,
    draft: string,
  ): void {
    act(() => {
      result.current.startRename();
    });
    act(() => {
      result.current.setNameDraft(draft);
    });
  },
  beginPendingSubmit = async function beginPendingSubmit(
    result: RenameResult,
  ): Promise<void> {
    const submits: Promise<void>[] = [];
    act(() => {
      submits.push(result.current.submitRename(makeSubmitEvent()));
    });
    {
      const submit = submits.at(0);
      if (submit === undefined) {
        throw new TypeError("Expected rename submission to start");
      }
      return submit;
    }
  },
  expectRenameFailure = function expectRenameFailure(
    result: RenameResult,
  ): void {
    expect(result.current.nameError).toBe("rename failed");
    expect(result.current.savingName).toBe(false);
  },
  cancelRenameWhileSaving = function cancelRenameWhileSaving(
    result: RenameResult,
  ): void {
    act(() => {
      result.current.cancelRename();
    });
  },
  finishBlockedRenameSave = async function finishBlockedRenameSave(
    result: RenameResult,
    getRejectRename: () => (error: unknown) => void,
  ): Promise<void> {
    const submit = beginPendingSubmit(result);

    expect(result.current.savingName).toBe(true);

    cancelRenameWhileSaving(result);

    expect(result.current.renamingName).toBe(true);

    await act(async () => {
      getRejectRename()(new Error("rename failed"));
      await submit;
    });

    expectRenameFailure(result);
  },
  setup = function setup(
    overrides: Readonly<
      Partial<Parameters<typeof useShowcaseNameField>[0]>
    > = {},
  ): NameFieldSetup {
    const options = {
        renameShowcase: vi.fn(async (id: number, name: string) => {
          await Promise.resolve();
          return makeShowcase({ id, name });
        }),
        showcase: makeShowcase({ id: 1, name: "Summer" }),
        showcaseName: "Summer",
        ...overrides,
      },
      { result } = renderHook(() => useShowcaseNameField(options));
    return { options, result };
  },
  registerNoShowcaseTest = function registerNoShowcaseTest(): void {
    test("ignores rename start and submit without a showcase", async () => {
      expect.hasAssertions();

      const { result, options } = setup({ showcase: undefined });

      act(() => {
        result.current.startRename();
      });

      expect(result.current.renamingName).toBe(false);

      await act(async () => {
        await result.current.submitRename(makeSubmitEvent());
      });

      expect(options.renameShowcase).not.toHaveBeenCalled();
    });
  },
  registerBlankNameTest = function registerBlankNameTest(): void {
    test("requires a non-blank name", async () => {
      expect.hasAssertions();

      const { result, options } = setup();
      act(() => {
        result.current.startRename();
      });
      act(() => {
        result.current.setNameDraft("  ");
      });

      await act(async () => {
        await result.current.submitRename(makeSubmitEvent());
      });

      expect(result.current.nameError).toBe("A showcase name is required.");
      expect(options.renameShowcase).not.toHaveBeenCalled();
    });
  },
  registerFailureTest = function registerFailureTest(): void {
    test("reports rename failures and blocks cancel while saving", async () => {
      expect.hasAssertions();

      const pending: { reject?: (error: unknown) => void } = {},
        rename = vi.fn(async (): Promise<DomainTypes.Showcase> => {
          const returnValue = new Promise<DomainTypes.Showcase>((_, reject) => {
            pending.reject = reject;
          });
          return returnValue;
        }),
        { result } = setup({ renameShowcase: rename });

      startRenameWithDraft(result, "Winter");
      await finishBlockedRenameSave(result, () =>
        requirePendingReject(pending),
      );
    });
  },
  registerUnchangedTest = function registerUnchangedTest(): void {
    test("cancels an unchanged rename", async () => {
      expect.hasAssertions();

      const { result, options } = setup();
      act(() => {
        result.current.startRename();
      });
      await act(async () => {
        await result.current.submitRename(makeSubmitEvent());
      });

      expect(options.renameShowcase).not.toHaveBeenCalled();
      expect(result.current.renamingName).toBe(false);
    });
  };

describe("useShowcaseNameField guards and failures", () => {
  registerNoShowcaseTest();
  registerBlankNameTest();
  registerFailureTest();
  registerUnchangedTest();
});
