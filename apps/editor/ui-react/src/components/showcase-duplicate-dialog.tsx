import { type JSX, useEffect, useId, useState } from "react";
import type DomainTypes from "../types/domain";
import type { DuplicateTreeState } from "../lib/showcase-duplicate";
import ShowcaseDialog from "./showcase-dialog";
import apiModule from "../lib/api";
import chooseLazy from "../lib/choose-lazy";
import errorsModule from "../lib/errors";
import showcaseDuplicateChoicesModule from "./showcase-duplicate-choices";
import showcaseDuplicateDialogHelpersModule from "./showcase-duplicate-dialog-helpers";
import showcaseTreeModule from "../lib/showcase-tree";

interface ShowcaseDuplicateDialogProperties {
  readonly source: DomainTypes.ShowcaseNode;
  readonly showcases?: readonly DomainTypes.Showcase[];
  readonly onClose?: () => void;
  readonly onDuplicate: (
    showcaseId: number,
    parentId?: number,
  ) => Promise<void> | void;
}

const { ShowcaseDuplicateChoices, ShowcaseDuplicateParents } =
    showcaseDuplicateChoicesModule,
  { containerNodes } = showcaseTreeModule,
  { errorMessage } = errorsModule,
  { getShowcaseTree } = apiModule,
  {
    duplicateSubmitTarget,
    initialShowcaseId,
    performDuplicateRequest,
    usePreparedTreeQuery,
  } = showcaseDuplicateDialogHelpersModule,
  ShowcaseDuplicateDialogActions = function ShowcaseDuplicateDialogActions({
    busy,
    canSubmit,
    content,
    onClose,
  }: {
    readonly busy: boolean;
    readonly canSubmit: boolean;
    readonly content: string;
    readonly onClose: (() => void) | undefined;
  }): JSX.Element {
    return (
      <div className="showcase-shell-form-actions">
        <button
          className="button"
          disabled={busy}
          onClick={onClose}
          type="button"
        >
          Cancel
        </button>
        <button
          className="button button-primary"
          disabled={!canSubmit}
          type="submit"
        >
          {content}
        </button>
      </div>
    );
  },
  // Copy the chosen Category or Grouping subtree into another Showcase. The copy
  // Is independent: notes are referenced, and the source stays untouched. A
  // Grouping is not top-level, so it also asks for the parent that will hold it.
  ShowcaseDuplicateDialog = function ShowcaseDuplicateDialog({
    source,
    showcases = [],
    onClose,
    onDuplicate,
  }: ShowcaseDuplicateDialogProperties): JSX.Element {
    const headingId = useId(),
      parentHeadingId = useId(),
      isGrouping = source.node_type === "grouping",
      noun = chooseLazy(
        isGrouping,
        () => "grouping",
        () => "category",
      ),
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      [selectedId, setSelectedId] = useState<number | undefined>(() =>
        initialShowcaseId(showcases, isGrouping, source),
      ),
      [parentId, setParentId] = useState<number | undefined>(),
      [tree, setTree] = useState<DuplicateTreeState>({
        choices: [],
        error: "",
        status: "loading",
      }),
      [retryCount, setRetryCount] = useState(0),
      treeQueryKey = chooseLazy(
        isGrouping && selectedId !== undefined,
        () => `${selectedId}:${retryCount}`,
        (): undefined => {},
      );

    usePreparedTreeQuery(treeQueryKey, setTree, setParentId);

    useEffect((): (() => void) | undefined => {
      if (treeQueryKey === undefined || selectedId === undefined) {
        return undefined;
      }

      let isActive = true;

      const applyTree = function applyTree(
          payload: Awaited<ReturnType<typeof getShowcaseTree>>,
        ): void {
          if (!isActive) {
            return;
          }
          const choices = containerNodes(payload.nodes);
          setTree({ choices, error: "", status: "ready" });
          setParentId(choices[0]?.id ?? undefined);
        },
        loadTree = async function loadTree(): Promise<void> {
          try {
            applyTree(await getShowcaseTree(selectedId));
          } catch (loadError) {
            if (isActive) {
              setTree({
                choices: [],
                error:
                  errorMessage(loadError) || "Could not load the showcase.",
                status: "failed",
              });
            }
          }
        };

      void loadTree();

      return (): void => {
        isActive = false;
      };
    }, [isGrouping, retryCount, selectedId, treeQueryKey]);

    {
      const submit = async function submit(
        event: LockedReactFormEvent<LockedHTMLFormElement>,
      ): Promise<void> {
        event.preventDefault();
        const target = duplicateSubmitTarget({
          busy,
          isGrouping,
          parentId,
          selectedId,
        });
        if (!target) {
          return;
        }
        await performDuplicateRequest({
          noun,
          onClose,
          onDuplicate,
          setBusy,
          setError,
          target,
        });
      };

      {
        const canSubmit =
            !busy &&
            selectedId !== undefined &&
            (!isGrouping ||
              (tree.status === "ready" && parentId !== undefined)),
          selectedShowcaseName = showcases.find(
            (showcase) => showcase.id === selectedId,
          )?.name,
          resolvedOnClose = chooseLazy(
            busy,
            (): undefined => {},
            () => onClose,
          ),
          content = chooseLazy(
            busy,
            () => "Duplicating…",
            () => "Duplicate",
          );
        return (
          <ShowcaseDialog
            onClose={resolvedOnClose}
            subtitle={`Copies the ${noun} and everything inside it. The copy is independent.`}
            title={`Duplicate “${source.name ?? `this ${noun}`}”`}
          >
            <form
              className="showcase-name-dialog"
              onSubmit={(
                event: LockedReactFormEvent<LockedHTMLFormElement>,
              ) => {
                void submit(event);
              }}
            >
              <p className="muted" id={headingId}>
                {`Copy “${source.name ?? `this ${noun}`}” into another showcase.`}
              </p>

              <ShowcaseDuplicateChoices
                busy={busy}
                headingId={headingId}
                isGrouping={isGrouping}
                selectedId={selectedId}
                showcases={showcases}
                source={source}
                onSelect={(showcaseId) => {
                  setError("");
                  setSelectedId(showcaseId);
                }}
              />

              {isGrouping && (
                <ShowcaseDuplicateParents
                  busy={busy}
                  headingId={parentHeadingId}
                  parentId={parentId}
                  selectedShowcaseName={selectedShowcaseName}
                  tree={tree}
                  onRetry={() => {
                    setRetryCount((count) => count + 1);
                  }}
                  onSelect={(choiceId) => {
                    setError("");
                    setParentId(choiceId);
                  }}
                />
              )}

              {Boolean(error) && (
                <p className="showcase-error" role="alert">
                  {error}
                </p>
              )}

              <ShowcaseDuplicateDialogActions
                busy={busy}
                canSubmit={canSubmit}
                content={content}
                onClose={onClose}
              />
            </form>
          </ShowcaseDialog>
        );
      }
    }
  };

export default ShowcaseDuplicateDialog;
