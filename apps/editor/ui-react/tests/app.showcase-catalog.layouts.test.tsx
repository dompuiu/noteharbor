import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogLayoutSupportModule from "./app.showcase-catalog.layout.support";
import catalogSupportModule from "./app.showcase-catalog.support";
import fixturesModule from "./support/fixtures";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { makeShowcaseNode } = fixturesModule,
  {
    CATALOG_26_NOTE_ID,
    FIRST_ROOT_CHILD_NODE_ID,
    OWNED_NOTE,
    OWNED_NOTE_NODE_ID,
    PRESENTATION_NOTE_NODE_ID,
    SECOND_PRESENTATION_NODE_ID,
    SEEN_NOTE,
    categoryNode,
    entryNode,
    note,
    noteNode,
  } = catalogFixturesModule,
  {
    chooseLayoutAndExpect,
    choosePhotoSizeAndExpect,
    chooseRailLayoutAndExpectSmall,
    expectGroupingRailLayout,
    expectReloadedLayoutLabels,
  } = catalogLayoutSupportModule,
  { grid, layoutGroup, openShowcase, setupTest } = catalogSupportModule;

// The catalog checklist tests drive the real shell (sidebar + routes) with the
// Web API mocked. The other screens are stubbed so the assertions land on the
// Showcase canvas, the ownership menu, the finder, and Slideshow.
vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-catalog.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.noteEditForm;
});

describe("the catalog card layouts", () => {
  test("offers Library label and Auction rail with Library label by default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase();

      const group = await screen.findByRole("group", { name: "Card layout" });

      expect(
        within(group).getByRole("radio", { name: "Library label" }),
      ).toBeChecked();
      expect(
        within(group).getByRole("radio", { name: "Auction rail" }),
      ).not.toBeChecked();
      expect(grid()).toHaveAttribute("data-catalog-layout", "labels");
      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "200px",
      );
    });
  });

  test("paints the catalog cells as Library label cards by default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await openShowcase();

      expect(
        container.querySelector(
          ":scope .showcase-catalog-cell .showcase-card--labels",
        ),
      ).not.toBeNull();
      expect(
        container.querySelector(
          ":scope .showcase-catalog-cell .showcase-card--rail",
        ),
      ).toBeNull();
    });
  });

  test("switches layouts, keeps the photo size, and remembers the choice", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        view = await openShowcase();

      await chooseRailLayoutAndExpectSmall(user, view);
      await choosePhotoSizeAndExpect(user, {
        label: "Medium",
        minWidth: "320px",
        size: "medium",
      });
      await choosePhotoSizeAndExpect(user, {
        label: "Large",
        minWidth: "480px",
        size: "large",
      });
      await choosePhotoSizeAndExpect(user, {
        label: "Small",
        minWidth: "200px",
        size: "small",
      });
      await chooseLayoutAndExpect(user, {
        layout: "labels",
        name: "Library label",
      });

      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "200px",
      );

      await expectReloadedLayoutLabels(view);
    });
  });

  test("an unknown remembered layout falls back to Library label", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      localStorage.setItem("noteharbor.showcaseCatalogLayout", "gallery");
      await openShowcase();

      await screen.findByRole("group", { name: "Card layout" });

      expect(
        within(layoutGroup()).getByRole("radio", { name: "Library label" }),
      ).toBeChecked();
      expect(grid()).toHaveAttribute("data-catalog-layout", "labels");
    });
  });

  test("the Auction rail gives a grouping a rail identity", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        group = makeShowcaseNode({
          children: [
            noteNode(PRESENTATION_NOTE_NODE_ID, OWNED_NOTE),
            noteNode(SECOND_PRESENTATION_NODE_ID, SEEN_NOTE, 2),
          ],
          id: 50,
          name: "Some",
          node_type: "grouping",
          parent_node_id: 10,
          position: 5,
        });

      await openShowcase([
        categoryNode([
          entryNode(FIRST_ROOT_CHILD_NODE_ID, { catalog_number: "22a" }),
          group,
        ]),
      ]);

      {
        const grouping = screen.getByRole("button", {
          name: "Open grouping Some",
        });

        await expectGroupingRailLayout(user, grouping);
      }
    });
  });

  test("prints the note's grade in both layouts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        graded = note(CATALOG_26_NOTE_ID, {
          catalog_number: "26e",
          denomination: "50 lei",
          issue_date: "1922",
        });
      Reflect.set(graded, "grade", "66");
      Reflect.set(graded, "grading_company", "PMG");

      {
        const { container } = await openShowcase([
          categoryNode([noteNode(OWNED_NOTE_NODE_ID, graded)]),
        ]);

        expect(
          container.querySelector(":scope .showcase-catalog-grade b"),
        ).toHaveTextContent("66");
        expect(
          container.querySelector(":scope .showcase-catalog-grade span"),
        ).toHaveTextContent("PMG");

        await user.click(
          within(layoutGroup()).getByRole("radio", { name: "Auction rail" }),
        );

        expect(
          container.querySelector(":scope .showcase-catalog-grade--rail b"),
        ).toHaveTextContent("66");
      }
    });
  });
});
