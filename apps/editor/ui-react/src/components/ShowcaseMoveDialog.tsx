import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import {
  findNodeById,
  findNodeIdPath,
  findParentId,
  showcaseNodeLabel,
} from "../lib/showcaseTree";
import { ShowcaseDialog } from "./ShowcaseDialog";
import type { ShowcaseNode } from "../types/domain";

interface MoveDestinationRow {
  id: number | undefined;
  name: string | undefined;
  depth: number;
  kind: string;
  disabled?: boolean;
  why?: string;
}

interface ShowcaseMoveDialogProps {
  nodes: ShowcaseNode[];
  onClose: () => void;
  onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | boolean;
  source: ShowcaseNode;
}

const destinationRows = function destinationRows(
    nodes: ShowcaseNode[],
    source: ShowcaseNode,
  ): MoveDestinationRow[] {
    const rows: MoveDestinationRow[] = [
        {
          depth: 0,
          id: undefined,
          kind: "Level",
          name: "Showcase (top level)",
        },
      ],
      walk = (level: ShowcaseNode[] | undefined, depth: number) => {
        for (const node of level ?? []) {
          if (node.node_type !== "category" && node.node_type !== "grouping") {
            continue;
          }

          const isSelf = node.id === source.id,
            nodePath = findNodeIdPath(nodes, node.id),
            isInside = nodePath.includes(source.id) && node.id !== source.id,
            wrongLevel = source.node_type === "category",
            disabled = isSelf || isInside || wrongLevel;

          let kindValue, whyValue;
          if (node.node_type === "category") {
            kindValue = "Category";
          } else {
            kindValue = "Grouping";
          }

          if (isSelf) {
            whyValue = "cannot move into itself";
          } else if (isInside) {
            whyValue = "inside this item";
          } else {
            whyValue = "";
          }
          rows.push({
            depth,
            disabled,
            id: node.id,
            kind: kindValue,
            name: node.name,
            why: whyValue,
          });
          walk(node.children, depth + 1);
        }
      };

    walk(nodes, 0);

    return rows.map((row) => {
      if (row.id == undefined) {
        let disabledValue, whyValue;
        if (source.node_type === "category") {
          disabledValue = false;
        } else {
          disabledValue = true;
        }

        if (source.node_type === "category") {
          whyValue = "";
        } else {
          whyValue = "needs a category or grouping";
        }
        return {
          ...row,
          disabled: disabledValue,
          why: whyValue,
        };
      }
      return row;
    });
  },
  // The keyboard and single-pointer path for nesting. It lists every container
  // In the tree, disables the destinations the server would refuse, and appends
  // To the chosen level. Dragging can only reach the cards on screen; this dialog
  // Reaches the rest.
  ShowcaseMoveDialog = function ShowcaseMoveDialog({
    nodes,
    onClose,
    onMove,
    source,
  }: ShowcaseMoveDialogProps) {
    const [error, setError] = useState(""),
      [saving, setSaving] = useState(false),
      rows = destinationRows(nodes, source),
      currentParent = findParentId(nodes, source.id),
      selected =
        rows.find((row) => row.id === currentParent && !row.disabled) ??
        rows.find((row) => !row.disabled);
    let note, handleSubmit, resolvedOnClose, content;
    if (source.node_type === "category") {
      note = "A category placement stays at the top level.";
    } else {
      note = "The card appends to the end of the chosen level.";
    }

    handleSubmit = async function handleSubmit(
      event: FormEvent<HTMLFormElement>,
    ) {
      event.preventDefault();

      if (saving) {
        return;
      }

      const data = new FormData(event.currentTarget),
        raw = data.get("showcase-move-destination");
      let parentId, parent, position;
      if (raw === "" || raw == undefined) {
        parentId = undefined;
      } else {
        parentId = Number(raw);
      }

      if (parentId == undefined) {
        parent = undefined;
      } else {
        parent = findNodeById(nodes, parentId);
      }

      position = (parent?.children ?? []).filter(
        (child) => child.id !== source.id,
      ).length;

      setSaving(true);
      setError("");

      {
        const moved = await onMove(source.id, parentId, position);

        if (moved) {
          onClose();
          return;
        }
      }

      setSaving(false);
      setError("Could not move the item. The card stayed where it was.");
    };

    if (saving) {
      resolvedOnClose = () => {};
    } else {
      resolvedOnClose = onClose;
    }

    if (saving) {
      content = "Moving…";
    } else {
      content = "Move";
    }
    return (
      <ShowcaseDialog
        onClose={resolvedOnClose}
        subtitle={note}
        title={`Move “${showcaseNodeLabel(source)}” into…`}
      >
        <form className="showcase-move-form" onSubmit={handleSubmit}>
          <div
            aria-label="Destination"
            className="showcase-move-list"
            role="radiogroup"
          >
            {rows.map((row) => {
              let resolvedClassName;
              if (row.disabled) {
                resolvedClassName = " showcase-move-option--disabled";
              } else {
                resolvedClassName = "";
              }
              return (
                <label
                  className={`showcase-move-option${resolvedClassName}`}
                  key={row.id ?? "root"}
                  style={
                    { "--showcase-move-depth": row.depth } as CSSProperties
                  }
                >
                  <input
                    autoFocus={row.id === selected?.id}
                    defaultChecked={row.id === selected?.id}
                    disabled={row.disabled}
                    name="showcase-move-destination"
                    type="radio"
                    value={row.id ?? ""}
                  />
                  <span className="showcase-move-name">{row.name}</span>
                  {Boolean(row.why) && (
                    <span className="showcase-move-why">{row.why}</span>
                  )}
                  <span className="showcase-move-kind">{row.kind}</span>
                </label>
              );
            })}
          </div>

          {Boolean(error) && (
            <p className="showcase-move-error" role="alert">
              {error}
            </p>
          )}

          <div className="showcase-move-actions">
            <button
              className="button"
              disabled={saving}
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              className="button button-primary"
              disabled={saving || !selected}
              type="submit"
            >
              {content}
            </button>
          </div>
        </form>
      </ShowcaseDialog>
    );
  };

export { ShowcaseMoveDialog };
