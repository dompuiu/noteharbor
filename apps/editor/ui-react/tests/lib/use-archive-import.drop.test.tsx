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
} = useArchiveImportSupport;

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
  test("highlights while a drag is over the zone and stops on leave", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() => useArchiveImport(options()));

      act(() => {
        result.current.dropHandlers.onDragEnter(dragEvent([]));
      });

      expect(result.current.archiveDropActive).toBe(true);

      focusAndBlurZone(result);

      act(() => {
        result.current.dropHandlers.onDragOver(dragEvent([]));
      });

      expect(result.current.archiveDropActive).toBe(true);

      nestedDragLeave(result);

      act(() => {
        result.current.dropHandlers.onDragLeave(dragEvent([]));
      });

      expect(result.current.archiveDropActive).toBe(false);
    });
  });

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
});
