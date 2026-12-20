import { useEffect, useId, useState } from "react";
import type { FormEvent } from "react";
import { getShowcaseTree } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { placesCategory } from "../lib/showcaseDuplicate";
import type { DuplicateTreeState } from "../lib/showcaseDuplicate";
import { containerNodes } from "../lib/showcaseTree";
import { ShowcaseDialog } from "./ShowcaseDialog";
import {
  ShowcaseDuplicateChoices,
  ShowcaseDuplicateParents,
} from "./ShowcaseDuplicateChoices";
import type { Showcase, ShowcaseNode } from "../types/domain";
import { chooseLazy } from "../lib/chooseLazy";

interface ShowcaseDuplicateDialogProps {
  source: ShowcaseNode;
  showcases?: Showcase[];
  onClose?: () => void;
  onDuplicate: (showcaseId: number, parentId?: number) => Promise<void> | void;
}

const initialShowcaseId = function initialShowcaseId(
    showcases: Showcase[],
    isGrouping: boolean,
    source: ShowcaseNode,
  ) {
    if (isGrouping) {
      return showcases[0]?.id ?? undefined;
    }

    return (
      showcases.find(
        (showcase) => !placesCategory(showcase, source.category_id),
      )?.id ?? undefined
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
  }: ShowcaseDuplicateDialogProps) {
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
      [parentId, setParentId] = useState<number | undefined>(undefined),
      [tree, setTree] = useState<DuplicateTreeState>({
        choices: [],
        error: "",
        status: "loading",
      }),
      [retryCount, setRetryCount] = useState(0),
      treeQueryKey = chooseLazy(
        isGrouping && selectedId != undefined,
        () => `${selectedId}:${retryCount}`,
        () => undefined,
      ),
      [preparedTreeQueryKey, setPreparedTreeQueryKey] = useState<
        string | undefined
      >(undefined);
    if (preparedTreeQueryKey !== treeQueryKey) {
      setPreparedTreeQueryKey(treeQueryKey);
      if (treeQueryKey != undefined) {
        setTree({ choices: [], error: "", status: "loading" });
        setParentId(undefined);
      }
    }

    useEffect(() => {
      if (treeQueryKey == undefined || selectedId == undefined) {
        return;
      }

      let active = true;

      getShowcaseTree(selectedId)
        .then((payload) => {
          if (!active) {
            return;
          }

          const choices = containerNodes(payload.nodes);
          setTree({ choices, error: "", status: "ready" });
          setParentId(choices[0]?.id ?? undefined);
        })
        .catch((loadError) => {
          if (!active) {
            return;
          }

          setTree({
            choices: [],
            error: errorMessage(loadError) || "Could not load the showcase.",
            status: "failed",
          });
        });

      return () => {
        active = false;
      };
    }, [isGrouping, retryCount, selectedId, treeQueryKey]);

    let submit = async function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();

      if (selectedId == undefined || busy) {
        return;
      }

      if (isGrouping && parentId == undefined) {
        return;
      }

      setBusy(true);
      setError("");

      try {
        let value;
        if (isGrouping) {
          value = parentId;
        } else {
          value = undefined;
        }
        await onDuplicate(selectedId, value);
        onClose?.();
      } catch (submitError) {
        let value2;
        if (submitError instanceof Error) {
          value2 = submitError.message;
        } else {
          value2 = "";
        }
        setError(value2 || `Could not duplicate the ${noun}.`);
        setBusy(false);
      }
    };

    {
      const canSubmit =
          !busy &&
          selectedId != undefined &&
          (!isGrouping || (tree.status === "ready" && parentId != undefined)),
        selectedShowcaseName = showcases.find(
          (showcase) => showcase.id === selectedId,
        )?.name;

      let resolvedOnClose, content;
      if (busy) {
        resolvedOnClose = undefined;
      } else {
        resolvedOnClose = onClose;
      }

      if (busy) {
        content = "Duplicating…";
      } else {
        content = "Duplicate";
      }
      return (
        <ShowcaseDialog
          onClose={resolvedOnClose}
          subtitle={`Copies the ${noun} and everything inside it. The copy is independent.`}
          title={`Duplicate “${source.name ?? `this ${noun}`}”`}
        >
          <form className="showcase-name-dialog" onSubmit={submit}>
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

            {Boolean(isGrouping) && (
              <ShowcaseDuplicateParents
                busy={busy}
                headingId={parentHeadingId}
                parentId={parentId}
                selectedShowcaseName={selectedShowcaseName}
                tree={tree}
                onRetry={() => setRetryCount((count) => count + 1)}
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
          </form>
        </ShowcaseDialog>
      );
    }
  };

export { ShowcaseDuplicateDialog };
