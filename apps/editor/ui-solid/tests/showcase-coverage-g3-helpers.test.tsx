/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/promise-function-async, typescript/require-await, typescript/strict-void-return, unicorn/consistent-function-scoping, unicorn/no-null, unicorn/no-useless-undefined, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name, unicorn-js/name-replacements, vitest/max-expects, vitest/padding-around-all -- Focused helper coverage tests exercise showcase helper modules with minimal typed fixtures and assert observable results. */
import { describe, expect, test, vi } from "vitest";
import act from "./support/solid-act";
import catalogCardFrameModule from "../src/components/showcase-catalog-card-frame";
import catalogCardStateHelpersModule from "../src/components/showcase-catalog-card-state-helpers";
import deferred from "./support/deferred";
import duplicateChoicesModule from "../src/components/showcase-duplicate-choices";
import duplicateDialogHelpersModule from "../src/components/showcase-duplicate-dialog-helpers";
import duplicateModule, {
  type DuplicateTreeState,
} from "../src/lib/showcase-duplicate";
import fixturesModule from "./support/fixtures";
import {
  fireEvent,
  render,
  renderHook,
  screen,
} from "./support/solid-testing-library";
import formStateModule from "../src/components/showcase-catalog-shell-form-state";
import groupingPartsModule from "../src/components/showcase-grouping-parts";
import notePickerAddModule from "../src/components/showcase-note-picker-add";
import notePickerHeader from "../src/components/showcase-note-picker-header";
import showcaseItemMenu from "../src/components/showcase-item-menu";
import reorderableCellHelpersModule from "../src/components/showcase-reorderable-cell-helpers";
import showcaseLayoutControl from "../src/components/showcase-layout-control";
import showcaseScreenHeader from "../src/components/showcase-screen-header";
import showcaseDragDock from "../src/components/showcase-drag-dock";
import showcasePreviewModule from "../src/lib/showcase-preview";
import siblingTrayChromeModule from "../src/components/showcase-sibling-tray-chrome";
import siblingTrayPreviewStateModule from "../src/components/showcase-sibling-tray-preview-state";
import showcaseTrayNoteCardHelpersModule from "../src/components/showcase-tray-note-card-helpers";
import solidHarness from "./support/solid-harness";
import springDrawerHelpersModule from "../src/components/showcase-spring-drawer-helpers";
import springDrawerRowsModule from "../src/components/showcase-spring-drawer-rows";
import stageGridCallbacksModule from "../src/components/use-showcase-stage-grid-callbacks";
import stageHeaderPropertiesModule from "../src/components/showcase-screen-stage-header-properties";
import stagePropertiesModule from "../src/components/showcase-screen-stage-properties";
import type DomainTypes from "../src/types/domain";
import { type Setter, createSignal } from "solid-js";
import renderInRouter from "./support/render-in-router";

const {
    makeCatalogEntry,
    makeImage,
    makeNote,
    makeShowcase,
    makeShowcaseNode,
  } = fixturesModule,
  { ShowcaseDuplicateChoices } = duplicateChoicesModule,
  { CatalogCardFrame } = catalogCardFrameModule,
  { ShowcaseTrayHeader } = siblingTrayChromeModule,
  { GroupingContent } = groupingPartsModule,
  ShowcaseDragDock = showcaseDragDock,
  ShowcaseNotePickerHeader = notePickerHeader,
  ShowcaseItemMenu = showcaseItemMenu,
  ShowcaseScreenHeader = showcaseScreenHeader,
  ShowcaseLayoutControl = showcaseLayoutControl,
  SpringDrawerContent = springDrawerRowsModule,
  { flushStagedWrites } = solidHarness,
  formEvent = function formEvent(): LockedDOMFormEvent {
    return new Event("submit", {
      cancelable: true,
    }) as unknown as LockedDOMFormEvent;
  },
  keyboardEvent = function keyboardEvent(
    key: string,
  ): LockedDOMKeyboardEvent<LockedHTMLInputElement> {
    return {
      key,
      preventDefault: vi.fn<() => void>(),
      stopPropagation: vi.fn<() => void>(),
    } as unknown as LockedDOMKeyboardEvent<LockedHTMLInputElement>;
  },
  dragEvent = function dragEvent(): LockedDOMDragEvent {
    return new Event("drag") as unknown as LockedDOMDragEvent;
  };

