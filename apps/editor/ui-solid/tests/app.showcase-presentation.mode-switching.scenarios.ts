import { screen, waitFor, within } from "./support/solid-testing-library";
import { expect } from "vitest";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

const { currentPath, currentSearch, openSub, renderAt, setupTest } =
    presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  expectBreadcrumbHasSub =
    async function expectBreadcrumbHasSub(): Promise<void> {
      const breadcrumb = await screen.findByRole("navigation", {
        name: "Showcase breadcrumb",
      });

      expect(within(breadcrumb).getByText("Sub")).toBeInTheDocument();
    },
  bareShowcaseRedirects =
    async function bareShowcaseRedirects(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt("/portfolio/showcases/1?node=20");

        await waitFor(() => {
          expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(1));
        });

        expect(currentSearch()).toBe("?node=20");
        await expect(
          screen.findByRole("button", { name: "1930 · 10 lei" }),
        ).resolves.toBeInTheDocument();
      });
    },
  drilledEditRedirects = async function drilledEditRedirects(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcaseEdit(1)}?node=20`);

      await waitFor(() => {
        expect(currentPath()).toBe(SHOWCASE_ROUTES.showcase(1));
      });

      expect(currentSearch()).toBe("?node=20");

      await expectBreadcrumbHasSub();

      await expect(
        screen.findByRole("button", { name: "1930 · 10 lei" }),
      ).resolves.toBeInTheDocument();
    });
  },
  oneViewHasNoSaveOrCancel =
    async function oneViewHasNoSaveOrCancel(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));

        await screen.findByRole("heading", { name: "Summer" });

        expect(
          screen.queryByRole("button", { name: "Save" }),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByRole("button", { name: "Cancel" }),
        ).not.toBeInTheDocument();
      });
    },
  unresolvableEditFallsBack =
    async function unresolvableEditFallsBack(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(`${SHOWCASE_ROUTES.showcaseEdit(1)}?node=999`);

        await expect(
          screen.findByRole("heading", { name: "Summer" }),
        ).resolves.toBeInTheDocument();

        await waitFor(() => {
          expect(currentSearch()).toBe("");
        });
      });
    },
  liveRegionAnnouncesDrill =
    async function liveRegionAnnouncesDrill(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        const status = await screen.findByRole("status");

        expect(status).toHaveAttribute("aria-live", "polite");

        await waitFor(() => {
          expect(status).toHaveTextContent("My showcase, 2 cards");
        });

        await openSub();

        await waitFor(() => {
          expect(status).toHaveTextContent("Sub, 1 card");
        });
      });
    },
  switchCases = [
    {
      scenario: bareShowcaseRedirects,
      title:
        "a bare showcase URL redirects to the view mode with the drill kept",
    },
    {
      scenario: drilledEditRedirects,
      title: "a drilled edit URL redirects to the view at the same level",
    },
    {
      scenario: oneViewHasNoSaveOrCancel,
      title: "the one view has no Save or Cancel",
    },
    {
      scenario: unresolvableEditFallsBack,
      title: "an unresolvable edit entry falls back to the root",
    },
  ],
  enterCases = [
    {
      scenario: liveRegionAnnouncesDrill,
      title:
        "announces the showcase and the drilled grouping in a polite live region",
    },
  ],
  scenarios = { enterCases, switchCases };

export default scenarios;
