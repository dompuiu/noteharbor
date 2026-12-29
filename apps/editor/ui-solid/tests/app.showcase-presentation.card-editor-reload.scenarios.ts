/* oxlint-disable eslint/sort-imports -- The app showcase-presentation card-editor-reload scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { screen, waitFor, within } from "./support/solid-testing-library";
import { expect } from "vitest";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { currentHash, currentSearch, renderAt, setupTest } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  staleNodeKeepsEditor = async function staleNodeKeepsEditor(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=999#edit/100`);

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toHaveAttribute("data-note-id", "100");

      await waitFor(() => {
        expect(currentSearch()).toBe("");
      });

      expect(currentHash()).toBe("#edit/100");
    });
  },
  reloadKeepsNodeDrill = async function reloadKeepsNodeDrill(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20#edit/300`);

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toHaveAttribute("data-note-id", "300");
      expect(currentSearch()).toBe("?node=20");
      expect(currentHash()).toBe("#edit/300");

      await userEvent.click(screen.getByRole("button", { name: "Close" }));

      await waitFor(() => {
        expect(currentHash()).toBe("");
      });

      expect(currentSearch()).toBe("?node=20");
    });
  },
  outsideEditFallsBackToCanvas =
    async function outsideEditFallsBackToCanvas(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/999`);

        await screen.findByRole("heading", { name: "Summer" });
        await waitFor(() => {
          expect(currentHash()).toBe("");
        });

        expect(
          screen.queryByText("Note editor screen"),
        ).not.toBeInTheDocument();
      });
    },
  editModeAlwaysShowsFront =
    async function editModeAlwaysShowsFront(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcaseEdit(1));

        const card = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        });

        await userEvent.hover(card);
        act(() => {
          card.focus();
        });

        expect(within(card).getByRole("img")).toHaveAttribute(
          "src",
          "/api/images/notes/100/front.jpg?v=rev-100",
        );
      });
    },
  scenarioCases = [
    {
      scenario: staleNodeKeepsEditor,
      title: "a stale ?node= keeps the reloaded #edit editor open",
    },
    {
      scenario: reloadKeepsNodeDrill,
      title: "a reload keeps the node drill beside the #edit hash",
    },
    {
      scenario: outsideEditFallsBackToCanvas,
      title:
        "a #edit hash for a note outside the showcase falls back to the canvas",
    },
    {
      scenario: editModeAlwaysShowsFront,
      title: "edit mode always shows the front, whatever the pointer does",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
