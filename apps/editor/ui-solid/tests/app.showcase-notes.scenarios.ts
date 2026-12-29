import { screen, within } from "./support/solid-testing-library";
import { expect } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import showcaseNotesSupport from "./app.showcase-notes.support";

const { openAddDialog, setupTest } = showcaseNotesSupport,
  listsNotesAcrossCollections =
    async function listsNotesAcrossCollections(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        await openAddDialog();

        await expect(
          screen.findByText("1 leu · 1917"),
        ).resolves.toBeInTheDocument();
        expect(screen.getByText("100 lei · 1943")).toBeInTheDocument();
      });
    },
  keepsCatalogFamilyRule =
    async function keepsCatalogFamilyRule(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { user, dialog } = await openAddDialog();

        await user.type(
          within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
          "22{Enter}",
        );

        expect(screen.getByText("1 leu · 1917")).toBeInTheDocument();
        expect(screen.getByText("1 leu · 1920")).toBeInTheDocument();
        expect(screen.queryByText("2 lei · 1920")).not.toBeInTheDocument();
        expect(screen.queryByText("100 lei · 1943")).not.toBeInTheDocument();
      });
    },
  letterCatalogFilterFindsNumbers =
    async function letterCatalogFilterFindsNumbers(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { user, dialog } = await openAddDialog();

        await user.type(
          within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
          "M{Enter}",
        );

        expect(screen.getByText("5 lei · 1950")).toBeInTheDocument();
        expect(screen.queryByText("100 lei · 1943")).not.toBeInTheDocument();
        expect(screen.queryByText("1 leu · 1917")).not.toBeInTheDocument();
      });
    },
  scenarioCases = [
    {
      scenario: listsNotesAcrossCollections,
      title: "lists notes across collections",
    },
    {
      scenario: keepsCatalogFamilyRule,
      title: "keeps the catalog family rule when filtering",
    },
    {
      scenario: letterCatalogFilterFindsNumbers,
      title: "a letter catalog filter finds letter-prefixed numbers",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
