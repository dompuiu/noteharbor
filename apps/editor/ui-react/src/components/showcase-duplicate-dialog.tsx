"use no memo";

import type { JSX } from "react";
import ShowcaseDialog from "./showcase-dialog";
import showcaseDuplicateChoicesModule from "./showcase-duplicate-choices";
import showcaseDuplicateDialogStateModule from "./showcase-duplicate-dialog-state";

type DuplicateDialogModel = ReturnType<
  typeof showcaseDuplicateDialogStateModule.useShowcaseDuplicateDialogModel
>;

interface DuplicateDialogSectionProperties {
  readonly model: DuplicateDialogModel;
}

interface DuplicateDialogErrorProperties {
  readonly error: string;
}

interface DuplicateDialogFormProperties {
  readonly model: DuplicateDialogModel;
}

type DuplicateDialogProperties = Parameters<
  typeof showcaseDuplicateDialogStateModule.useShowcaseDuplicateDialogModel
>[0];

const { ShowcaseDuplicateChoices, ShowcaseDuplicateParents } =
    showcaseDuplicateChoicesModule,
  { useShowcaseDuplicateDialogModel } = showcaseDuplicateDialogStateModule,
  createDialogSelectHandler = function createDialogSelectHandler(
    model: DuplicateDialogModel,
  ): (showcaseId: number) => void {
    return function handleDialogSelect(showcaseId): void {
      model.setError("");
      model.setSelectedId(showcaseId);
    };
  },
  createParentSelectHandler = function createParentSelectHandler(
    model: DuplicateDialogModel,
  ): (parentId: number) => void {
    return function handleParentSelect(parentId): void {
      model.setError("");
      model.setParentId(parentId);
    };
  },
  createRetryHandler = function createRetryHandler(
    model: DuplicateDialogModel,
  ): () => void {
    return function handleDialogRetry(): void {
      model.setRetryCount((count) => count + 1);
    };
  },
  createSubmitHandler = function createSubmitHandler(
    submit: DuplicateDialogModel["submit"],
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return function handleDialogSubmit(event): void {
      void submit(event);
    };
  },
  DuplicateCancelButton = function DuplicateCancelButton(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element {
    const { model } = properties;
    return (
      <button
        className="button"
        disabled={model.busy}
        onClick={model.onClose}
        type="button"
      >
        Cancel
      </button>
    );
  },
  DuplicateSubmitButton = function DuplicateSubmitButton(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element {
    const { model } = properties;
    return (
      <button
        className="button button-primary"
        disabled={!model.canSubmit}
        type="submit"
      >
        {model.content}
      </button>
    );
  },
  ShowcaseDuplicateDialogActions = function ShowcaseDuplicateDialogActions(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element {
    return (
      <div className="showcase-shell-form-actions">
        <DuplicateCancelButton {...properties} />
        <DuplicateSubmitButton {...properties} />
      </div>
    );
  },
  DuplicateDialogChoicesSection = function DuplicateDialogChoicesSection(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element {
    const { model } = properties;
    return (
      <ShowcaseDuplicateChoices
        busy={model.busy}
        headingId={model.headingId}
        isGrouping={model.isGrouping}
        onSelect={createDialogSelectHandler(model)}
        selectedId={model.selectedId}
        showcases={model.showcases}
        source={model.source}
      />
    );
  },
  DuplicateDialogParentsSection = function DuplicateDialogParentsSection(
    properties: DuplicateDialogSectionProperties,
  ): JSX.Element | undefined {
    const { model } = properties;
    if (!model.isGrouping) {
      return undefined;
    }
    return (
      <ShowcaseDuplicateParents
        busy={model.busy}
        headingId={model.parentHeadingId}
        onRetry={createRetryHandler(model)}
        onSelect={createParentSelectHandler(model)}
        parentId={model.parentId}
        selectedShowcaseName={model.selectedShowcaseName}
        tree={model.tree}
      />
    );
  },
  DuplicateDialogError = function DuplicateDialogError(
    properties: DuplicateDialogErrorProperties,
  ): JSX.Element | undefined {
    if (properties.error.length === 0) {
      return undefined;
    }
    return (
      <p className="showcase-error" role="alert">
        {properties.error}
      </p>
    );
  },
  DuplicateDialogForm = function DuplicateDialogForm(
    properties: DuplicateDialogFormProperties,
  ): JSX.Element {
    const { model } = properties;
    return (
      <form
        className="showcase-name-dialog"
        onSubmit={createSubmitHandler(model.submit)}
      >
        <p className="muted" id={model.headingId}>
          {`Copy “${model.source.name ?? `this ${model.noun}`}” into another showcase.`}
        </p>
        <DuplicateDialogChoicesSection model={model} />
        <DuplicateDialogParentsSection model={model} />
        <DuplicateDialogError error={model.error} />
        <ShowcaseDuplicateDialogActions model={model} />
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
        <DuplicateDialogForm model={model} />
      </ShowcaseDialog>
    );
  };

export default ShowcaseDuplicateDialog;
