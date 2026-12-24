import { describe, expect, test } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import useNoteImagesTestHelpersModule from "./use-note-images-test-helpers";

const {
  setupTest,
  testClearScrapedImages,
  testPreviewNavigation,
  testRemovePreviewedImage,
  testResetDraftImages,
  testSlotEdits,
} = useNoteImagesTestHelpersModule;

describe("useNoteImages previews", () => {
  test("clears scraped images only when present", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, testClearScrapedImages);
  });

  test("shows, moves, and selects image preview pages", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, testPreviewNavigation);
  });

  test("removing the previewed image clears the preview key", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, testRemovePreviewedImage);
  });
});

describe("useNoteImages slot edits", () => {
  test("ignores invalid files and tracks thumbnail uploads and deletes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, testSlotEdits);
  });

  test("resets every draft image field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, testResetDraftImages);
  });
});
