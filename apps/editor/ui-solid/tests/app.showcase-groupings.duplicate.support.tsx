import { expect, vi } from "vitest";
import { screen, waitFor, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import showcaseGroupingsSupportModule from "./app.showcase-groupings.support";

const { duplicateNode, getCategories, getShowcaseTree, getShowcases } =
    apiModule,
  {
    PROOFS_GROUPING_NODE_ID,
    SUB_GROUPING_NODE_ID,
    summerTree,
    twoShowcases,
    winterTree,
  } = showcaseGroupingsSupportModule,
  mockDuplicateShowcaseTrees = function mockDuplicateShowcaseTrees(): void {
    vi.mocked(getShowcases).mockResolvedValue(twoShowcases());
    vi.mocked(getShowcaseTree).mockImplementation(async (id) => {
      await Promise.resolve();
      if (id === 1) {
        return { nodes: [summerTree()], showcase_id: 1 };
      }
      return { nodes: [winterTree()], showcase_id: 2 };
    });
  },
  openDuplicateDialog = async function openDuplicateDialog(
    user: UserEvent,
  ): Promise<HTMLElement> {
    await user.click(screen.getByRole("button", { name: "Actions for Sub" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
    );
    return screen.findByRole("dialog");
  },
  expectDuplicateDialogTargets = async function expectDuplicateDialogTargets(
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const content = within(domTypeGuards.requireHTMLElement(dialog));

    expect(
      content.getByRole("heading", { name: "Duplicate “Sub”" }),
    ).toBeInTheDocument();
    expect(content.getByRole("radio", { name: /Target/ })).toBeChecked();
    // The first container in the loaded tree is preselected.
    await expect(
      content.findByRole("radio", { name: "Winter" }),
    ).resolves.toBeChecked();
    expect(
      content.getByRole("radio", { name: "Winter › Proofs › Nested" }),
    ).toBeInTheDocument();
  },
  selectProofsAndConfirmDuplicate =
    async function selectProofsAndConfirmDuplicate(
      user: UserEvent,
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await user.click(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("radio", {
          name: "Winter › Proofs",
        }),
      );
      await user.click(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Duplicate",
        }),
      );
    },
  expectDuplicateMutationAndToast =
    async function expectDuplicateMutationAndToast(): Promise<void> {
      await waitFor(() => {
        expect(duplicateNode).toHaveBeenCalledWith(
          SUB_GROUPING_NODE_ID,
          2,
          PROOFS_GROUPING_NODE_ID,
        );
      });

      await expect(
        screen.findByText("Duplicated Sub to Target"),
      ).resolves.toBeInTheDocument();

      await waitFor(() => {
        expect(getShowcases).toHaveBeenCalledTimes(2);
      });
    },
  expectDuplicateDialogClosedAndFocused =
    async function expectDuplicateDialogClosedAndFocused(): Promise<void> {
      // A grouping copy never touches the category pool.
      expect(getCategories).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      // Closing returns focus to the menu trigger that opened the dialog.
      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Actions for Sub" }),
        ).toHaveFocus();
      });
    },
  expectDuplicateCompleted =
    async function expectDuplicateCompleted(): Promise<void> {
      await expectDuplicateMutationAndToast();
      await expectDuplicateDialogClosedAndFocused();
    },
  mockEmptyTargetShowcaseTrees = function mockEmptyTargetShowcaseTrees(): void {
    vi.mocked(getShowcases).mockResolvedValue(twoShowcases());
    vi.mocked(getShowcaseTree).mockImplementation(async (id) => {
      await Promise.resolve();
      if (id === 1) {
        return { nodes: [summerTree()], showcase_id: 1 };
      }
      return { nodes: [], showcase_id: 2 };
    });
  },
  expectDuplicateHasNowhereToLand =
    async function expectDuplicateHasNowhereToLand(
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByText(
          "This showcase has no category or grouping to hold the copy.",
        ),
      ).resolves.toBeInTheDocument();
      expect(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Duplicate",
        }),
      ).toBeDisabled();
    },
  mockRetryingShowcaseTree = function mockRetryingShowcaseTree(): void {
    let isFailed = false;

    vi.mocked(getShowcases).mockResolvedValue(twoShowcases());
    vi.mocked(getShowcaseTree).mockImplementation(async (id) => {
      await Promise.resolve();
      if (id === 1) {
        return { nodes: [summerTree()], showcase_id: 1 };
      }

      if (!isFailed) {
        isFailed = true;
        throw new Error("Tree unavailable.");
      }

      return { nodes: [winterTree()], showcase_id: 2 };
    });
  },
  expectRetryLoadsDuplicateTree = async function expectRetryLoadsDuplicateTree(
    user: UserEvent,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    await expect(
      within(domTypeGuards.requireHTMLElement(dialog)).findByRole("alert"),
    ).resolves.toHaveTextContent("Tree unavailable.");

    await user.click(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
        name: "Try again",
      }),
    );

    await expect(
      within(domTypeGuards.requireHTMLElement(dialog)).findByRole("radio", {
        name: "Winter",
      }),
    ).resolves.toBeChecked();
  },
  expectRefusedDuplicateKeepsDialogOpen =
    async function expectRefusedDuplicateKeepsDialogOpen(
      user: UserEvent,
      dialog: LockedHTMLElement,
    ): Promise<void> {
      await within(domTypeGuards.requireHTMLElement(dialog)).findByRole(
        "radio",
        { name: "Winter" },
      );
      await user.click(
        within(domTypeGuards.requireHTMLElement(dialog)).getByRole("button", {
          name: "Duplicate",
        }),
      );

      await expect(
        within(domTypeGuards.requireHTMLElement(dialog)).findByRole("alert"),
      ).resolves.toHaveTextContent(
        "The destination parent is not in the target showcase.",
      );
    },
  showcaseGroupingsDuplicateModule = {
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
  };

export default showcaseGroupingsDuplicateModule;
