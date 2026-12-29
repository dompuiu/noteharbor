/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/padding-around-all -- Focused module coverage tests use literal fixture ids and grouped imports to exercise real helper branches. */
import { describe, expect, test, vi } from "vitest";
import catalogCardHelpers from "../../src/components/showcase-catalog-card-helpers";
import fixturesModule from "../support/fixtures";
import itemsGridActions from "../../src/components/showcase-items-grid-actions";
import moveDialogHelpers from "../../src/components/showcase-move-dialog-helpers";
import notePickerHelpers from "../../src/components/showcase-note-picker-helpers";
import notePickerView from "../../src/components/showcase-note-picker-view";
import { renderHook } from "../support/solid-testing-library";
import duplicateDialogState from "../../src/components/showcase-duplicate-dialog-state";
import siblingTrayState from "../../src/components/showcase-sibling-tray-state";
import solidHarness from "../support/solid-harness";

const {
    makeCatalogEntry,
    makeCondition,
    makeNote,
    makeShowcase,
    makeShowcaseNode,
  } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  notePickerHelperScenario = function notePickerHelperScenario(): void {
    const setBusy = vi.fn<(value: boolean) => void>(),
      setError = vi.fn<(message: string) => void>(),
      onClose = vi.fn<() => void>(),
      setSelectedIds = vi.fn();

    notePickerHelpers.failPickerAdd("plain failure", setBusy, setError);

    expect(setError).toHaveBeenCalledWith("Could not add the notes.");
    expect(setBusy).toHaveBeenCalledWith(false);

    notePickerHelpers.finishPickerAdd({
      closeAfter: true,
      onClose,
      selection: {
        allVisibleSelected: false,
        selectableVisible: [],
        selectedIds: new Set<number>(),
        setSelectedIds,
        toggle: vi.fn<() => void>(),
        toggleSelectAllVisible: vi.fn<() => void>(),
      },
      setBusy,
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(setSelectedIds).toHaveBeenCalledWith(new Set<number>());
  },
  notePickerTextScenario = function notePickerTextScenario(): void {
    const catalogRule = notePickerHelpers.pickerCatalogRule("catalog", []),
      filteredRule = notePickerHelpers.pickerCatalogRule("notes", [
        makeCondition({ field: "catalog_number" }),
      ]);

    expect(catalogRule).toContain("catalog value");
    expect(filteredRule).toContain("22 matches 22a");
    expect(notePickerHelpers.pickerSortDirection("desc")).toBe("desc");
    expect(notePickerHelpers.pickerSortDirection("asc")).toBe("asc");
  },
  malformedNode = function malformedNode(): ReturnType<
    typeof makeShowcaseNode
  > {
    const node = {
      ...makeShowcaseNode({
        id: 2,
        name: "No children",
        node_type: "grouping",
      }),
      children: undefined,
    };
    return node as unknown as ReturnType<typeof makeShowcaseNode>;
  },
  moveHelperScenario = function moveHelperScenario(): void {
    const category = makeShowcaseNode({
        id: 1,
        name: "Summer",
        node_type: "category",
      }),
      note = makeShowcaseNode({ id: 2, name: undefined, node_type: "note" }),
      rows = moveDialogHelpers.destinationRows(
        [category, malformedNode()],
        note,
      ),
      form = new FormData();
    form.set("showcase-move-destination", "1");

    const [rootRow] = rows,
      emptyRow = moveDialogHelpers.resolveMoveTarget([category], note, form);

    expect(
      moveDialogHelpers.destinationRows([category], category),
    ).toHaveLength(2);
    expect(moveDialogHelpers.moveDialogNote(category)).toContain("top level");
    expect(rootRow.why).toBe("needs a category or grouping");
    expect(emptyRow).toStrictEqual({ parentId: 1, position: 0 });
  },
  moveHelperOutcomeScenario = function moveHelperOutcomeScenario(): void {
    const onClose = vi.fn<() => void>(),
      onFailure = vi.fn<() => void>(),
      setSaving = vi.fn<(value: boolean) => void>(),
      setError = vi.fn<(message: string) => void>(),
      category = makeShowcaseNode({
        id: 1,
        name: "Summer",
        node_type: "category",
      }),
      note = makeShowcaseNode({ id: 2, node_type: "note" }),
      emptyForm = new FormData();

    moveDialogHelpers.moveDialogClose(true, onClose)();
    moveDialogHelpers.reportMoveResult(false, onClose, onFailure);
    moveDialogHelpers.failMove(setSaving, setError);

    expect(onClose).not.toHaveBeenCalled();
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(setSaving).toHaveBeenCalledWith(false);
    expect(setError).toHaveBeenCalledWith(
      "Could not move the item. The card stayed where it was.",
    );
    expect(
      moveDialogHelpers.resolveMoveTarget([category], note, emptyForm),
    ).toStrictEqual({ parentId: undefined, position: 0 });
  },
  duplicateDialogScenario = function duplicateDialogScenario(): void {
    const onClose = vi.fn<() => void>(),
      onDuplicate =
        vi.fn<(showcaseId: number, parentId?: number) => Promise<void>>(),
      source = makeShowcaseNode({
        id: 4,
        name: "Summer",
        node_type: "category",
      }),
      properties = {
        onClose,
        onDuplicate,
        showcases: [makeShowcase({ id: 1, name: "Target" })],
        source,
      },
      { result } = renderHook(() =>
        duplicateDialogState.useShowcaseDuplicateDialogModel(properties),
      ),
      model = result.current;

    expect(model.retryCount).toBe(0);
    expect(model.onClose).toBe(onClose);
    expect(model.onDuplicate).toBe(onDuplicate);
    expect(model.resolvedOnClose).toBe(onClose);

    model.setBusy(true);
    flushStagedWrites();
    expect(model.resolvedOnClose).toBeUndefined();

    model.setBusy(false);
    flushStagedWrites();
    expect(result.current.onClose).toBe(onClose);
  },
  notePickerViewScenario =
    async function notePickerViewScenario(): Promise<void> {
      const onClose = vi.fn<() => void>(),
        references = {
          filterBarReference: { current: null },
          listReference: { current: null },
          panelReference: { current: null },
          selectAllReference: { current: null },
        },
        mount = notePickerView.pickerMountProperties(
          {
            node: undefined,
            onAdd: vi.fn<() => void>(),
            onClose,
          },
          references,
        );

      await expect(
        notePickerView.loadNotesForCollections([]),
      ).resolves.toBeUndefined();
      expect(mount.embedded).toBe(false);
      expect(mount.onClose).toBe(onClose);
    },
  gridActionScenario = function gridActionScenario(): void {
    const moveNode =
        vi.fn<
          (node: ReturnType<typeof makeShowcaseNode>, direction: number) => void
        >(),
      node = makeShowcaseNode({ id: 1, node_type: "note" }),
      actions = itemsGridActions.resolveReorderActions({
        isGroupingParent: true,
        moveNode,
        node,
        onMoveInto: vi.fn<(entry: unknown) => void>(),
        onMoveOut: vi.fn<(entry: unknown) => void>(),
        reorderEnabled: true,
      });

    actions.onMoveDown?.();
    actions.onMoveUp?.();

    expect(moveNode).toHaveBeenNthCalledWith(1, node, 1);
    expect(moveNode).toHaveBeenNthCalledWith(2, node, -1);
  },
  catalogCardHelperScenario = function catalogCardHelperScenario(): void {
    const note = makeNote({
        catalog_number: "22a",
        grade: "66",
        grading_company: "PMG",
      }),
      entry = makeShowcaseNode({
        entry: makeCatalogEntry({ catalog_number: "22a" }),
        id: 3,
        node_type: "catalog_entry",
      });

    expect(
      catalogCardHelpers.renderOptionalCardFace(undefined, "alt"),
    ).toBeUndefined();
    expect(
      catalogCardHelpers.renderOptionalCardFace("", "alt"),
    ).toBeUndefined();
    expect(catalogCardHelpers.resolveActivationLabel(true, "22a")).toBe(
      "Slideshow from 22a",
    );
    expect(catalogCardHelpers.cardLabel(entry)).toContain("22a");
    expect(catalogCardHelpers.gradeOf(note)).toStrictEqual({
      company: "PMG",
      value: "66",
    });
  },
  catalogCardFocusScenario = function catalogCardFocusScenario(): void {
    const target = document.createElement("button");

    document.body.append(target);

    expect(
      catalogCardHelpers.doesFocusCardMenu({
        currentTarget: target,
      } as unknown as Parameters<
        typeof catalogCardHelpers.doesFocusCardMenu
      >[0]),
    ).toBe(false);
    target.remove();
  },
  siblingStateScenario = function siblingStateScenario(): void {
    const onClose = vi.fn<() => void>(),
      node = makeShowcaseNode({ id: 5, node_type: "note" }),
      { result } = renderHook(() =>
        siblingTrayState.useSiblingTrayModel({
          collections: [],
          node,
          onClose,
        }),
      );

    flushStagedWrites();
    expect(result.current.note).toBeUndefined();
    expect(result.current.resources.siblings.data).toStrictEqual([]);
  };

describe("showcase coverage g4 module helpers", () => {
  test("note picker helpers format failures, close, and picker copy", () => {
    expect.hasAssertions();

    notePickerHelperScenario();
  });

  test("note picker helpers cover catalog rule and sort direction copy", () => {
    expect.hasAssertions();

    notePickerTextScenario();
  });

  test("move dialog helpers build destination rows and fallback targets", () => {
    expect.hasAssertions();

    moveHelperScenario();
  });

  test("move dialog helpers report failure and resolve root destinations", () => {
    expect.hasAssertions();

    moveHelperOutcomeScenario();
  });

  test("duplicate dialog state exposes extras and resolves close while busy", () => {
    expect.hasAssertions();

    duplicateDialogScenario();
  });

  test("note picker view handles empty collections and mount properties", async () => {
    expect.hasAssertions();

    await notePickerViewScenario();
  });

  test("grid actions move nodes in both directions", () => {
    expect.hasAssertions();

    gridActionScenario();
  });

  test("catalog card helpers cover optional faces, activation labels, and grades", () => {
    expect.hasAssertions();

    catalogCardHelperScenario();
  });

  test("catalog card helpers report no menu from a lingering target", () => {
    expect.hasAssertions();

    catalogCardFocusScenario();
  });

  test("sibling tray model loads no siblings without a note id", () => {
    expect.hasAssertions();

    siblingStateScenario();
  });
});
