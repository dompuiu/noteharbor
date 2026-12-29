/* oxlint-disable eslint/capitalized-comments, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- The showcase-screen-stage-header-properties module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { ComponentProps } from "solid-js";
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

const { showcaseActionItemsFor: showcaseActionItemsForSolid } =
    /* jscpd:ignore-end */
    showcaseScreenHelpersModule,
  createNameKeyDownHandlerSolid = function createNameKeyDownHandlerSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): (eventSolid: LockedDOMKeyboardEvent<LockedHTMLInputElement>) => void {
    return (eventSolid): void => {
      if (eventSolid.key === "ArrowDown") {
        eventSolid.preventDefault();
        propertiesSolid.focusCardAt(0);
        return;
      }
      if (eventSolid.key !== "Escape") {
        return;
      }
      eventSolid.preventDefault();
      eventSolid.stopPropagation();
      propertiesSolid.name.cancelRename();
    };
  },
  createDeleteActionHandlerSolid = function createDeleteActionHandlerSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      void propertiesSolid.handleDelete();
    };
  },
  stageActionItemsSolid = function stageActionItemsSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): StageActionItems {
    return showcaseActionItemsForSolid({
      deleting: propertiesSolid.deleting,
      onDelete: createDeleteActionHandlerSolid(propertiesSolid),
      onRename: propertiesSolid.name.startRename,
      showcase: propertiesSolid.showcase,
    });
  },
  createDraftChangeHandlerSolid = function createDraftChangeHandlerSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): (valueSolid: string) => void {
    return (valueSolid): void => {
      propertiesSolid.name.setNameDraft(valueSolid);
      propertiesSolid.name.setNameError("");
      propertiesSolid.tree.setActionError("");
    };
  },
  createSubmitRenameHandlerSolid = function createSubmitRenameHandlerSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): (eventSolid: LockedDOMFormEvent) => void {
    return (eventSolid): void => {
      void propertiesSolid.name.submitRename(eventSolid);
    };
  },
  stageHeaderDataPropertiesSolid = function stageHeaderDataPropertiesSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): Pick<HeaderProperties, HeaderDataKeys> {
    return {
      actionItems: stageActionItemsSolid(propertiesSolid),
      nameDraft: propertiesSolid.name.nameDraft,
      nameError: propertiesSolid.name.nameError,
      nameFieldRef: propertiesSolid.name.nameFieldRef,
      nameTitleButtonRef: propertiesSolid.name.nameTitleButtonRef,
      renamingName: propertiesSolid.name.renamingName,
      savingName: propertiesSolid.name.savingName,
      showcase: propertiesSolid.showcase,
      showcaseName: propertiesSolid.showcaseName,
    };
  },
  stageHeaderHandlerPropertiesSolid =
    function stageHeaderHandlerPropertiesSolid(
      propertiesSolid: ShowcaseScreenStageProperties,
    ): Pick<HeaderProperties, HeaderHandlerKeys> {
      return {
        onCancelRename: propertiesSolid.name.cancelRename,
        onDraftChange: createDraftChangeHandlerSolid(propertiesSolid),
        onNameKeyDown: createNameKeyDownHandlerSolid(propertiesSolid),
        onStartRename: propertiesSolid.name.startRename,
        onSubmitName: createSubmitRenameHandlerSolid(propertiesSolid),
      };
    },
  createRetryHandlerSolid = function createRetryHandlerSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): () => void {
    return (): void => {
      propertiesSolid.tree.setLoadAttempt((attemptSolid) => attemptSolid + 1);
    };
  },
  stageStatusPropertiesSolid = function stageStatusPropertiesSolid(
    propertiesSolid: ShowcaseScreenStageProperties,
  ): StatusProperties {
    return {
      actionError: propertiesSolid.tree.actionError,
      announcement: propertiesSolid.tree.announcement,
      loadError: propertiesSolid.loadError,
      loading: propertiesSolid.loading,
      onRetry: createRetryHandlerSolid(propertiesSolid),
    };
  },
  showcaseScreenStageHeaderPropertiesSolid = {
    stageHeaderDataProperties: stageHeaderDataPropertiesSolid,
    stageHeaderHandlerProperties: stageHeaderHandlerPropertiesSolid,
    stageStatusProperties: stageStatusPropertiesSolid,
  };

export default showcaseScreenStageHeaderPropertiesSolid;
