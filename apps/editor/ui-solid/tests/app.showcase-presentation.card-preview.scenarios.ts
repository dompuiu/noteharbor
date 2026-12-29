import { expect, vi } from "vitest";
import { fireEvent, screen, waitFor } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

const {
    FRONT_ONLY_NODE_ID,
    NOTE_FRONT_ONLY,
    categoryNode,
    currentSearch,
    noteNode,
    openWithNote,
    renderAt,
    setupTest,
  } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  { getShowcaseTree } = apiModule,
  expectFrontPopover = function expectFrontPopover(): void {
    // The popover names the note; the side lives in the Front | Back toggle.
    expect(
      screen.getByRole("heading", { name: "1 leu, 1917" }),
    ).toBeInTheDocument();
    // The showcase is not a collection, so the popover names the note's own.
    expect(
      screen
        .getByRole("dialog", { name: "1 leu, 1917" })
        .querySelector(".image-popover-collection-name"),
    ).toHaveTextContent("Default");
    expect(screen.getByRole("button", { name: "Front" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  },
  mockFrontOnlyTree = function mockFrontOnlyTree(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        categoryNode({
          children: [noteNode(FRONT_ONLY_NODE_ID, NOTE_FRONT_ONLY)],
          id: 12,
          name: "Solo",
        }),
      ],
      showcase_id: 1,
    });
  },
  openFrontOnlyPreview =
    async function openFrontOnlyPreview(): Promise<HTMLElement> {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      fireEvent.click(
        await screen.findByRole("button", { name: "1920 · 5 lei" }),
      );
      await screen.findByRole("heading", { name: "5 lei, 1920" });
      return screen.getByRole("button", { name: "Back" });
    },
  tapOpensPreview = async function tapOpensPreview(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();

      fireEvent.click(card);

      await waitFor(() => {
        expect(currentSearch()).toContain("preview=400%3Afront");
      });
      expectFrontPopover();
    });
  },
  reloadOpensPopover = async function reloadOpensPopover(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?preview=400%3Afront`);

      await expect(
        screen.findByRole("heading", { name: "1 leu, 1917" }),
      ).resolves.toBeInTheDocument();
      expect(currentSearch()).toBe("?preview=400%3Afront");
    });
  },
  sideToggleSwitchesFaces =
    async function sideToggleSwitchesFaces(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const card = await openWithNote();

        fireEvent.click(card);
        await screen.findByRole("heading", { name: "1 leu, 1917" });
        fireEvent.click(screen.getByRole("button", { name: "Back" }));

        await waitFor(() => {
          expect(currentSearch()).toBe("?preview=400%3Aback");
        });

        expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute(
          "aria-pressed",
          "true",
        );
      });
    },
  noteWithoutBackHasNoBackSide =
    async function noteWithoutBackHasNoBackSide(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        mockFrontOnlyTree();
        const back = await openFrontOnlyPreview();

        expect(back).toHaveAttribute("aria-disabled", "true");
        expect(back).toHaveAttribute("aria-pressed", "false");

        fireEvent.click(back);

        // The side is inert, so the address stays on the front.
        await waitFor(() => {
          expect(currentSearch()).toBe("?preview=420%3Afront");
        });
      });
    },
  scenarioCases = [
    {
      scenario: tapOpensPreview,
      title: "a tap opens the showcase-wide image preview at the front",
    },
    {
      scenario: reloadOpensPopover,
      title: "a reload with ?preview= opens the popover",
    },
    {
      scenario: sideToggleSwitchesFaces,
      title: "the side toggle switches faces inside the note",
    },
    {
      scenario: noteWithoutBackHasNoBackSide,
      title: "a note without a back offers no back side",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
