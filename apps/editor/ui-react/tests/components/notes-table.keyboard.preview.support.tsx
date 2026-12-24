import { expect, onTestFinished, vi } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import coreSupportModule from "./notes-table.keyboard.support";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import stubImageDecode from "../support/image-decode";
import tableSupportModule from "./notes-table.keyboard.table.support";

const { makeImage } = fixturesModule,
  { getNotes } = apiModule,
  { requireElement } = coreSupportModule,
  { currentHash, notePayload, renderTable, rowWithText } = tableSupportModule,
  previewImageNote = notePayload(1, "AAAA", [
    makeImage({
      localPath: "/api/notes/1/front",
      type: "front",
      variant: "full",
    }),
    makeImage({
      localPath: "/api/notes/1/back",
      type: "back",
      variant: "full",
    }),
  ]),
  stubImageDecodeForTest = function stubImageDecodeForTest(): void {
    const restoreDecode = stubImageDecode();
    onTestFinished(restoreDecode);
  },
  panImageWithKeys = async function panImageWithKeys(
    user: UserEvent,
    image: LockedHTMLImageElement,
    steps: readonly (readonly [string, string])[],
  ): Promise<void> {
    for (const [key, transform] of steps) {
      // eslint-disable-next-line eslint/no-await-in-loop -- Each key press must land before its transform check.
      await user.keyboard(key);

      expect(image.style.transform).toBe(transform);
    }
  },
  waitForFullImage = async function waitForFullImage(
    overlay: LockedElement,
  ): Promise<LockedHTMLImageElement> {
    const image = await waitFor(() => {
      const full = overlay.querySelector<HTMLImageElement>(
        ".image-popover-full",
      );

      expect(full).not.toBeNull();

      return requireElement(full, "full image");
    });
    return image;
  },
  defineNaturalImageSize = function defineNaturalImageSize(
    image: LockedHTMLImageElement,
  ): void {
    Object.defineProperties(image, {
      naturalHeight: {
        configurable: true,
        value: 800,
      },
      naturalWidth: {
        configurable: true,
        value: 1200,
      },
    });
  },
  loadZoomedImage = async function loadZoomedImage(
    overlay: LockedElement,
  ): Promise<LockedHTMLImageElement> {
    const image = await waitForFullImage(overlay);
    defineNaturalImageSize(image);
    fireEvent.load(domTypeGuards.requireElement(image));
    fireEvent.doubleClick(domTypeGuards.requireElement(image));
    return image;
  },
  openFirstRowPreview = async function openFirstRowPreview(
    user: UserEvent,
  ): Promise<void> {
    renderTable();
    await user.click(await rowWithText("AAAA"));
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1/preview/front");
    });
  },
  openZoomedPreviewImage = async function openZoomedPreviewImage(
    user: UserEvent,
  ): Promise<LockedHTMLImageElement> {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [previewImageNote, notePayload(2, "BBBB")],
    });
    await openFirstRowPreview(user);
    const overlay = requireElement(
      document.querySelector(".image-popover-overlay"),
      "image popover overlay",
    );
    return loadZoomedImage(overlay);
  },
  previewSupportModule = {
    loadZoomedImage,
    openZoomedPreviewImage,
    panImageWithKeys,
    stubImageDecodeForTest,
  };

export default previewSupportModule;
