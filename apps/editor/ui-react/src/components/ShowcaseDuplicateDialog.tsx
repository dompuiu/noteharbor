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
  onDuplicate: (
    showcaseId: number,
    parentId?: number | null,
  ) => Promise<void> | void;
}

const initialShowcaseId = function initialShowcaseId(
    showcases: Showcase[],
    isGrouping: boolean,
    source: ShowcaseNode,
  ) {
    if (isGrouping) {
      return showcases[0]?.id ?? null;
    }

    return (
      showcases.find(
        (showcase) => !placesCategory(showcase, source.category_id),
      )?.id ?? null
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
      [selectedId, setSelectedId] = useState<number | null>(() =>
        initialShowcaseId(showcases, isGrouping, source),
      ),
      [parentId, setParentId] = useState<number | null>(null),
      [tree, setTree] = useState<DuplicateTreeState>({
        choices: [],
        error: "",
        status: "loading",
      }),
      [retryCount, setRetryCount] = useState(0),
      treeQueryKey = chooseLazy(
        isGrouping && selectedId != null,
        () => `${selectedId}:${retryCount}`,
        () => null,
      ),
      [preparedTreeQueryKey, setPreparedTreeQueryKey] = useState<string | null>(
        null,
      );
    if (preparedTreeQueryKey !== treeQueryKey) {
      setPreparedTreeQueryKey(treeQueryKey);
      if (treeQueryKey != null) {
        setTree({ choices: [], error: "", status: "loading" });
        setParentId(null);
      }
    }

    useEffect(() => {
      if (treeQueryKey == null || selectedId == null) {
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
          setParentId(choices[0]?.id ?? null);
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

      if (selectedId == null || busy) {
        return;
      }

      if (isGrouping && parentId == null) {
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
          selectedId != null &&
          (!isGrouping || (tree.status === "ready" && parentId != null)),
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
