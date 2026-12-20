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
      noun = isGrouping ? "grouping" : "category",
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      [selectedId, setSelectedId] = useState<number | null>(() =>
        initialShowcaseId(showcases, isGrouping, source),
      ),
      [parentId, setParentId] = useState<number | null>(null),
      [tree, setTree] = useState<DuplicateTreeState>({
        status: "loading",
        choices: [],
        error: "",
      }),
      [retryCount, setRetryCount] = useState(0),
      treeQueryKey =
        isGrouping && selectedId != null ? `${selectedId}:${retryCount}` : null,
      [preparedTreeQueryKey, setPreparedTreeQueryKey] = useState<string | null>(
        null,
      );
    if (preparedTreeQueryKey !== treeQueryKey) {
      setPreparedTreeQueryKey(treeQueryKey);
      if (treeQueryKey != null) {
        setTree({ status: "loading", choices: [], error: "" });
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
          setTree({ status: "ready", choices, error: "" });
          setParentId(choices[0]?.id ?? null);
        })
        .catch((loadError) => {
          if (!active) {
            return;
          }

          setTree({
            status: "failed",
            choices: [],
            error: errorMessage(loadError) || "Could not load the showcase.",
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
        await onDuplicate(selectedId, isGrouping ? parentId : undefined);
        onClose?.();
      } catch (submitError) {
        setError(
          (submitError instanceof Error ? submitError.message : "") ||
            `Could not duplicate the ${noun}.`,
        );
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

      return (
        <ShowcaseDialog
          onClose={busy ? undefined : onClose}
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

            {isGrouping ? (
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
            ) : null}

            {error ? (
              <p className="showcase-error" role="alert">
                {error}
              </p>
            ) : null}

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
                {busy ? "Duplicating…" : "Duplicate"}
              </button>
            </div>
          </form>
        </ShowcaseDialog>
      );
    }
  };

export { ShowcaseDuplicateDialog };