describe("showcase coverage helpers: reorderable cell and spring drawer", () => {
  test("reorder cell handlers forward callbacks and disable cleanly", () => {
    expect.hasAssertions();

    const event = dragEvent(),
      targetChildren = [makeShowcaseNode({ id: 2 })],
      clear = vi.fn(),
      handleDragLeave = vi.fn(),
      handleDragOver = vi.fn(),
      handleDragStart = vi.fn(),
      handleDrop = vi.fn(),
      disabled = reorderableCellHelpersModule.reorderCellHandlers({
        clear: undefined,
        container: false,
        enabled: false,
        handleDragLeave: undefined,
        handleDragOver: undefined,
        handleDragStart: undefined,
        handleDrop: undefined,
        nodeId: 1,
        targetChildren: [],
      }),
      handlers = reorderableCellHelpersModule.reorderCellHandlers({
        clear,
        container: true,
        enabled: true,
        handleDragLeave,
        handleDragOver,
        handleDragStart,
        handleDrop,
        nodeId: 7,
        targetChildren,
      });

    expect(disabled).toStrictEqual({
      onDragEnd: undefined,
      onDragLeave: undefined,
      onDragOver: undefined,
      onDragStart: undefined,
      onDrop: undefined,
    });
    handlers.onDragEnd?.();
    handlers.onDragLeave?.(event);
    handlers.onDragOver?.(event);
    handlers.onDragStart?.(event);
    handlers.onDrop?.(event);

    expect(clear).toHaveBeenCalledTimes(1);
    expect(handleDragLeave).toHaveBeenCalledWith(event, 7);
    expect(handleDragOver).toHaveBeenCalledWith(event, 7, { container: true });
    expect(handleDragStart).toHaveBeenCalledWith(event, 7);
    expect(handleDrop).toHaveBeenCalledWith(event, 7, {
      children: targetChildren,
    });
  });

  test("reorder cell content renders bars, titles, and embedded renderers", () => {
    expect.hasAssertions();

    const capturedRender: {
      grip?: ReadonlyContent;
      menu?: ReadonlyContent;
    } = {};

    const barView = render(() =>
      reorderableCellHelpersModule.reorderCellContent({
        children: <span class="card-body">Body</span>,
        embedded: false,
        grip: <span class="grip">Grip</span>,
        menu: <button type="button">Menu</button>,
        title: "Card title",
      }),
    );

    expect(screen.getByText("Card title")).toHaveClass(
      "showcase-reorder-title",
    );
    expect(
      barView.container.querySelector(".showcase-reorder-bar"),
    ).not.toBeNull();
    barView.unmount();

    const noTitleView = render(() =>
      reorderableCellHelpersModule.reorderCellContent({
        children: <span class="card-body">Body</span>,
        embedded: false,
        grip: "Grip",
        menu: undefined,
        title: undefined,
      }),
    );

    expect(
      noTitleView.container.querySelector(".showcase-reorder-title"),
    ).toBeNull();
    noTitleView.unmount();

    const embeddedView = render(() =>
      reorderableCellHelpersModule.reorderCellContent({
        children: (renderArguments) => {
          capturedRender.grip = renderArguments.grip;
          capturedRender.menu = renderArguments.menu;
          return (
            <span class="embedded-card">
              {renderArguments.grip}
              {renderArguments.menu}
            </span>
          );
        },
        embedded: true,
        grip: <span class="grip">Grip</span>,
        menu: <button type="button">Menu</button>,
        title: "Ignored title",
      }),
    );

    expect(
      embeddedView.container.querySelector(".showcase-reorder-bar"),
    ).toBeNull();
    expect(
      embeddedView.container.querySelector(".embedded-card"),
    ).not.toBeNull();
    expect(capturedRender.grip).toBeDefined();
    expect(capturedRender.menu).toBeDefined();
    embeddedView.unmount();

    const plain = render(() =>
      reorderableCellHelpersModule.reorderCellContent({
        children: <span class="plain-card">Plain</span>,
        embedded: true,
        grip: "Grip",
        menu: undefined,
        title: undefined,
      }),
    );

    expect(plain.getByText("Plain")).toBeInTheDocument();
  });

  test("spring drawer helpers classify targets and classes", () => {
    expect.hasAssertions();

    const note = makeShowcaseNode({ id: 3, node_type: "note" }),
      target = { childId: 3, parentId: 5, placement: "into" as const },
      active = springDrawerHelpersModule;

    expect(active.isDrawerEmptyTarget(true, target, 5)).toBe(true);
    expect(active.isDrawerEmptyTarget(false, target, 5)).toBe(false);
    expect(active.emptyClassName(true)).toBe(" showcase-spring-empty--target");
    expect(active.emptyClassName(false)).toBe("");
    expect(active.rowPlacement(target, note, 5)).toBe("into");
    expect(active.rowPlacement(undefined, note, 5)).toBeUndefined();
    expect(active.rowDropClassName("after")).toBe(
      " showcase-spring-row--drop-after",
    );
    expect(active.rowDropClassName(undefined)).toBe("");
    expect(active.rowSourceClassName(3, 3)).toBe(
      " showcase-spring-row--source",
    );
    expect(active.rowSourceClassName(2, 3)).toBe("");
    expect(active.groupingIntoClassName(target, 5)).toBe(
      " showcase-spring-into--target",
    );
    expect(active.surfaceClassName(true)).toBe(
      " showcase-spring-drawer--target",
    );
  });

  test("spring drawer content renders an empty target state", () => {
    expect.hasAssertions();

    render(() => (
      <SpringDrawerContent
        draggedId={undefined}
        drawerTarget={undefined}
        empty
        emptyTarget
        items={[]}
        onDragOverInto={vi.fn()}
        onDragOverRow={vi.fn()}
        onDropInto={vi.fn()}
        onDropRow={vi.fn()}
        parentId={5}
      />
    ));

    expect(
      screen.getByText("Empty — release to move the card inside"),
    ).toHaveClass("showcase-spring-empty", "showcase-spring-empty--target");
  });
});

