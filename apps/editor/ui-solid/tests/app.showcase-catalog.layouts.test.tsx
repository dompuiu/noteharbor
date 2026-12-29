import { describe, expect, test, vi } from "vitest";
import { screen, within } from "./support/solid-testing-library";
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
  { grid, layoutGroup, openShowcase, setupTest } = catalogSupportModule,
  offersLibraryLabelAuction =
    async function offersLibraryLabelAuction(): Promise<void> {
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
    },
  paintsCatalogCellsLibrary =
    async function paintsCatalogCellsLibrary(): Promise<void> {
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
    },
  chooseCatalogPhotoSizes = async function chooseCatalogPhotoSizes(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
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
  },
  switchesLayoutsPhotoSize =
    async function switchesLayoutsPhotoSize(): Promise<void> {
      const user = userEvent.setup(),
        view = await openShowcase();

      await chooseRailLayoutAndExpectSmall(user, view);
      await chooseCatalogPhotoSizes(user);
      await chooseLayoutAndExpect(user, {
        layout: "labels",
        name: "Library label",
      });

      expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(
        "200px",
      );

      await expectReloadedLayoutLabels(view);
    },
  unknownRememberedLayoutFalls =
    async function unknownRememberedLayoutFalls(): Promise<void> {
      localStorage.setItem("noteharbor.showcaseCatalogLayout", "gallery");
      await openShowcase();

      await screen.findByRole("group", { name: "Card layout" });

      expect(
        within(layoutGroup()).getByRole("radio", { name: "Library label" }),
      ).toBeChecked();
      expect(grid()).toHaveAttribute("data-catalog-layout", "labels");
    },
  makeSomeGrouping = function makeSomeGrouping(): ReturnType<
    typeof makeShowcaseNode
  > {
    return makeShowcaseNode({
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
  },
  auctionRailGivesGrouping =
    async function auctionRailGivesGrouping(): Promise<void> {
      const user = userEvent.setup(),
        group = makeSomeGrouping();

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
    },
  makeGradedNote = function makeGradedNote(): ReturnType<typeof note> {
    const graded = note(CATALOG_26_NOTE_ID, {
      catalog_number: "26e",
      denomination: "50 lei",
      issue_date: "1922",
    });
    Reflect.set(graded, "grade", "66");
    Reflect.set(graded, "grading_company", "PMG");
    return graded;
  },
  gradedShowcaseTree = function gradedShowcaseTree(): readonly ReturnType<
    typeof categoryNode
  >[] {
    return [categoryNode([noteNode(OWNED_NOTE_NODE_ID, makeGradedNote())])];
  },
  chooseAuctionRail = async function chooseAuctionRail(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      within(layoutGroup()).getByRole("radio", { name: "Auction rail" }),
    );
  },
  printsNoteSGrade = async function printsNoteSGrade(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await openShowcase(gradedShowcaseTree());

    expect(
      container.querySelector(":scope .showcase-catalog-grade b"),
    ).toHaveTextContent("66");
    expect(
      container.querySelector(":scope .showcase-catalog-grade span"),
    ).toHaveTextContent("PMG");

    await chooseAuctionRail(user);

    expect(
      container.querySelector(":scope .showcase-catalog-grade--rail b"),
    ).toHaveTextContent("66");
  },
  registerCatalogCardLayoutsA = function registerCatalogCardLayoutsA(): void {
    test("offers Library label and Auction rail with Library label by default", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, offersLibraryLabelAuction);
    });

    test("paints the catalog cells as Library label cards by default", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, paintsCatalogCellsLibrary);
    });

    test("switches layouts, keeps the photo size, and remembers the choice", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, switchesLayoutsPhotoSize);
    });
  },
  registerCatalogCardLayoutsB = function registerCatalogCardLayoutsB(): void {
    test("an unknown remembered layout falls back to Library label", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, unknownRememberedLayoutFalls);
    });

    test("the Auction rail gives a grouping a rail identity", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, auctionRailGivesGrouping);
    });

    test("prints the note's grade in both layouts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, printsNoteSGrade);
    });
  };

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
  registerCatalogCardLayoutsA();
  registerCatalogCardLayoutsB();
});
