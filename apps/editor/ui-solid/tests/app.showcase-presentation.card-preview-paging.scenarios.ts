import { fireEvent, screen, waitFor } from "./support/solid-testing-library";
import cardSupport from "./app.showcase-presentation.card.support";
import { expect } from "vitest";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { currentSearch, openSub, openWithNote, renderAt, setupTest } =
    presentationSupport,
  { openPreviewAtBack, openSubPreview } = cardSupport,
  { SHOWCASE_ROUTES } = routesModule,
  showNextSubNote = async function showNextSubNote(): Promise<void> {
    fireEvent.click(screen.getByRole("button", { name: "Show next image" }));
    await screen.findByRole("heading", { name: "10 lei, 1930" });

    await waitFor(() => {
      expect(currentSearch()).toBe("?node=20&preview=410%3Afront");
    });
  },
  pageBackToRootNote = async function pageBackToRootNote(): Promise<void> {
    fireEvent.click(
      screen.getByRole("button", { name: "Show previous image" }),
    );
    await screen.findByRole("heading", { name: "1 leu, 1917" });

    await waitFor(() => {
      expect(currentSearch()).toBe("?preview=400%3Aback");
    });
  },
  closePreview = async function closePreview(
    searchValue: string,
  ): Promise<void> {
    await userEvent.click(
      screen.getByRole("button", { name: "Close preview" }),
    );

    await waitFor(() => {
      expect(currentSearch()).toBe(searchValue);
    });
  },
  expectSubNoteCardVisible = function expectSubNoteCardVisible(): void {
    expect(
      screen.getByRole("button", { name: "1930 · 10 lei" }),
    ).toBeInTheDocument();
  },
  previewPagesWholeShowcase =
    async function previewPagesWholeShowcase(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        // Front then back of the first note, then the nested sub note: the
        // Slideshow is showcase-wide in display order, not per level.
        await openPreviewAtBack(card);

        // Both faces live at the root, so the drill stays empty.
        expect(currentSearch()).toBe("?preview=400%3Aback");

        // The sub note lives inside grouping 20: paging to it drills the
        // Address to its containing level instead of leaving a stale level.
        await showNextSubNote();
        await closePreview("?node=20");
        expectSubNoteCardVisible();
      });
    },
  pagingBackDropsDrill = async function pagingBackDropsDrill(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      await openSubPreview();

      expect(currentSearch()).toBe("?node=20&preview=410%3Afront");

      // The previous image is the root note's back: the drill follows it to
      // The expanded root instead of naming a level it is not on.
      await pageBackToRootNote();
      await closePreview("");
    });
  },
  groupingCardDrills = async function groupingCardDrills(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await openSub();

      expect(currentSearch()).toBe("?node=20");
      expect(
        screen.queryByRole("button", { name: "Close preview" }),
      ).not.toBeInTheDocument();
    });
  },
  scenarioCases = [
    {
      scenario: previewPagesWholeShowcase,
      title:
        "the preview pages over the whole showcase and closes back to the level",
    },
    {
      scenario: pagingBackDropsDrill,
      title: "paging from a drilled level back to a root note drops the drill",
    },
    {
      scenario: groupingCardDrills,
      title: "a grouping card still drills instead of opening the preview",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