describe("showcase coverage helpers: catalog shell form state", () => {
  test("editing shell fields clears blank catalog numbers", () => {
    expect.hasAssertions();

    const { result } = renderHook(() =>
      formStateModule.useCatalogShellFields(
        makeCatalogEntry({ catalog_number: "22a", denomination: "1 leu" }),
      ),
    );
    const fields = result.current;

    expect(fields.isEditing).toBe(true);
    expect(fields.catalogNumbers).toStrictEqual(["22a"]);

    act(() => {
      fields.onCatalogsChange(" ".repeat(3));
    });
    flushStagedWrites();

    expect(fields.catalogs).toBe(" ".repeat(3));
    expect(fields.catalogNumbers).toStrictEqual([]);
    expect(fields.entryCount).toBe(0);
  });

  test("shell status rejects empty submits and reports thrown errors", async () => {
    expect.hasAssertions();

    const onAdd = vi
        .fn<(entries: readonly DomainTypes.CatalogEntry[]) => Promise<void>>()
        .mockRejectedValueOnce(new Error("Catalog busy")),
      onClose = vi.fn<() => void>(),
      { result } = renderHook(() => {
        const fields = formStateModule.useCatalogShellFields(undefined),
          status = formStateModule.useCatalogShellStatus(
            { onAdd, onClose },
            fields,
          );
        return { fields, status };
      }),
      { fields, status } = result.current,
      emptySubmit = formEvent();

    expect(status.canSubmit).toBe(false);
    await act(async () => {
      await status.submit(emptySubmit);
    });
    expect(emptySubmit.defaultPrevented).toBe(true);
    expect(onAdd).not.toHaveBeenCalled();

    act(() => {
      fields.onCatalogsChange("22a, 23");
    });
    expect(status.canSubmit).toBe(true);
    await act(async () => {
      await status.submit(formEvent());
    });
    expect(status.error).toBe("Catalog busy");
    expect(status.busy).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("shell status falls back on non-error failures and guards busy submits", async () => {
    expect.hasAssertions();

    const rejectAdd = vi
        .fn<(entries: readonly DomainTypes.CatalogEntry[]) => Promise<void>>()
        .mockRejectedValueOnce("plain failure"),
      { result: rejectResult } = renderHook(() => {
        const fields = formStateModule.useCatalogShellFields(undefined),
          status = formStateModule.useCatalogShellStatus(
            { onAdd: rejectAdd },
            fields,
          );
        return { fields, status };
      }),
      rejectFields = rejectResult.current.fields,
      rejectStatus = rejectResult.current.status;

    act(() => {
      rejectFields.onCatalogsChange("5");
    });
    await act(async () => {
      await rejectStatus.submit(formEvent());
    });
    expect(rejectStatus.error).toBe("Could not add the placeholders.");

    const gate = deferred<boolean>(),
      onAdd = vi.fn<
        (entries: readonly DomainTypes.CatalogEntry[]) => Promise<void>
      >(async () => {
        await gate.promise;
      }),
      onClose = vi.fn<() => void>(),
      { result } = renderHook(() => {
        const fields = formStateModule.useCatalogShellFields(undefined),
          status = formStateModule.useCatalogShellStatus(
            { onAdd, onClose },
            fields,
          );
        return { fields, status };
      }),
      { fields, status } = result.current;

    act(() => {
      fields.onCatalogsChange("7");
    });
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = status.submit(formEvent());
    });
    expect(status.busy).toBe(true);
    await act(async () => {
      await status.submit(formEvent());
    });
    expect(onAdd).toHaveBeenCalledTimes(1);

    await act(async () => {
      gate.resolve(true);
      await pending;
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("showcase coverage helpers: duplicate dialogs", () => {
  test("duplicate submit targets reject missing or invalid selections", () => {
    expect.hasAssertions();

    expect(
      duplicateDialogHelpersModule.duplicateSubmitTarget({
        busy: false,
        isGrouping: false,
        parentId: undefined,
        selectedId: undefined,
      }),
    ).toBeUndefined();
    expect(
      duplicateDialogHelpersModule.duplicateSubmitTarget({
        busy: true,
        isGrouping: false,
        parentId: undefined,
        selectedId: 3,
      }),
    ).toBeUndefined();
    expect(
      duplicateDialogHelpersModule.duplicateSubmitTarget({
        busy: false,
        isGrouping: true,
        parentId: undefined,
        selectedId: 3,
      }),
    ).toBeUndefined();
    expect(
      duplicateDialogHelpersModule.duplicateSubmitTarget({
        busy: false,
        isGrouping: true,
        parentId: 9,
        selectedId: 3,
      }),
    ).toStrictEqual({ parentId: 9, selectedId: 3 });
  });

  test("duplicate request reports non-error failures", async () => {
    expect.hasAssertions();

    const onDuplicate = vi
        .fn<(showcaseId: number, parentId?: number) => Promise<void>>()
        .mockRejectedValueOnce("plain failure"),
      setBusy = vi.fn<(busy: boolean) => void>(),
      setError = vi.fn<(message: string) => void>();

    await duplicateDialogHelpersModule.performDuplicateRequest({
      noun: "grouping",
      onDuplicate,
      setBusy,
      setError,
      target: { parentId: undefined, selectedId: 3 },
    });

    expect(setError).toHaveBeenLastCalledWith(
      "Could not duplicate the grouping.",
    );
    expect(setBusy).toHaveBeenLastCalledWith(false);
  });

  test("prepared tree query loads on changes and ignores clearing the query", () => {
    expect.hasAssertions();

    const setTree =
        vi.fn<
          (
            value:
              | DuplicateTreeState
              | ((previous: DuplicateTreeState) => DuplicateTreeState),
          ) => void
        >(),
      setParentId =
        vi.fn<
          (
            value?:
              | number
              | ((previous: number | undefined) => number | undefined),
          ) => void
        >(),
      [queryKey, setQueryKey] = createSignal<string | undefined>("showcase-1");

    renderHook(() => {
      duplicateDialogHelpersModule.usePreparedTreeQuery(
        queryKey,
        setTree,
        setParentId as unknown as Setter<number | undefined>,
      );
      return null;
    });
    flushStagedWrites();

    expect(setTree).toHaveBeenCalledWith({
      choices: [],
      error: "",
      status: "loading",
    });
    expect(setParentId).toHaveBeenCalledWith(undefined);

    act(() => {
      setQueryKey(undefined);
    });
    flushStagedWrites();

    expect(setTree).toHaveBeenCalledTimes(1);
  });

  test("duplicate choices allow selecting a target showcase", () => {
    expect.hasAssertions();

    const onSelect = vi.fn<(showcaseId: number) => void>();
    render(() => (
      <ShowcaseDuplicateChoices
        busy={false}
        headingId="duplicate-heading"
        isGrouping
        onSelect={onSelect}
        selectedId={undefined}
        showcases={[makeShowcase({ id: 3, name: "Target" })]}
        source={makeShowcaseNode({ category_id: 1, id: 4 })}
      />
    ));

    fireEvent.click(screen.getByRole("radio"));

    expect(onSelect).toHaveBeenCalledWith(3);
    expect(screen.getByText("Target")).toBeInTheDocument();
  });

  test("duplicate module helpers stay consistent", () => {
    expect.hasAssertions();

    expect(
      duplicateModule.placesCategory(makeShowcase({ category_ids: [4] }), 4),
    ).toBe(true);
  });
});

describe("showcase coverage helpers: sibling tray and grouping parts", () => {
  test("sibling preview controls guard missing previews and select sides", () => {
    expect.hasAssertions();

    const note = makeNote({
        id: 100,
        images: [
          makeImage({
            localPath: "/api/images/notes/100/front.jpg",
            type: "front",
            variant: "full",
          }),
          makeImage({
            localPath: "/api/images/notes/100/back.jpg",
            type: "back",
            variant: "full",
          }),
        ],
        updated_at: "rev-100",
      }),
      items = showcasePreviewModule.getSiblingPreviewItems([note]),
      { result } = renderHook(() => {
        const controls =
            siblingTrayPreviewStateModule.useSiblingTrayPreviewControls(items),
          siblings = siblingTrayPreviewStateModule.useSiblingTrayPreviewItems([
            note,
          ]);
        return { controls, siblings };
      }),
      { controls, siblings } = result.current;

    expect(siblings()).toHaveLength(2);
    act(() => {
      controls.openPreview(makeNote({ id: 999 }), "front", undefined);
      controls.stepPreview(1);
      controls.selectPreviewSide("front");
    });

    expect(controls.previewIndex).toBeUndefined();
    expect(controls.previewItem).toBeUndefined();

    act(() => {
      controls.openPreview(note, "front", document.createElement("button"));
    });
    expect(controls.previewIndex).toBe(0);
    expect(controls.previewItem?.kind).toBe("front");

    act(() => {
      controls.selectPreviewSide("back");
    });
    expect(controls.previewIndex).toBe(1);
  });

  test("sibling tray header closes through its close button", () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>();
    render(() => (
      <ShowcaseTrayHeader
        note={makeNote({ catalog_number: "22a", denomination: "1 leu" })}
        onClose={onClose}
        subtitle="1 sibling · 2 available"
        titleId="tray-title"
      />
    ));

    expect(screen.getByText("1 sibling · 2 available")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close compare tray" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("grouping content renders the spring meter in rail and labels layouts", () => {
    expect.hasAssertions();

    const view = render(() => (
      <>
        <GroupingContent
          action={<span>Action</span>}
          cover={<span>Cover</span>}
          nodeName="Group"
          rail
          springing
          summary={<span class="summary">3 notes</span>}
          total={3}
        />
        <GroupingContent
          action={<span>Action</span>}
          cover={<span>Cover</span>}
          nodeName="Group"
          rail={false}
          springing={false}
          summary={<span class="summary">3 notes</span>}
          total={3}
        />
      </>
    ));

    expect(view.getAllByText("Group")).toHaveLength(2);
    expect(
      view.container.querySelectorAll(".showcase-spring-meter"),
    ).toHaveLength(1);
    expect(view.getAllByText("3 notes")).toHaveLength(2);
  });
});

describe("showcase coverage helpers: stages and picker helpers", () => {
  test("stage grid callbacks guard early moves and forward present and rename", async () => {
    expect.hasAssertions();

    const handleMoveNode = vi.fn<
        (
          sourceId: number,
          parentId: number | undefined,
          position: number,
        ) => Promise<boolean>
      >(async () => true),
      openPresentation = vi.fn<(nodeId?: number) => void>(),
      openRename = vi.fn<(node: DomainTypes.ShowcaseNode) => void>(),
      properties = {
        actions: { handleMoveNode },
        dialogs: { openRename },
        dnd: {},
        noteEditor: {},
        preview: { openPresentation },
        view: {},
      },
      early: { result?: boolean | Promise<boolean> } = {},
      { result } = renderHook(() => {
        const callbacks = stageGridCallbacksModule.useStageGridCallbacks(
          properties as never,
        );
        early.result = callbacks.onMove(1, undefined, 0);
        return callbacks;
      });

    await expect(Promise.resolve(early.result)).resolves.toBe(false);
    expect(handleMoveNode).not.toHaveBeenCalled();

    const node = makeShowcaseNode({
      id: 8,
      name: "Group",
      node_type: "grouping",
    });
    await expect(Promise.resolve(result.current.onMove(2, 5, 1))).resolves.toBe(
      true,
    );
    expect(handleMoveNode).toHaveBeenCalledWith(2, 5, 1);

    result.current.onPresent?.(node);
    result.current.onRenameGrouping(node);
    expect(openPresentation).toHaveBeenCalledWith(8);
    expect(openRename).toHaveBeenCalledWith(node);
  });

  test("stage header Escape cancels a rename", () => {
    expect.hasAssertions();

    const cancelRename = vi.fn<() => void>(),
      handlers = stageHeaderPropertiesModule.stageHeaderHandlerProperties({
        name: { cancelRename },
      } as never),
      event = keyboardEvent("Escape");

    handlers.onNameKeyDown(event);

    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(cancelRename).toHaveBeenCalledTimes(1);
  });

  test("stage filter focus handler focuses the first card", () => {
    expect.hasAssertions();

    const focusCardAt = vi.fn<(cardIndex: number) => void>(),
      handlers = stagePropertiesModule.stageFilterHandlerProperties({
        focusCardAt,
        preview: { openPresentation: vi.fn() },
        setCardFilter: vi.fn(),
        setCatalogLayout: vi.fn(),
        setPhotoSize: vi.fn(),
      } as never);

    handlers.onFocusFirstCard();

    expect(focusCardAt).toHaveBeenCalledWith(0);
  });

  test("note picker add handler ignores empty and busy selections", async () => {
    expect.hasAssertions();

    const onAdd = vi.fn<
        (
          noteIds: readonly number[],
          notes: readonly DomainTypes.Note[],
          mode: string,
        ) => Promise<void>
      >(async () => undefined),
      onClose = vi.fn<() => void>(),
      emptyOptions = {
        busy: false,
        mode: "notes",
        notes: [],
        onAdd,
        onClose,
        selection: { selectedIds: new Set<number>() },
        setAddError: vi.fn(),
        setBusy: vi.fn(),
      },
      busyOptions = {
        ...emptyOptions,
        busy: true,
        selection: { selectedIds: new Set<number>([4]) },
      };

    await notePickerAddModule.createPickerAddHandler(emptyOptions as never)(
      false,
    );
    await notePickerAddModule.createPickerAddHandler(busyOptions as never)(
      false,
    );

    expect(onAdd).not.toHaveBeenCalled();
  });

  test("note picker add options expose model state and defaults", () => {
    expect.hasAssertions();

    const note = makeNote({ id: 4 }),
      onAdd = vi.fn(),
      onClose = vi.fn(),
      setAddError = vi.fn(),
      setBusy = vi.fn(),
      selection = { selectedIds: new Set<number>([4]) },
      properties = { onAdd, onClose },
      model = {
        selection,
        sources: { notesState: { data: [note] } },
        state: {
          actionsState: { addError: "", busy: true, setAddError, setBusy },
        },
      },
      options = notePickerAddModule.pickerAddOptions(
        properties as never,
        model as never,
      );

    expect(options.busy).toBe(true);
    expect(options.mode).toBe("notes");
    expect(options.notes).toStrictEqual([note]);
    expect(options.selection).toBe(selection);
    expect(options.setAddError).toBe(setAddError);
    expect(options.setBusy).toBe(setBusy);
    expect(options.onAdd).toBe(onAdd);
    expect(options.onClose).toBe(onClose);
  });

  test("catalog card handlers open entries through present and ignore flip without a back", () => {
    expect.hasAssertions();

    const node = makeShowcaseNode({
        entry: makeCatalogEntry({ catalog_number: "22a" }),
        id: 20,
        node_type: "catalog_entry",
      }),
      onPresent = vi.fn<(node: DomainTypes.ShowcaseNode) => void>(),
      onOpenNote = vi.fn<() => void>(),
      controls = {
        flipped: false,
        focusCardButton: vi.fn(),
        setFlipped: vi.fn(),
      },
      handlers = catalogCardStateHelpersModule.createCatalogCardHandlers(
        { node, onOpenNote, onPresent },
        { entry: true, hasDistinctBack: false } as never,
        controls as never,
      );

    handlers.openBody();
    handlers.handleFlipToggle(true);

    expect(onPresent).toHaveBeenCalledWith(node);
    expect(onOpenNote).not.toHaveBeenCalled();
    expect(controls.setFlipped).not.toHaveBeenCalled();
    expect(controls.focusCardButton).not.toHaveBeenCalled();
  });
});

describe("showcase coverage helpers: small components", () => {
  test("catalog card frame forwards a function ref", () => {
    expect.hasAssertions();

    const reference =
      vi.fn<(element: LockedHTMLButtonElement | null) => void>();
    render(() => (
      <CatalogCardFrame
        buttonRef={reference}
        describedBy="notes-id"
        label="Card body"
        node={makeShowcaseNode({ id: 12 })}
        state="unseen"
        variant="labels"
      >
        Card
      </CatalogCardFrame>
    ));

    expect(reference).toHaveBeenCalledWith(expect.any(HTMLButtonElement));
    expect(screen.getByRole("button", { name: "Card body" })).toHaveClass(
      "showcase-card--labels",
    );
  });

  test("screen header shows an alert for a rename error", () => {
    expect.hasAssertions();

    render(() => (
      <ShowcaseScreenHeader
        actionItems={[]}
        nameDraft=""
        nameError="Name is required"
        nameFieldRef={{ current: null }}
        nameTitleButtonRef={{ current: null }}
        onCancelRename={vi.fn()}
        onDraftChange={vi.fn()}
        onNameKeyDown={vi.fn()}
        onStartRename={vi.fn()}
        onSubmitName={vi.fn()}
        renamingName={false}
        savingName={false}
        showcase={undefined}
        showcaseName="Summer"
      />
    ));

    expect(screen.getByRole("alert")).toHaveTextContent("Name is required");
  });

  test("drag dock removes its target highlight on drag leave", () => {
    expect.hasAssertions();

    render(() => (
      <ShowcaseDragDock
        displayPath={[
          makeShowcaseNode({
            id: 3,
            name: "Category 3",
            node_type: "category",
          }),
        ]}
        onDropAtLevel={vi.fn()}
        outcomeLabel="Move to end"
      />
    ));

    const button = screen.getByRole("button", { name: "Category 3" });
    fireEvent.dragOver(button);
    expect(button).toHaveClass("is-target");

    fireEvent.dragLeave(button);
    expect(button).not.toHaveClass("is-target");
    expect(screen.getByText("Move to end")).toBeInTheDocument();
  });

  test("tray note helpers accept string tags", () => {
    expect.hasAssertions();

    expect(
      showcaseTrayNoteCardHelpersModule.tagNames({
        tags: ["rare", { id: 2, name: "silver" }, ""],
      } as never),
    ).toStrictEqual(["rare", "silver"]);
  });

  test("note picker header renders sort controls and reports toggles", () => {
    expect.hasAssertions();

    const onToggleSort = vi.fn<(key: string) => void>(),
      onToggleSelectAll = vi.fn<() => void>();
    render(() => (
      <ShowcaseNotePickerHeader
        allVisibleSelected={false}
        catalogFinder={false}
        onToggleSelectAll={onToggleSelectAll}
        onToggleSort={onToggleSort}
        scrollbarWidth={10}
        selectAllRef={{ current: null }}
        selectableCount={2}
        singleSelect={false}
        sortDirection="asc"
        sortKey="denomination"
      />
    ));

    fireEvent.click(screen.getByRole("button", { name: "Sort by Catalog" }));

    expect(onToggleSort).toHaveBeenCalledWith("catalog_number");
    expect(
      screen.getByRole("button", { name: "Sort by Note, ascending" }),
    ).toBeInTheDocument();
  });

  test("layout control lists both card layouts and reports a change", () => {
    expect.hasAssertions();

    const onChange = vi.fn<(value: string) => void>();
    render(() => <ShowcaseLayoutControl onChange={onChange} value="labels" />);

    fireEvent.click(screen.getByRole("radio", { name: "Auction rail" }));

    expect(onChange).toHaveBeenCalledWith("rail");
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });
  test("item menu executes its keyboard navigation handler", () => {
    expect.hasAssertions();

    renderInRouter(() => (
      <ShowcaseItemMenu label="Card" onAddNote={vi.fn()} onRemove={vi.fn()} />
    ));

    fireEvent.click(screen.getByRole("button", { name: "Actions for Card" }));
    const menu = screen.getByRole("menu", { name: "Actions for Card" });
    fireEvent.keyDown(menu, { key: "End" });

    expect(
      screen.getByRole("menuitem", { name: "Remove from showcase…" }),
    ).toHaveFocus();
  });
});
