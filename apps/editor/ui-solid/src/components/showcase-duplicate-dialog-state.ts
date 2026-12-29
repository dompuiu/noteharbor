/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-keys, typescript/strict-void-return, unicorn-js/no-adjacent-block-comments -- The showcase-duplicate-dialog-state module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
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
    showcaseIdSolid: number,
    /* jscpd:ignore-start */
    parentIdSolid?: number,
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
  readonly submit: (eventSolid: LockedDOMFormEvent) => Promise<void>;
  /* jscpd:ignore-end */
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
  readonly setBusy: (isBusySolid: boolean) => void;
  readonly setError: (messageSolid: string) => void;
}

const {
    useDuplicateDialogSelection: useDuplicateDialogSelectionSolid,
    useDuplicateDialogSlugs: useDuplicateDialogSlugsSolid,
    useDuplicateDialogStatus: useDuplicateDialogStatusSolid,
  } = showcaseDuplicateDialogTreeModule,
  {
    duplicateSubmitTarget: duplicateSubmitTargetSolid,
    performDuplicateRequest: performDuplicateRequestSolid,
  } = showcaseDuplicateDialogHelpersModule,
  resolveDuplicateSubmitTargetSolid =
    function resolveDuplicateSubmitTargetSolid(
      optionsSolid: DuplicateSubmitOptions,
    ): ReturnType<typeof duplicateSubmitTargetSolid> {
      return duplicateSubmitTargetSolid({
        busy: optionsSolid.busy,
        isGrouping: optionsSolid.isGrouping,
        parentId: optionsSolid.parentId,
        selectedId: optionsSolid.selectedId,
      });
    },
  runDuplicateRequestSolid = async function runDuplicateRequestSolid(
    optionsSolid: DuplicateSubmitOptions,
    targetSolid: Readonly<
      NonNullable<ReturnType<typeof duplicateSubmitTargetSolid>>
    >,
  ): Promise<void> {
    await performDuplicateRequestSolid({
      noun: optionsSolid.noun,
      onClose: optionsSolid.onClose,
      onDuplicate: optionsSolid.onDuplicate,
      setBusy: optionsSolid.setBusy,
      setError: optionsSolid.setError,
      target: targetSolid,
    });
  },
  createDuplicateSubmitHandlerSolid =
    function createDuplicateSubmitHandlerSolid(
      optionsSolid: DuplicateSubmitOptions,
    ): (eventSolid: LockedDOMFormEvent) => Promise<void> {
      return async function handleDuplicateSubmitSolid(
        eventSolid,
      ): Promise<void> {
        eventSolid.preventDefault();
        const targetSolid = resolveDuplicateSubmitTargetSolid(optionsSolid);
        if (targetSolid !== undefined) {
          await runDuplicateRequestSolid(optionsSolid, targetSolid);
        }
      };
    },
  useDuplicateDialogCoreSolid = function useDuplicateDialogCoreSolid(
    propertiesSolid: Readonly<ShowcaseDuplicateDialogProperties>,
  ): DuplicateDialogSlugs &
    DuplicateDialogStatus &
    DuplicateDialogSelection & { readonly tree: DuplicateTreeState } {
    const slugsSolid = useDuplicateDialogSlugsSolid(
        () => propertiesSolid.source,
      ),
      statusSolid = useDuplicateDialogStatusSolid(),
      selectionSolid = useDuplicateDialogSelectionSolid(
        () => propertiesSolid.source,
        () => propertiesSolid.showcases ?? [],
        () => slugsSolid.isGrouping,
      ),
      treeStateSolid = showcaseDuplicateDialogTreeModule.useDuplicateDialogTree(
        slugsSolid,
        selectionSolid,
      );
    return {
      get headingId(): string {
        return slugsSolid.headingId;
      },
      get isGrouping(): boolean {
        return slugsSolid.isGrouping;
      },
      get noun(): string {
        return slugsSolid.noun;
      },
      get parentHeadingId(): string {
        return slugsSolid.parentHeadingId;
      },
      get busy(): boolean {
        return statusSolid.busy;
      },
      get error(): string {
        return statusSolid.error;
      },
      setBusy: statusSolid.setBusy,
      setError: statusSolid.setError,
      get parentId(): number | undefined {
        return selectionSolid.parentId;
      },
      get retryCount(): number {
        return selectionSolid.retryCount;
      },
      get selectedId(): number | undefined {
        return selectionSolid.selectedId;
      },
      setParentId: selectionSolid.setParentId,
      setRetryCount: selectionSolid.setRetryCount,
      setSelectedId: selectionSolid.setSelectedId,
      get tree(): DuplicateTreeState {
        return treeStateSolid.tree;
      },
    };
  },
  buildDuplicateSubmitOptionsSolid = function buildDuplicateSubmitOptionsSolid(
    propertiesSolid: ShowcaseDuplicateDialogProperties,
    valuesSolid: ReturnType<typeof useDuplicateDialogCoreSolid>,
  ): DuplicateSubmitOptions {
    return {
      get busy(): boolean {
        return valuesSolid.busy;
      },
      get isGrouping(): boolean {
        return valuesSolid.isGrouping;
      },
      get noun(): string {
        return valuesSolid.noun;
      },
      get onClose(): (() => void) | undefined {
        return propertiesSolid.onClose;
      },
      get onDuplicate(): ShowcaseDuplicateDialogProperties["onDuplicate"] {
        return propertiesSolid.onDuplicate;
      },
      get parentId(): number | undefined {
        return valuesSolid.parentId;
      },
      get selectedId(): number | undefined {
        return valuesSolid.selectedId;
      },
      get setBusy(): (isBusySolid: boolean) => void {
        return valuesSolid.setBusy;
      },
      get setError(): (messageSolid: string) => void {
        return valuesSolid.setError;
      },
    };
  },
  buildDuplicateDerivedValuesSolid = function buildDuplicateDerivedValuesSolid(
    valuesSolid: Readonly<ReturnType<typeof useDuplicateDialogCoreSolid>>,
  ): DuplicateDerivedValues {
    return {
      get canSubmit(): boolean {
        return (
          !valuesSolid.busy &&
          valuesSolid.selectedId !== undefined &&
          (!valuesSolid.isGrouping ||
            (valuesSolid.tree.status === "ready" &&
              valuesSolid.parentId !== undefined))
        );
      },
      get content(): string {
        return chooseLazy(
          valuesSolid.busy,
          () => "Duplicating…",
          () => "Duplicate",
        );
      },
    };
  },
  buildDuplicateDialogExtrasSolid = function buildDuplicateDialogExtrasSolid(
    propertiesSolid: ShowcaseDuplicateDialogProperties,
    valuesSolid: ReturnType<typeof useDuplicateDialogCoreSolid>,
  ): DuplicateDialogExtras {
    return {
      get onClose(): (() => void) | undefined {
        return propertiesSolid.onClose;
      },
      get onDuplicate(): ShowcaseDuplicateDialogProperties["onDuplicate"] {
        return propertiesSolid.onDuplicate;
      },
      get resolvedOnClose(): (() => void) | undefined {
        return chooseLazy(
          valuesSolid.busy,
          (): undefined => undefined,
          () => propertiesSolid.onClose,
        );
      },
      get selectedShowcaseName(): string | undefined {
        const showcasesSolid = propertiesSolid.showcases ?? [];
        return showcasesSolid.find(
          (showcaseSolid) => showcaseSolid.id === valuesSolid.selectedId,
        )?.name;
      },
      get showcases(): readonly DomainTypes.Showcase[] {
        return propertiesSolid.showcases ?? [];
      },
      get source(): DomainTypes.ShowcaseNode {
        return propertiesSolid.source;
      },
    };
  },
  createDuplicateDialogModelSolid = function createDuplicateDialogModelSolid(
    propertiesSolid: ShowcaseDuplicateDialogProperties,
    valuesSolid: ReturnType<typeof useDuplicateDialogCoreSolid>,
    submitSolid: DuplicateDialogModel["submit"],
  ): DuplicateDialogModel {
    const derivedSolid = buildDuplicateDerivedValuesSolid(valuesSolid),
      extrasSolid = buildDuplicateDialogExtrasSolid(
        propertiesSolid,
        valuesSolid,
      );
    return {
      get headingId(): string {
        return valuesSolid.headingId;
      },
      get isGrouping(): boolean {
        return valuesSolid.isGrouping;
      },
      get noun(): string {
        return valuesSolid.noun;
      },
      get parentHeadingId(): string {
        return valuesSolid.parentHeadingId;
      },
      get busy(): boolean {
        return valuesSolid.busy;
      },
      get error(): string {
        return valuesSolid.error;
      },
      setBusy: valuesSolid.setBusy,
      setError: valuesSolid.setError,
      get parentId(): number | undefined {
        return valuesSolid.parentId;
      },
      get retryCount(): number {
        return valuesSolid.retryCount;
      },
      get selectedId(): number | undefined {
        return valuesSolid.selectedId;
      },
      setParentId: valuesSolid.setParentId,
      setRetryCount: valuesSolid.setRetryCount,
      setSelectedId: valuesSolid.setSelectedId,
      get tree(): DuplicateTreeState {
        return valuesSolid.tree;
      },
      get canSubmit(): boolean {
        return derivedSolid.canSubmit;
      },
      get content(): string {
        return derivedSolid.content;
      },
      get onClose(): (() => void) | undefined {
        return extrasSolid.onClose;
      },
      get onDuplicate(): ShowcaseDuplicateDialogProperties["onDuplicate"] {
        return extrasSolid.onDuplicate;
      },
      get resolvedOnClose(): (() => void) | undefined {
        return extrasSolid.resolvedOnClose;
      },
      get selectedShowcaseName(): string | undefined {
        return extrasSolid.selectedShowcaseName;
      },
      get showcases(): readonly DomainTypes.Showcase[] {
        return extrasSolid.showcases;
      },
      get source(): DomainTypes.ShowcaseNode {
        return extrasSolid.source;
      },
      submit: submitSolid,
    };
  },
  useShowcaseDuplicateDialogModelSolid =
    function useShowcaseDuplicateDialogModelSolid(
      propertiesSolid: ShowcaseDuplicateDialogProperties,
    ): DuplicateDialogModel {
      const valuesSolid = useDuplicateDialogCoreSolid(propertiesSolid),
        submitSolid = createDuplicateSubmitHandlerSolid(
          buildDuplicateSubmitOptionsSolid(propertiesSolid, valuesSolid),
        );
      return createDuplicateDialogModelSolid(
        propertiesSolid,
        valuesSolid,
        submitSolid,
      );
    },
  showcaseDuplicateDialogStateModuleSolid = {
    useShowcaseDuplicateDialogModel: useShowcaseDuplicateDialogModelSolid,
  };

export default showcaseDuplicateDialogStateModuleSolid;
