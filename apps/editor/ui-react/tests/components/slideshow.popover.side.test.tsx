import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import imagePopoverSideSupport from "./image-popover.side.support";
import imagePopoverSupport from "./image-popover.support";
import runWithSetupModule from "../support/run-with-setup";

const {
    FRONT_1,
    finishDecode,
    fullImage,
    optionalFullImage,
    popover,
    setupTest,
    thumbImage,
  } = imagePopoverSupport,
  {
    exerciseDialogAnnouncements,
    exerciseMissingSideState,
    exerciseSideToggle,
    expectMissingPlateControls,
    expectMissingPlateStatus,
  } = imagePopoverSideSupport,
  renderMissingBack = function renderMissingBack(
    onEdit: () => void,
    onSelectSide: () => void,
  ): void {
    render(
      popover({
        availableSides: ["front"],
        onEdit,
        onSelectSide,
        side: "back",
        src: undefined,
        thumb: undefined,
      }),
    );
  },
  renderMissingBackWithoutEditor = function renderMissingBackWithoutEditor(
    onSelectSide: () => void,
  ): void {
    render(
      popover({
        availableSides: ["front"],
        onSelectSide,
        side: "back",
        src: undefined,
        thumb: undefined,
      }),
    );
  },
  dialogAnnouncementsScenario =
    async function dialogAnnouncementsScenario(): Promise<void> {
      const { rerender } = render(popover());
      await finishDecode(FRONT_1);
      await exerciseDialogAnnouncements(rerender);
    },
  collectionNameScenario = function collectionNameScenario(): void {
    render(popover({ collectionName: "Vault" }));

    const dialog = screen.getByRole("dialog", { name: "1 leu - 100" }),
      collection = dialog.querySelector(".image-popover-collection-name");

    expect(collection).toHaveTextContent("Vault");
    expect(
      dialog.querySelector('.image-popover-announcer[role="status"]'),
    ).toHaveTextContent("1 leu - 100, Vault, Front, image 1 of 3");
  },
  noCollectionScenario = function noCollectionScenario(): void {
    render(popover({ collectionName: "  " }));

    expect(document.querySelector(".image-popover-collection-name")).toBeNull();
    expect(
      document.querySelector('.image-popover-announcer[role="status"]'),
    ).toHaveTextContent("1 leu - 100, Front, image 1 of 3");
  },
  escapeRuleScenario = async function escapeRuleScenario(): Promise<void> {
    render(popover());
    await finishDecode(FRONT_1);

    const dialog = screen.getByRole("dialog", { name: "1 leu - 100" });

    // The rule is read once, on open, before the live status is touched.
    expect(dialog).toHaveAccessibleDescription(
      "Escape returns a zoomed image to Fit, then closes the preview. " +
        "1 leu - 100, Front, image 1 of 3",
    );
  },
  sideToggleScenario = function sideToggleScenario(): void {
    const onSelectSide = vi.fn<() => void>();

    render(popover({ onSelectSide }));
    exerciseSideToggle(onSelectSide);

    expect(onSelectSide).toHaveBeenCalledTimes(1);
  },
  missingSideScenario = function missingSideScenario(): void {
    const onEdit = vi.fn<() => void>(),
      onSelectSide = vi.fn<() => void>();

    renderMissingBack(onEdit, onSelectSide);
    exerciseMissingSideState();

    expect(onSelectSide).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Edit note" }));

    expect(onEdit).toHaveBeenCalledTimes(1);
  },
  reachableSideScenario = function reachableSideScenario(): void {
    const onSelectSide = vi.fn<() => void>();

    renderMissingBackWithoutEditor(onSelectSide);

    fireEvent.click(screen.getByRole("button", { name: "Front" }));

    expect(onSelectSide).toHaveBeenCalledWith("front");
    // Without an editor callback (the Showcase) there is nothing to offer.
    expect(screen.queryByRole("button", { name: "Edit note" })).toBeNull();
  },
  noImageAnnouncementScenario = function noImageAnnouncementScenario(): void {
    renderMissingBackWithoutEditor(vi.fn<() => void>());

    expect(
      document.querySelector('.image-popover-announcer[role="status"]'),
    ).toHaveTextContent("1 leu - 100, Back, image 1 of 3, no image");
  },
  missingPlateScenario = async function missingPlateScenario(): Promise<void> {
    render(popover({ onEdit: vi.fn<() => void>() }));
    await finishDecode(FRONT_1);

    fireEvent.error(fullImage());

    expectMissingPlateControls();
    expectMissingPlateStatus();
  },
  brokenThumbScenario = function brokenThumbScenario(): void {
    render(popover());

    fireEvent.error(thumbImage());

    expect(optionalFullImage()).toBeNull();
    // The quiet line names the file that failed, not the full scan behind it.
    expect(screen.getByText("front-thumbnail.jpg")).toBeInTheDocument();
  },
  registerNamingTests = function registerNamingTests(): void {
    test("names the dialog with the note and announces side and position", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, dialogAnnouncementsScenario);
    });

    test("the collection sits beneath the title and joins the announcement", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, collectionNameScenario);
    });

    test("no collection line is painted when the source has none", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, noCollectionScenario);
    });
  },
  registerEscapeTests = function registerEscapeTests(): void {
    test("describes the dialog with the two-stage Escape rule", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, escapeRuleScenario);
    });

    test("the Front | Back toggle marks the open side and asks for the other", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, sideToggleScenario);
    });

    test("a missing side shows the empty state without a zoom cluster", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, missingSideScenario);
    });
  },
  registerSideTests = function registerSideTests(): void {
    test("a present side stays reachable from a missing one", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, reachableSideScenario);
    });

    test("the announcement says when a page has no image", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, noImageAnnouncementScenario);
    });
  },
  registerImageErrorTests = function registerImageErrorTests(): void {
    test("a scan whose file is gone shows the missing state with its file name", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, missingPlateScenario);
    });

    test("a broken warming thumbnail also shows the missing state", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, brokenThumbScenario);
    });
  };

describe("image popover side and naming", () => {
  registerNamingTests();
  registerEscapeTests();
  registerSideTests();
  registerImageErrorTests();
});
