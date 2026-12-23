import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "./support/run-with-setup";
import showcaseGroupingsEditingModule from "./app.showcase-groupings.editing.support";
import showcaseGroupingsSupportModule from "./app.showcase-groupings.support";
import userEvent from "@testing-library/user-event";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-groupings.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.noteEditForm;
});

const {
    SHOWCASE_ROUTES,
    SUB_GROUPING_NODE_ID,
    createShowcaseNode,
    deleteNode,
    groupingCard,
    groupingNode,
    renderAt,
    renderShowcaseAtOne,
    setupTest,
    updateNode,
  } = showcaseGroupingsSupportModule,
  {
    fillAndAddGrouping,
    openAddGroupingDialog,
    removeGroupingViaMenu,
    renameGroupingTo,
  } = showcaseGroupingsEditingModule;

describe("editing groupings on the canvas", () => {
  test("creating a grouping from the add dialog writes immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(createShowcaseNode).mockResolvedValue({
        node: groupingNode({ id: 40, name: "New group" }),
      });
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openAddGroupingDialog(user);

        await fillAndAddGrouping(user, dialog, "New group");

        await waitFor(() => {
          expect(createShowcaseNode).toHaveBeenCalledWith(1, {
            name: "New group",
            parent_id: 10,
            type: "grouping",
          });
        });

        expect(groupingCard("New group")).toBeInTheDocument();
      }
    });
  });

  test("renaming a grouping writes immediately from its menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      vi.mocked(updateNode).mockResolvedValue({
        node: groupingNode({ id: 20, name: "Renamed" }),
      });
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });
      await renameGroupingTo(user, "Renamed");

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
          name: "Renamed",
        });
      });

      expect(groupingCard("Renamed")).toBeInTheDocument();
    });
  });

  test("removing a grouping confirms and deletes immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });
      await removeGroupingViaMenu(user);

      await waitFor(() => {
        expect(deleteNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID);
      });

      expect(
        screen.queryByRole("button", { name: "Open grouping Sub" }),
      ).not.toBeInTheDocument();
    });
  });

  test("drills one level at a time and never renders grandchildren inline", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });

      // Sub's own child note and the deeper grouping are not on the Summer level.
      expect(
        screen.queryByRole("button", { name: "2020 · 1" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Open grouping Deep" }),
      ).not.toBeInTheDocument();

      await userEvent.click(groupingCard("Sub"));

      await expect(
        screen.findByRole("button", { name: "2020 · 1" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Open grouping Deep" }),
      ).toBeInTheDocument();
    });
  });
});
