import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "@testing-library/react";
import showcaseGroupingsDuplicateModule from "./app.showcase-groupings.duplicate.support";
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
    duplicateNode,
    groupingNode,
    renderAt,
    renderShowcaseAtOne,
    setupTest,
  } = showcaseGroupingsSupportModule,
  {
    expectDuplicateCompleted,
    expectDuplicateDialogTargets,
    expectDuplicateHasNowhereToLand,
    expectRefusedDuplicateKeepsDialogOpen,
    expectRetryLoadsDuplicateTree,
    mockDuplicateShowcaseTrees,
    mockEmptyTargetShowcaseTrees,
    mockRetryingShowcaseTree,
    openDuplicateDialog,
    selectProofsAndConfirmDuplicate,
  } = showcaseGroupingsDuplicateModule;

describe("duplicating a grouping into another showcase", () => {
  test("the duplicate item is disabled when there is no other showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });

      await user.click(screen.getByRole("button", { name: "Actions for Sub" }));

      expect(
        screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
      ).toBeDisabled();
    });
  });

  test("picks a target and parent, then confirms with a toast", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockDuplicateShowcaseTrees();
      vi.mocked(duplicateNode).mockResolvedValue({
        node: groupingNode({ id: 90, name: "Sub" }),
      });
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectDuplicateDialogTargets(dialog);
        await selectProofsAndConfirmDuplicate(user, dialog);
        await expectDuplicateCompleted();
      }
    });
  });

  test("explains a target with nowhere to put the copy", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockEmptyTargetShowcaseTrees();
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectDuplicateHasNowhereToLand(dialog);
      }
    });
  });

  test("a failed tree load shows an error that can be retried", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockRetryingShowcaseTree();
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectRetryLoadsDuplicateTree(user, dialog);
      }
    });
  });

  test("a refused duplicate keeps the dialog open and shows the message", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      mockDuplicateShowcaseTrees();
      vi.mocked(duplicateNode).mockRejectedValue(
        new Error("The destination parent is not in the target showcase."),
      );
      renderShowcaseAtOne();
      await screen.findByRole("button", { name: "Open grouping Sub" });

      {
        const dialog = await openDuplicateDialog(user);

        await expectRefusedDuplicateKeepsDialogOpen(user, dialog);

        expect(screen.getByRole("dialog")).toBeInTheDocument();
      }
    });
  });
});
