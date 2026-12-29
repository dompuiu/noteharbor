import { describe, expect, test, vi } from "vitest";
import { screen, within } from "./support/solid-testing-library";
import apiModule from "../src/lib/api";
import catalogFixturesModule from "./app.showcase-catalog.fixtures";
import catalogPresentationSupportModule from "./app.showcase-catalog.presentation.support";
import catalogSupportModule from "./app.showcase-catalog.support";
import fixturesModule from "./support/fixtures";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { getAllNotes, getShowcaseTree, updateNode } = apiModule,
  { makeNote } = fixturesModule,
  { SHOWCASE_ROUTES } = routesModule,
  {
    BARE_NOTE_NODE_ID,
    OWNED_NOTE,
    PICKER_NOTE,
    PRESENTATION_NOTE_NODE_ID,
    SECOND_PRESENTATION_NODE_ID,
    SEEN_NOTE,
    categoryNode,
    noteNode,
    presentationOnlyTree,
  } = catalogFixturesModule,
  {
    choosePickerNoteAndConfirmReplacement,
    expectEmptyShowcaseChrome,
    expectEmptyShowcaseCountsAndSlideshow,
    expectOwnNoteNotReplacementCandidate,
    expectReplacementCompleted,
    expectReplaceNoteDialogOpened,
  } = catalogPresentationSupportModule,
  { noteCard, openShowcase, renderAt, setupTest } = catalogSupportModule,
  noteNoCatalogMetadata =
    async function noteNoCatalogMetadata(): Promise<void> {
      const bare = makeNote({ id: 150 });
      await openShowcase([categoryNode([noteNode(BARE_NOTE_NODE_ID, bare)])]);

      expect(noteCard("Untitled note")).toBeInTheDocument();
    },
  usesNeutralEmptyCopy = async function usesNeutralEmptyCopy(): Promise<void> {
    const user = userEvent.setup();
    await openShowcase([
      categoryNode([noteNode(SECOND_PRESENTATION_NODE_ID, SEEN_NOTE)]),
    ]);

    await user.click(screen.getByRole("button", { name: "Owned (0)" }));

    expect(
      screen.getByText("Mark a seen card owned to see it here."),
    ).toBeInTheDocument();
  },
  presentsOnlyOwnedNotes =
    async function presentsOnlyOwnedNotes(): Promise<void> {
      const user = userEvent.setup();
      await openShowcase(presentationOnlyTree());

      await user.click(screen.getByRole("button", { name: "Slideshow" }));

      {
        const slideshow = await screen.findByRole("dialog", {
          name: "1 leu",
        });

        expect(within(slideshow).getByText(/1 of 1/)).toBeInTheDocument();
        expect(
          within(slideshow).queryByRole("button", {
            name: "Next note: 5 lei 1920",
          }),
        ).not.toBeInTheDocument();
      }
    },
  noteCardCanReplaced = async function noteCardCanReplaced(): Promise<void> {
    const user = userEvent.setup();

    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [OWNED_NOTE, PICKER_NOTE],
    });
    await openShowcase(presentationOnlyTree());
    await expectReplaceNoteDialogOpened(user);
    expectOwnNoteNotReplacementCandidate();

    vi.mocked(updateNode).mockResolvedValue({
      node: noteNode(PRESENTATION_NOTE_NODE_ID, PICKER_NOTE),
    });
    await choosePickerNoteAndConfirmReplacement(user);
    await expectReplacementCompleted();
  },
  viewToolbarEmptyShowcase =
    async function viewToolbarEmptyShowcase(): Promise<void> {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [],
        showcase_id: 1,
      });
      const { container } = renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByText("This showcase is empty.");

      expectEmptyShowcaseChrome(container);
      expectEmptyShowcaseCountsAndSlideshow();
    },
  registerPresentationOnlyShowcaseA =
    function registerPresentationOnlyShowcaseA(): void {
      test("a note with no catalog metadata still renders", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, noteNoCatalogMetadata);
      });

      test("uses the neutral empty copy without owned cards", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, usesNeutralEmptyCopy);
      });

      test("presents only the owned notes, like a checklist", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, presentsOnlyOwnedNotes);
      });
    },
  registerPresentationOnlyShowcaseB =
    function registerPresentationOnlyShowcaseB(): void {
      test("a note card can be replaced with another library note in place", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, noteCardCanReplaced);
      });

      test("keeps the view toolbar on an empty showcase", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, viewToolbarEmptyShowcase);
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

describe("a presentation-only showcase", () => {
  registerPresentationOnlyShowcaseA();
  registerPresentationOnlyShowcaseB();
});
