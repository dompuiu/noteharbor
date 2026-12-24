import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import useArchiveImport from "../../src/lib/use-archive-import";
import useArchiveImportSupport from "./use-archive-import.support";

const {
    dragEvent,
    focusAndBlurZone,
    nestedDragLeave,
    options,
    setupTest,
    zipFile,
  } = useArchiveImportSupport,
  dragIntoZone = function dragIntoZone(
    view: Parameters<typeof focusAndBlurZone>[0],
  ): void {
    act(() => {
      view.current.dropHandlers.onDragEnter(dragEvent([]));
    });

    expect(view.current.archiveDropActive).toBe(true);
  },
  dragOverZone = function dragOverZone(
    view: Parameters<typeof focusAndBlurZone>[0],
  ): void {
    act(() => {
      view.current.dropHandlers.onDragOver(dragEvent([]));
    });

    expect(view.current.archiveDropActive).toBe(true);
  },
  dragOutOfZone = function dragOutOfZone(
    view: Parameters<typeof focusAndBlurZone>[0],
  ): void {
    act(() => {
      view.current.dropHandlers.onDragLeave(dragEvent([]));
    });

    expect(view.current.archiveDropActive).toBe(false);
  },
  registerHighlightTest = function registerHighlightTest(): void {
    test("highlights while a drag is over the zone and stops on leave", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => useArchiveImport(options()));

        dragIntoZone(result);
        focusAndBlurZone(result);
        dragOverZone(result);
        nestedDragLeave(result);
        dragOutOfZone(result);
      });
    });
  },
  registerFirstFileTest = function registerFirstFileTest(): void {
    test("takes the first archive in a drop and ignores other files", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() => useArchiveImport(options())),
          archive = zipFile();

        act(() => {
          result.current.dropHandlers.onDrop(
            dragEvent([new File(["x"], "photo.png"), archive]),
          );
        });

        expect(result.current.archiveSource).toBe(archive);
        expect(result.current.archiveDropActive).toBe(false);
      });
    });
  },
  registerBusyDropTest = function registerBusyDropTest(): void {
    test("ignores a drop while the server is busy", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = renderHook(() =>
          useArchiveImport(options({ isBusy: true })),
        );

        act(() => {
          result.current.dropHandlers.onDrop(dragEvent([zipFile()]));
        });

        expect(result.current.archiveSource).toBeUndefined();
      });
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      importArchive: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/notes-table-state", () => {
  const returnValue = {
    default: {
      clearAllTableStates: vi.fn(),
    },
  };
  return returnValue;
});

describe("useArchiveImport drop zone", () => {
  registerHighlightTest();
  registerFirstFileTest();
  registerBusyDropTest();
});
