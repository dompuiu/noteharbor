/* oxlint-disable eslint/arrow-body-style, eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-await-in-loop, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/explicit-function-return-type, typescript/no-non-null-assertion, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn/consistent-function-scoping, vitest/max-expects, vitest/no-hooks, vitest/require-top-level-describe -- Move dialog tests cover collection changes, positions, validation, saving, errors, navigation, and stayed notices. */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@solidjs/testing-library";
import { useLocation } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import MoveNotesDialog from "../src/components/move-notes-dialog";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import renderInRouter from "./support/render-in-router";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", () => {
  return {
    default: {
      getNotes: vi.fn(),
      moveNotes: vi.fn(),
    },
  };
});

const { getNotes, moveNotes } = apiModule,
  { makeCollection, makeNote } = fixturesModule,
  { flushStagedWrites, resolveStagedWrites } = solidHarness,
  collections = [
    makeCollection({ id: 1, name: "Default" }),
    makeCollection({ id: 2, name: "Archive" }),
    makeCollection({ id: 3, name: "Other" }),
  ],
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="move-location">{location.pathname}</output>;
  },
  settle = async function settle(): Promise<void> {
    for (let index = 0; index < 6; index += 1) {
      await resolveStagedWrites();
    }
  },
  renderDialog = function renderDialog(
    properties: Readonly<Record<string, unknown>> = {},
  ): ReturnType<typeof renderInRouter> {
    return renderInRouter(() => (
      <>
        <MoveNotesDialog
          collections={collections}
          currentCollectionId={1}
          noteIds={[1]}
          onClose={vi.fn()}
          {...properties}
        />
        <LocationProbe />
      </>
    ));
  };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getNotes).mockResolvedValue({
    notes: [makeNote({ id: 1 }), makeNote({ denomination: "Target", id: 5 })],
  });
  vi.mocked(moveNotes).mockResolvedValue({ notes: [] });
});

describe("move notes dialog", () => {
  test("moves a single note, navigates to the destination, and reports moved ids", async () => {
    expect.hasAssertions();

    const onClose = vi.fn(),
      onMoved = vi.fn(),
      onStayed = vi.fn(),
      { unmount } = renderDialog({ onClose, onMoved, onStayed });
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Move note" }),
    ).toBeInTheDocument();

    fireEvent.submit(document.querySelector(".move-dialog-form")!);
    await settle();

    expect(moveNotes).toHaveBeenCalledWith({
      ids: [1],
      position: { mode: "end", referenceId: undefined },
      sourceCollectionId: 1,
      targetCollectionId: 2,
    });
    expect(onMoved).toHaveBeenCalledWith(2, 1);
    expect(onClose).toHaveBeenCalled();
    expect(onStayed).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.getByTestId("move-location")).toHaveTextContent(
        "/catalog/collections/2",
      );
    });
    unmount();
  });

  test("supports same-collection stay, shown-after stay, positions, references, and loading notes", async () => {
    expect.hasAssertions();

    const onClose = vi.fn(),
      onMoved = vi.fn(),
      onStayed = vi.fn(),
      first = renderDialog({ onClose, onMoved, onStayed });
    await settle();
    const dialog = screen.getByRole("dialog", { name: "Move note" }),
      collection = within(dialog).getByRole("combobox", {
        name: "Collection",
      });
    fireEvent.click(collection);
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Default" }));
    await settle();

    expect(
      within(dialog).getByText(
        "This note will be the only one in the destination collection.",
      ),
    ).toBeInTheDocument();

    fireEvent.submit(document.querySelector(".move-dialog-form")!);
    await settle();

    expect(onStayed).toHaveBeenCalledWith(undefined, []);
    expect(onClose).toHaveBeenCalled();

    first.unmount();

    const onStayed2 = vi.fn(),
      second = renderDialog({
        noteIds: [1, 2],
        onStayed: onStayed2,
      });
    await settle();
    const dialog2 = screen.getByRole("dialog", { name: "Move 2 notes" });
    fireEvent.click(
      within(dialog2).getByRole("combobox", { name: "Position in collection" }),
    );
    flushStagedWrites();
    fireEvent.click(screen.getByRole("option", { name: "Before a note..." }));
    flushStagedWrites();

    expect(
      within(dialog2).getByText("Select a reference note from the list below."),
    ).toBeInTheDocument();
    expect(
      within(dialog2).getByRole("button", { name: "Move" }),
    ).toBeDisabled();

    fireEvent.click(within(dialog2).getByRole("button", { name: /Target/ }));
    flushStagedWrites();

    expect(within(dialog2).getByRole("button", { name: "Move" })).toBeEnabled();

    fireEvent.click(
      within(dialog2).getByRole("checkbox", {
        name: "Show Archive after moving",
      }),
    );
    flushStagedWrites();
    fireEvent.submit(document.querySelector(".move-dialog-form")!);
    await settle();

    expect(moveNotes).toHaveBeenCalledWith({
      ids: [1, 2],
      position: { mode: "before", referenceId: 5 },
      sourceCollectionId: 1,
      targetCollectionId: 2,
    });
    expect(onStayed2).toHaveBeenCalledWith("Moved 2 notes to Archive.", [1, 2]);

    second.unmount();
  });

  test("handles saving guard, move errors, target load errors, and string errors", async () => {
    expect.hasAssertions();

    const onStayed = vi.fn(),
      first = renderDialog({ onStayed });
    await settle();
    let resolveMove: ((value: unknown) => void) | undefined;
    vi.mocked(moveNotes).mockImplementationOnce(() => {
      return new Promise((resolve) => {
        resolveMove = resolve;
      }) as never;
    });
    const form = () => document.querySelector(".move-dialog-form")!;
    fireEvent.submit(form());
    await settle();

    expect(screen.getByRole("button", { name: "Moving..." })).toBeDisabled();

    fireEvent.submit(form());

    expect(moveNotes).toHaveBeenCalledTimes(1);

    resolveMove?.({ notes: [] });
    await settle();

    expect(onStayed).not.toHaveBeenCalled();

    first.unmount();

    vi.mocked(moveNotes).mockRejectedValueOnce("move string");
    const second = renderDialog();
    await settle();
    fireEvent.submit(document.querySelector(".move-dialog-form")!);
    await settle();

    expect(screen.getByRole("alert")).toHaveTextContent("move string");

    second.unmount();

    vi.mocked(getNotes).mockRejectedValueOnce("target string");
    const third = renderDialog();
    await settle();

    expect(screen.getByRole("alert")).toHaveTextContent("target string");

    third.unmount();
  });

  test("handles missing target collections and cancels", async () => {
    expect.hasAssertions();

    const onClose = vi.fn(),
      rendered = renderDialog({
        collections: [collections[0]],
        onClose,
      });
    await settle();

    expect(
      screen.getByRole("dialog", { name: "Move note" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Position in collection" }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalled();

    rendered.unmount();
  });
});
