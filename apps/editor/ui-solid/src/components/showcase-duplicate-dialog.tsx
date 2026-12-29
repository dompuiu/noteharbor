/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Duplicate dialog composes the target showcase choices, grouping parent picker, error banner, and actions. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import ShowcaseDialog from "./showcase-dialog";
import showcaseDuplicateChoicesModule from "./showcase-duplicate-choices";
import showcaseDuplicateDialogStateModule from "./showcase-duplicate-dialog-state";

type DuplicateDialogModel = ReturnType<
  typeof showcaseDuplicateDialogStateModule.useShowcaseDuplicateDialogModel
>;

type DuplicateDialogProperties = Parameters<
  typeof showcaseDuplicateDialogStateModule.useShowcaseDuplicateDialogModel
>[0];

interface DuplicateDialogSectionProperties {
  readonly model: DuplicateDialogModel;
}

interface DuplicateDialogErrorProperties {
  readonly error: string;
}

const { ShowcaseDuplicateChoices, ShowcaseDuplicateParents } =
    showcaseDuplicateChoicesModule,
  { useShowcaseDuplicateDialogModel } = showcaseDuplicateDialogStateModule,
  DuplicateCancelButtonSolid = function DuplicateCancelButtonSolid(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element {
    return (
      <button
        class="button"
        disabled={properties.model.busy}
        onClick={(): void => {
          properties.model.onClose?.();
        }}
        type="button"
      >
        Cancel
      </button>
    );
  },
  DuplicateSubmitButtonSolid = function DuplicateSubmitButtonSolid(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element {
    return (
      <button
        class="button button-primary"
        disabled={!properties.model.canSubmit}
        type="submit"
      >
        {properties.model.content}
      </button>
    );
  },
  ShowcaseDuplicateDialogActionsSolid =
    function ShowcaseDuplicateDialogActionsSolid(
      properties: DuplicateDialogSectionProperties,
    ): JSX.Element {
      return (
        <div class="showcase-shell-form-actions">
          <DuplicateCancelButtonSolid model={properties.model} />
          <DuplicateSubmitButtonSolid model={properties.model} />
        </div>
      );
    },
  DuplicateDialogChoicesSectionSolid =
    function DuplicateDialogChoicesSectionSolid(
      properties: DuplicateDialogSectionProperties,
    ): JSX.Element {
      return (
        <ShowcaseDuplicateChoices
          busy={properties.model.busy}
          headingId={properties.model.headingId}
          isGrouping={properties.model.isGrouping}
          onSelect={(showcaseId: number): void => {
            properties.model.setError("");
            properties.model.setSelectedId(showcaseId);
          }}
          selectedId={properties.model.selectedId}
          showcases={properties.model.showcases}
          source={properties.model.source}
        />
      );
    },
  DuplicateDialogParentsSectionSolid =
    function DuplicateDialogParentsSectionSolid(
      properties: DuplicateDialogSectionProperties,
    ): JSX.Element {
      return (
        <Show when={properties.model.isGrouping}>
          <ShowcaseDuplicateParents
            busy={properties.model.busy}
            headingId={properties.model.parentHeadingId}
            onRetry={(): void => {
              properties.model.setRetryCount((count: number) => count + 1);
            }}
            onSelect={(parentId: number): void => {
              properties.model.setError("");
              properties.model.setParentId(parentId);
            }}
            parentId={properties.model.parentId}
            selectedShowcaseName={properties.model.selectedShowcaseName}
            tree={properties.model.tree}
          />
        </Show>
      );
    },
  DuplicateDialogErrorSolid = function DuplicateDialogErrorSolid(
    properties: DuplicateDialogErrorProperties,
  ): JSX.Element {
    return (
      <Show when={properties.error.length > 0}>
        <p class="showcase-error" role="alert">
          {properties.error}
        </p>
      </Show>
    );
  },
  DuplicateDialogFormSolid = function DuplicateDialogFormSolid(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element {
    return (
      <form
        class="showcase-name-dialog"
        onSubmit={(event: LockedDOMFormEvent): void => {
          void properties.model.submit(event);
        }}
      >
        <p class="muted" id={properties.model.headingId}>
          {`Copy “${properties.model.source.name ?? `this ${properties.model.noun}`}” into another showcase.`}
        </p>
        <DuplicateDialogChoicesSectionSolid model={properties.model} />
        <DuplicateDialogParentsSectionSolid model={properties.model} />
        <DuplicateDialogErrorSolid error={properties.model.error} />
        <ShowcaseDuplicateDialogActionsSolid model={properties.model} />
      </form>
    );
  },
  // Copy the chosen Category or Grouping subtree into another Showcase. The copy
  // Is independent: notes are referenced, and the source stays untouched. A
  // Grouping is not top-level, so it also asks for the parent that will hold it.
  ShowcaseDuplicateDialog = function ShowcaseDuplicateDialog(
    properties: DuplicateDialogProperties,
  ): JSX.Element {
    const model = useShowcaseDuplicateDialogModel(properties);
    return (
      <ShowcaseDialog
        onClose={model.resolvedOnClose}
        subtitle={`Copies the ${model.noun} and everything inside it. The copy is independent.`}
        title={`Duplicate “${model.source.name ?? `this ${model.noun}`}”`}
      >
        <DuplicateDialogFormSolid model={model} />
      </ShowcaseDialog>
    );
  };

export default ShowcaseDuplicateDialog;
