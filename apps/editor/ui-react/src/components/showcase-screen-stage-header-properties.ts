import type { ComponentProps } from "react";
import type ShowcaseScreenHeader from "./showcase-screen-header";
import type ShowcaseScreenStageTypes from "./showcase-screen-stage-types";
import type ShowcaseStatus from "./showcase-status";
import showcaseScreenHelpersModule from "./showcase-screen-helpers";

type ShowcaseScreenStageProperties =
  ShowcaseScreenStageTypes["ShowcaseScreenStageProperties"];
type HeaderProperties = ComponentProps<typeof ShowcaseScreenHeader>;
type StatusProperties = ComponentProps<typeof ShowcaseStatus>;
type HeaderDataKeys =
  | "actionItems"
  | "nameDraft"
  | "nameError"
  | "nameFieldRef"
  | "nameTitleButtonRef"
  | "renamingName"
  | "savingName"
  | "showcase"
  | "showcaseName";
type HeaderHandlerKeys =
  | "onCancelRename"
  | "onDraftChange"
  | "onNameKeyDown"
  | "onStartRename"
  | "onSubmitName";
type StageActionItems = ReturnType<
  typeof showcaseScreenHelpersModule.showcaseActionItemsFor
>;

const { showcaseActionItemsFor } = showcaseScreenHelpersModule,
  createNameKeyDownHandler = function createNameKeyDownHandler(
    properties: ShowcaseScreenStageProperties,
  ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        properties.focusCardAt(0);
        return;
      }
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      properties.name.cancelRename();
    };
  },
  createDeleteActionHandler = function createDeleteActionHandler(
    properties: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      void properties.handleDelete();
    };
  },
  stageActionItems = function stageActionItems(
    properties: ShowcaseScreenStageProperties,
  ): StageActionItems {
    return showcaseActionItemsFor({
      deleting: properties.deleting,
      onDelete: createDeleteActionHandler(properties),
      onRename: properties.name.startRename,
      showcase: properties.showcase,
    });
  },
  createDraftChangeHandler = function createDraftChangeHandler(
    properties: ShowcaseScreenStageProperties,
  ): (value: string) => void {
    return (value): void => {
      properties.name.setNameDraft(value);
      properties.name.setNameError("");
      properties.tree.setActionError("");
    };
  },
  createSubmitRenameHandler = function createSubmitRenameHandler(
    properties: ShowcaseScreenStageProperties,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return (event): void => {
      void properties.name.submitRename(event);
    };
  },
  stageHeaderDataProperties = function stageHeaderDataProperties(
    properties: ShowcaseScreenStageProperties,
  ): Pick<HeaderProperties, HeaderDataKeys> {
    return {
      actionItems: stageActionItems(properties),
      nameDraft: properties.name.nameDraft,
      nameError: properties.name.nameError,
      nameFieldRef: properties.name.nameFieldRef,
      nameTitleButtonRef: properties.name.nameTitleButtonRef,
      renamingName: properties.name.renamingName,
      savingName: properties.name.savingName,
      showcase: properties.showcase,
      showcaseName: properties.showcaseName,
    };
  },
  stageHeaderHandlerProperties = function stageHeaderHandlerProperties(
    properties: ShowcaseScreenStageProperties,
  ): Pick<HeaderProperties, HeaderHandlerKeys> {
    return {
      onCancelRename: properties.name.cancelRename,
      onDraftChange: createDraftChangeHandler(properties),
      onNameKeyDown: createNameKeyDownHandler(properties),
      onStartRename: properties.name.startRename,
      onSubmitName: createSubmitRenameHandler(properties),
    };
  },
  createRetryHandler = function createRetryHandler(
    properties: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      properties.tree.setLoadAttempt((attempt) => attempt + 1);
    };
  },
  stageStatusProperties = function stageStatusProperties(
    properties: ShowcaseScreenStageProperties,
  ): StatusProperties {
    return {
      actionError: properties.tree.actionError,
      announcement: properties.tree.announcement,
      loadError: properties.loadError,
      loading: properties.loading,
      onRetry: createRetryHandler(properties),
    };
  },
  showcaseScreenStageHeaderProperties = {
    stageHeaderDataProperties,
    stageHeaderHandlerProperties,
    stageStatusProperties,
  };

export default showcaseScreenStageHeaderProperties;
