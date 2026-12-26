"use no memo";

import type DomainTypes from "../types/domain";
import type { DuplicateTreeState } from "../lib/showcase-duplicate";
import chooseLazy from "../lib/choose-lazy";
import showcaseDuplicateDialogHelpersModule from "./showcase-duplicate-dialog-helpers";
import showcaseDuplicateDialogTreeModule from "./showcase-duplicate-dialog-tree";

interface ShowcaseDuplicateDialogProperties {
  readonly source: DomainTypes.ShowcaseNode;
  readonly showcases?: readonly DomainTypes.Showcase[];
  readonly onClose?: () => void;
  readonly onDuplicate: (
    showcaseId: number,
    parentId?: number,
  ) => Promise<void> | void;
}

type DuplicateDialogSlugs = ReturnType<
  typeof showcaseDuplicateDialogTreeModule.useDuplicateDialogSlugs
>;
type DuplicateDialogStatus = ReturnType<
  typeof showcaseDuplicateDialogTreeModule.useDuplicateDialogStatus
>;
type DuplicateDialogSelection = ReturnType<
  typeof showcaseDuplicateDialogTreeModule.useDuplicateDialogSelection
>;

interface DuplicateDerivedValues {
  readonly canSubmit: boolean;
  readonly content: string;
}

interface DuplicateDialogModel
  extends
    DuplicateDialogSlugs,
    DuplicateDialogStatus,
    DuplicateDialogSelection {
  readonly canSubmit: boolean;
  readonly content: string;
  readonly onClose: (() => void) | undefined;
  readonly onDuplicate: ShowcaseDuplicateDialogProperties["onDuplicate"];
  readonly resolvedOnClose: (() => void) | undefined;
  readonly selectedShowcaseName: string | undefined;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly source: DomainTypes.ShowcaseNode;
  readonly submit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly tree: DuplicateTreeState;
}

type DuplicateDialogExtras = Pick<
  DuplicateDialogModel,
  | "onClose"
  | "onDuplicate"
  | "resolvedOnClose"
  | "selectedShowcaseName"
  | "showcases"
  | "source"
>;

interface DuplicateSubmitOptions {
  readonly busy: boolean;
  readonly isGrouping: boolean;
  readonly noun: string;
  readonly onClose: (() => void) | undefined;
  readonly onDuplicate: ShowcaseDuplicateDialogProperties["onDuplicate"];
  readonly parentId: number | undefined;
  readonly selectedId: number | undefined;
  readonly setBusy: (isBusy: boolean) => void;
  readonly setError: (message: string) => void;
}

const {
    useDuplicateDialogSelection,
    useDuplicateDialogSlugs,
    useDuplicateDialogStatus,
  } = showcaseDuplicateDialogTreeModule,
  { duplicateSubmitTarget, performDuplicateRequest } =
    showcaseDuplicateDialogHelpersModule,
  resolveDuplicateSubmitTarget = function resolveDuplicateSubmitTarget(
    options: DuplicateSubmitOptions,
  ): ReturnType<typeof duplicateSubmitTarget> {
    return duplicateSubmitTarget({
      busy: options.busy,
      isGrouping: options.isGrouping,
      parentId: options.parentId,
      selectedId: options.selectedId,
    });
  },
  runDuplicateRequest = async function runDuplicateRequest(
    options: DuplicateSubmitOptions,
    target: Readonly<NonNullable<ReturnType<typeof duplicateSubmitTarget>>>,
  ): Promise<void> {
    await performDuplicateRequest({
      noun: options.noun,
      onClose: options.onClose,
      onDuplicate: options.onDuplicate,
      setBusy: options.setBusy,
      setError: options.setError,
      target,
    });
  },
  createDuplicateSubmitHandler = function createDuplicateSubmitHandler(
    options: DuplicateSubmitOptions,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => Promise<void> {
    return async function handleDuplicateSubmit(event): Promise<void> {
      event.preventDefault();
      const target = resolveDuplicateSubmitTarget(options);
      if (target !== undefined) {
        await runDuplicateRequest(options, target);
      }
    };
  },
  useDuplicateDialogCore = function useDuplicateDialogCore(
    properties: Readonly<ShowcaseDuplicateDialogProperties>,
  ): DuplicateDialogSlugs &
    DuplicateDialogStatus &
    DuplicateDialogSelection & { readonly tree: DuplicateTreeState } {
    const showcases = properties.showcases ?? [],
      slugs = useDuplicateDialogSlugs(properties.source),
      status = useDuplicateDialogStatus(),
      selection = useDuplicateDialogSelection(
        properties.source,
        showcases,
        slugs.isGrouping,
      ),
      treeState = showcaseDuplicateDialogTreeModule.useDuplicateDialogTree(
        slugs,
        selection,
      );
    return { ...slugs, ...status, ...selection, ...treeState };
  },
  buildDuplicateSubmitOptions = function buildDuplicateSubmitOptions(
    properties: ShowcaseDuplicateDialogProperties,
    values: ReturnType<typeof useDuplicateDialogCore>,
  ): DuplicateSubmitOptions {
    return {
      busy: values.busy,
      isGrouping: values.isGrouping,
      noun: values.noun,
      onClose: properties.onClose,
      onDuplicate: properties.onDuplicate,
      parentId: values.parentId,
      selectedId: values.selectedId,
      setBusy: values.setBusy,
      setError: values.setError,
    };
  },
  buildDuplicateDerivedValues = function buildDuplicateDerivedValues(
    values: Readonly<ReturnType<typeof useDuplicateDialogCore>>,
  ): DuplicateDerivedValues {
    return {
      canSubmit:
        !values.busy &&
        values.selectedId !== undefined &&
        (!values.isGrouping ||
          (values.tree.status === "ready" && values.parentId !== undefined)),
      content: chooseLazy(
        values.busy,
        () => "Duplicating…",
        () => "Duplicate",
      ),
    };
  },
  buildDuplicateDialogExtras = function buildDuplicateDialogExtras(
    properties: ShowcaseDuplicateDialogProperties,
    values: ReturnType<typeof useDuplicateDialogCore>,
  ): DuplicateDialogExtras {
    const showcases = properties.showcases ?? [];
    return {
      onClose: properties.onClose,
      onDuplicate: properties.onDuplicate,
      resolvedOnClose: chooseLazy(
        values.busy,
        (): undefined => undefined,
        () => properties.onClose,
      ),
      selectedShowcaseName: showcases.find(
        (showcase) => showcase.id === values.selectedId,
      )?.name,
      showcases,
      source: properties.source,
    };
  },
  createDuplicateDialogModel = function createDuplicateDialogModel(
    properties: ShowcaseDuplicateDialogProperties,
    values: ReturnType<typeof useDuplicateDialogCore>,
    submit: DuplicateDialogModel["submit"],
  ): DuplicateDialogModel {
    const derived = buildDuplicateDerivedValues(values),
      extras = buildDuplicateDialogExtras(properties, values);
    return { ...values, ...derived, ...extras, submit };
  },
  useShowcaseDuplicateDialogModel = function useShowcaseDuplicateDialogModel(
    properties: ShowcaseDuplicateDialogProperties,
  ): DuplicateDialogModel {
    const values = useDuplicateDialogCore(properties),
      submit = createDuplicateSubmitHandler(
        buildDuplicateSubmitOptions(properties, values),
      );
    return createDuplicateDialogModel(properties, values, submit);
  },
  showcaseDuplicateDialogStateModule = {
    useShowcaseDuplicateDialogModel,
  };

export default showcaseDuplicateDialogStateModule;
