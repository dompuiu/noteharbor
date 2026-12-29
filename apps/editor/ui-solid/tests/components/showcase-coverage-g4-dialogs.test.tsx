/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-function-scoping, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/padding-around-all -- Focused dialog coverage drives real forms with minimal props and literal fixture ids. */
import type { ComponentProps } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../support/solid-testing-library";
import ShowcaseAddDialog from "../../src/components/showcase-add-dialog";
import ShowcaseCatalogShellForm from "../../src/components/showcase-catalog-shell-form";
import ShowcaseNameDialog from "../../src/components/showcase-name-dialog";
import SiblingTraySurface from "../../src/components/showcase-sibling-tray-parts";
import addDialogForm from "../../src/components/showcase-add-dialog-form";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";

type TrayModel = ComponentProps<typeof SiblingTraySurface>["model"];

const { makeCategory, makeCollection, makeImage, makeNote, makeShowcaseNode } =
    fixturesModule,
  noop = function noop(): void {
    return undefined;
  },
  requireFormFor = function requireFormFor(element: HTMLElement): Element {
    const form = element.closest("form");

    if (!form) {
      throw new Error("expected form");
    }
    return form;
  },
  groupingFormErrorScenario =
    async function groupingFormErrorScenario(): Promise<void> {
      const onAdd = vi
          .fn<(name: string) => Promise<void>>()
          .mockRejectedValue(new Error("Grouping failed")),
        onClose = vi.fn<() => void>();

      render(() => (
        <addDialogForm.GroupingNameForm onAdd={onAdd} onClose={onClose} />
      ));

      fireEvent.input(screen.getByLabelText("Grouping name"), {
        target: { value: "Kingdom" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Add grouping" }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent("Grouping failed");
      });
      expect(onAdd).toHaveBeenCalledWith("Kingdom");
      expect(onClose).not.toHaveBeenCalled();
    },
  groupingFormFallbackScenario =
    async function groupingFormFallbackScenario(): Promise<void> {
      const onAdd = vi
        .fn<(name: string) => Promise<void>>()
        .mockRejectedValue("plain grouping failure");

      render(() => <addDialogForm.GroupingNameForm onAdd={onAdd} />);

      fireEvent.input(screen.getByLabelText("Grouping name"), {
        target: { value: "Kingdom" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Add grouping" }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "Could not add the grouping.",
        );
      });
    },
  groupingFormGuardsScenario = function groupingFormGuardsScenario(): void {
    const onAdd = vi.fn<(name: string) => Promise<void>>(),
      onClose = vi.fn<() => void>();

    render(() => (
      <addDialogForm.GroupingNameForm onAdd={onAdd} onClose={onClose} />
    ));

    const input = screen.getByLabelText("Grouping name");

    expect(screen.getByRole("button", { name: "Add grouping" })).toBeDisabled();
    fireEvent.submit(requireFormFor(input));
    expect(onAdd).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  },
  addDialogScenario = async function addDialogScenario(): Promise<void> {
    const onClose = vi.fn<() => void>(),
      parent = makeShowcaseNode({
        id: 10,
        name: "Summer",
        node_type: "category",
      });

    render(() => (
      <ShowcaseAddDialog
        initialMode="grouping"
        onAddGrouping={vi.fn<() => void>()}
        onAddNotes={vi.fn<() => void>()}
        onAddShells={vi.fn<() => void>()}
        onClose={onClose}
        parent={parent}
      />
    ));

    expect(
      screen.getByRole("dialog", { name: "Add to “Summer”" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("tablist", { name: "What to add" })).getAllByRole(
        "tab",
      ),
    ).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Close add dialog" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(2);
    });
  },
  catalogShellErrorScenario =
    async function catalogShellErrorScenario(): Promise<void> {
      const onAdd = vi
          .fn<(entries: readonly unknown[]) => Promise<void>>()
          .mockRejectedValue("plain shell failure"),
        onClose = vi.fn<() => void>();

      render(() => (
        <ShowcaseCatalogShellForm
          onAdd={onAdd}
          onClose={onClose}
          parentLabel="Summer"
        />
      ));

      fireEvent.input(screen.getByLabelText("Catalog numbers"), {
        target: { value: "22a" },
      });
      fireEvent.input(screen.getByLabelText("Issue date"), {
        target: { value: "1917" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Add 1 placeholder" }),
      );

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "Could not add the placeholders.",
        );
      });
      expect(onAdd).toHaveBeenCalledWith([
        {
          catalog_number: "22a",
          denomination: "",
          issue_date: "1917",
          notes: "",
          source: "",
        },
      ]);
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(onClose).toHaveBeenCalledTimes(1);
    },
  nameDialogCancelScenario = function nameDialogCancelScenario(): void {
    const onSubmit = vi.fn<(name: string) => Promise<void>>(),
      onClose = vi.fn<() => void>();

    render(() => (
      <ShowcaseNameDialog
        label="Category name"
        onClose={onClose}
        onSubmit={onSubmit}
        title="New category"
      />
    ));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.submit(requireFormFor(screen.getByLabelText("Category name")));
    expect(onSubmit).not.toHaveBeenCalled();
  },
  nameDialogErrorScenario =
    async function nameDialogErrorScenario(): Promise<void> {
      const onSubmit = vi
          .fn<(name: string) => Promise<void>>()
          .mockRejectedValue("plain name failure"),
        onClose = vi.fn<() => void>();

      render(() => (
        <ShowcaseNameDialog
          initialValue="Summer"
          label="Category name"
          onClose={onClose}
          onSubmit={onSubmit}
          title="Rename category"
        />
      ));

      fireEvent.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          "Could not save the name.",
        );
      });
      expect(onSubmit).toHaveBeenCalledWith("Summer");
      expect(onClose).not.toHaveBeenCalled();
    },
  nameDialogDoubleDeleteScenario =
    async function nameDialogDoubleDeleteScenario(): Promise<void> {
      const pendingDelete = deferred<undefined>(),
        onDeleteSuggestion = vi
          .fn<(suggestion: unknown) => Promise<void>>()
          .mockReturnValue(pendingDelete.promise),
        summer = makeCategory({ id: 1, name: "Summer", showcase_count: 0 }),
        winter = makeCategory({ id: 2, name: "Winter", showcase_count: 0 });

      render(() => (
        <ShowcaseNameDialog
          label="Category name"
          onDeleteSuggestion={onDeleteSuggestion}
          onSubmit={vi.fn<() => void>()}
          suggestions={[summer, winter]}
          title="New category"
        />
      ));

      const input = screen.getByRole("combobox", { name: "Category name" });

      fireEvent.click(input);
      expect(
        screen.getByRole("option", { name: "Summer" }),
      ).toBeInTheDocument();
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Delete" });
      await waitFor(() => {
        expect(onDeleteSuggestion).toHaveBeenCalledTimes(1);
      });
      fireEvent.keyDown(input, { key: "Escape" });
      fireEvent.click(input);
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "ArrowDown" });
      fireEvent.keyDown(input, { key: "Delete" });
      await waitFor(() => {
        expect(onDeleteSuggestion).toHaveBeenCalledTimes(1);
      });
      pendingDelete.resolve(undefined);
      await pendingDelete.promise;
    },
  makeTrayModel = function makeTrayModel(
    overrides: Readonly<{
      readonly selectedId?: number;
      readonly openPreview?: (
        sibling: unknown,
        kind: string,
        trigger: unknown,
      ) => void;
      readonly onClose?: () => void;
      readonly onReplace?: (note: unknown) => Promise<void> | void;
    }> = {},
  ): TrayModel {
    const currentNote = makeNote({
        id: 101,
        images: [
          makeImage({
            localPath: "/current-front.jpg",
            type: "front",
            variant: "thumbnail",
          }),
        ],
        owned: true,
      }),
      siblingNote = makeNote({
        id: 201,
        images: [
          makeImage({
            localPath: "/sibling-back.jpg",
            type: "back",
            variant: "thumbnail",
          }),
        ],
        owned: true,
      }),
      item = {
        alt: "Sibling, Back",
        kind: "back" as const,
        label: "Back",
        nodeId: siblingNote.id,
        note: siblingNote,
        noteId: siblingNote.id,
        noteLabel: "Sibling",
        src: "/sibling-back.jpg",
        thumb: "/sibling-back.jpg",
      };

    return {
      interaction: {
        panelReference: { current: null },
        replaceButtonReference: { current: null },
        replacing: false,
        selectSibling: noop,
        selectedId: overrides.selectedId,
        setReplacing: noop,
        setSelectedId: noop,
        titleId: "tray-title",
      },
      note: currentNote,
      preview: {
        closePreview: noop,
        jumpPreview: noop,
        openPreview:
          overrides.openPreview ??
          function rejectOpenPreview(): void {
            throw new Error("unexpected preview open");
          },
        previewIndex: undefined,
        previewItem: undefined,
        selectPreviewSide: noop,
        stepPreview: noop,
      },
      properties: {
        collections: [makeCollection({ id: 1, name: "Alpha" })],
        node: makeShowcaseNode({
          id: 5,
          node_type: "note",
          note: currentNote,
          note_id: currentNote.id,
        }),
        onClose: overrides.onClose ?? noop,
        onReplace: overrides.onReplace,
      },
      resources: {
        previewItems: [item],
        siblings: {
          data: [siblingNote],
          error: "",
          loading: false,
          reload: noop,
          reloadToken: 0,
        },
      },
    } as unknown as TrayModel;
  },
  siblingBackPreviewScenario = function siblingBackPreviewScenario(): void {
    const onClose = vi.fn<() => void>(),
      openPreview =
        vi.fn<(sibling: unknown, kind: string, trigger: unknown) => void>(),
      model = makeTrayModel({ onClose, openPreview });

    render(() => <SiblingTraySurface model={model} />);

    expect(
      screen.getByRole("dialog", { name: "Untitled note" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "View images of Untitled note" }),
    );
    expect(openPreview).toHaveBeenCalledWith(
      expect.objectContaining({ id: 201 }),
      "back",
      expect.any(HTMLElement),
    );
    fireEvent.click(screen.getByRole("button", { name: "Close compare tray" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  },
  siblingReplaceGuardScenario =
    async function siblingReplaceGuardScenario(): Promise<void> {
      const onReplace = vi.fn<(note: unknown) => Promise<void> | void>(),
        model = makeTrayModel({ onReplace, selectedId: 201 });

      render(() => <SiblingTraySurface model={model} />);

      const replace = screen.getByRole("button", { name: "Replace note" });

      expect(replace).toBeEnabled();
      Reflect.set(model.interaction, "replacing", true);
      fireEvent.click(replace);
      await Promise.resolve();
      expect(onReplace).not.toHaveBeenCalled();
    };

describe("showcase coverage g4 dialogs and trays", () => {
  test("grouping form shows an Error message", async () => {
    expect.hasAssertions();

    await groupingFormErrorScenario();
  });

  test("grouping form falls back for non-Error failures", async () => {
    expect.hasAssertions();

    await groupingFormFallbackScenario();
  });

  test("grouping form guards empty submits and closes from Cancel", () => {
    expect.hasAssertions();

    groupingFormGuardsScenario();
  });

  test("add dialog exposes modes, closes from X, and dismisses on Escape", async () => {
    expect.hasAssertions();

    await addDialogScenario();
  });

  test("catalog shell form shows submit errors and cancels", async () => {
    expect.hasAssertions();

    await catalogShellErrorScenario();
  });

  test("name dialog cancels and ignores empty submits", () => {
    expect.hasAssertions();

    nameDialogCancelScenario();
  });

  test("name dialog falls back for non-Error submit failures", async () => {
    expect.hasAssertions();

    await nameDialogErrorScenario();
  });

  test("name dialog ignores a second delete while one is pending", async () => {
    expect.hasAssertions();

    await nameDialogDoubleDeleteScenario();
  });

  test("sibling tray surface opens back-only sibling photos as back", () => {
    expect.hasAssertions();

    siblingBackPreviewScenario();
  });

  test("sibling replace ignores confirm with no selected sibling", async () => {
    expect.hasAssertions();

    await siblingReplaceGuardScenario();
  });
});
