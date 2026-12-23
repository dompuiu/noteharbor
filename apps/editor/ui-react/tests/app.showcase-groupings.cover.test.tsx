import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "./support/run-with-setup";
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
  DERIVED_NOTE,
  MANUAL_NOTE,
  SHOWCASE_ROUTES,
  SUB_GROUPING_NODE_ID,
  TOP_NOTE_NODE_ID,
  getShowcaseTree,
  groupingCard,
  groupingNode,
  noteNode,
  renderAt,
  setupTest,
  summerTree,
  updateNode,
} = showcaseGroupingsSupportModule;

describe("grouping cover", () => {
  test("a grouping card shows the first note beneath it as its cover", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const groupButton = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        image = groupButton.querySelector("img");

      expect(image).toHaveAttribute(
        "src",
        "/api/images/notes/100/front-thumbnail.jpg?v=2024-05-01",
      );
    });
  });

  test("the manual cover wins over the derived note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [summerTree({ coverNote: MANUAL_NOTE })],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const groupButton = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        image = groupButton.querySelector("img");

      expect(image).toHaveAttribute(
        "src",
        "/api/images/notes/200/front-thumbnail.jpg?v=2024-06-01",
      );
    });
  });

  test("an empty grouping shows its name and a placeholder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const emptyGrouping = groupingNode({ id: 20, name: "Sub" });
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [noteNode(TOP_NOTE_NODE_ID), emptyGrouping],
          },
        ],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      {
        const card = await screen.findByRole("button", {
          name: "Open grouping Sub",
        });

        expect(card.querySelector("img")).toBeNull();
        expect(card).toHaveTextContent("Sub");
      }
    });
  });

  test("an empty grouping stays visible in the one view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const emptyGrouping = groupingNode({ id: 20, name: "Sub" });
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [noteNode(TOP_NOTE_NODE_ID), emptyGrouping],
          },
        ],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("heading", { name: "Summer" });

      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
    });
  });

  test("an empty nested grouping stays visible on its drilled level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [
              {
                ...groupingNode({ id: 20, name: "Sub" }),
                children: [
                  noteNode(TOP_NOTE_NODE_ID),
                  groupingNode({ id: 30, name: "Deep" }),
                ],
              },
            ],
          },
        ],
        showcase_id: 1,
      });
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?node=20`);

      await expect(
        screen.findByRole("button", { name: "2020 · 1" }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Open grouping Deep" }),
      ).toBeInTheDocument();
    });
  });

  test("a grouping holding only empty groupings stays visible", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const nestedEmpty = groupingNode({
          children: [groupingNode({ id: 31, name: "Deeper" })],
          id: 30,
          name: "Deep",
        }),
        parent = groupingNode({
          children: [nestedEmpty],
          id: 20,
          name: "Sub",
        });
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          {
            ...summerTree(),
            children: [noteNode(TOP_NOTE_NODE_ID), parent],
          },
        ],
        showcase_id: 1,
      });

      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("heading", { name: "Summer" });

      expect(
        screen.getByRole("button", { name: "Open grouping Sub" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "2020 · 1" }),
      ).toBeInTheDocument();
    });
  });
});

describe("setting a grouping cover from the canvas", () => {
  test("the note menu makes a note the grouping's cover immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(updateNode).mockResolvedValue({
        node: groupingNode({ coverNote: DERIVED_NOTE, id: 20, name: "Sub" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await screen.findByRole("button", { name: "Open grouping Sub" });
      await user.click(groupingCard("Sub"));

      await user.click(
        screen.getByRole("button", { name: "Actions for 1 2020" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Make this the cover" }),
      );

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
          cover_note_id: 100,
        });
      });
    });
  });

  test("the grouping menu clears a manual cover immediately", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [summerTree({ coverNote: MANUAL_NOTE })],
        showcase_id: 1,
      });
      vi.mocked(updateNode).mockResolvedValue({
        node: groupingNode({ coverNote: undefined, id: 20, name: "Sub" }),
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await user.click(
        await screen.findByRole("button", { name: "Actions for Sub" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Clear the cover" }),
      );

      await waitFor(() => {
        expect(updateNode).toHaveBeenCalledWith(SUB_GROUPING_NODE_ID, {
          cover_note_id: undefined,
        });
      });
    });
  });
});
