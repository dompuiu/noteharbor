/* oxlint-disable eslint/sort-imports -- The use-showcase-preview presentation test suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "../support/solid-act";
import { waitFor } from "../support/solid-testing-library";
import { describe, expect, test } from "vitest";
import previewSupportModule from "./use-showcase-preview.support";

const {
    SECOND_NOTE_NODE_ID,
    UNKNOWN_NODE_ID,
    closePresentationAfterAdvance,
    presentationStep,
    setup,
  } = previewSupportModule,
  verifyPresentationOpenSteps = function verifyPresentationOpenSteps(
    result: Parameters<typeof presentationStep>[0],
  ): void {
    presentationStep(
      result,
      (preview) => {
        preview.openPresentation(SECOND_NOTE_NODE_ID);
      },
      1,
    );
    presentationStep(
      result,
      (preview) => {
        preview.changePresentIndex((index) => index + 1);
      },
      2,
    );
  },
  verifyPresentationCloseSteps = function verifyPresentationCloseSteps(
    result: Parameters<typeof presentationStep>[0],
  ): void {
    presentationStep(
      result,
      (preview) => {
        preview.changePresentIndex(0);
      },
      0,
    );
    presentationStep(
      result,
      (preview) => {
        preview.openPresentation(UNKNOWN_NODE_ID);
      },
      0,
    );
  },
  verifyOpensPagesAndClosesPresentationOver =
    function verifyOpensPagesAndClosesPresentationOver(): void {
      const { result } = setup();

      expect(result.current.preview.presentationNotes).toHaveLength(2);

      verifyPresentationOpenSteps(result);
      verifyPresentationCloseSteps(result);
      closePresentationAfterAdvance(result);
    };

describe("useShowcasePreview presentation 1", () => {
  test("opens, pages, and closes presentation over owned notes", () => {
    expect.hasAssertions();

    verifyOpensPagesAndClosesPresentationOver();
  });

  test("does not open presentation when the tree has no notes", () => {
    expect.hasAssertions();

    const { result } = setup({ nodes: [] });
    act(() => {
      result.current.preview.openPresentation(1);
    });

    expect(result.current.preview.presentIndex).toBeUndefined();
  });
});

describe("useShowcasePreview presentation 2", () => {
  test("clamps a functional presentation update from a closed state", () => {
    expect.hasAssertions();

    const { result } = setup();
    act(() => {
      result.current.preview.changePresentIndex((index) => index + 2);
    });

    expect(result.current.preview.presentIndex).toBe(2);
  });
});

describe("useShowcasePreview stale links 1", () => {
  test("drops an unresolvable preview parameter while keeping other params", async () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/showcases/1?node=5&preview=999:front&extra=1",
    });

    await waitFor(() => {
      expect(result.current.location.search).toBe("?node=5&extra=1");
    });
  });
});

describe("useShowcasePreview stale links 2", () => {
  test("drops a malformed preview parameter too", async () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/showcases/1?preview=bad" });

    await waitFor(() => {
      expect(result.current.location.search).toBe("");
    });
  });
});
