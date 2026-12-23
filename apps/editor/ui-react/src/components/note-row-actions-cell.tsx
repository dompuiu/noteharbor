import ActionsMenu from "./actions-menu";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type TableViewTypes from "../types/table-view";
import noteRowHelpersModule from "./note-row-helpers";

interface ActionsMenuItem {
  readonly key: string;
  readonly icon: string;
  readonly label: string;
  readonly onSelect?: () => void;
  readonly href?: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  readonly separated?: boolean;
}

interface NoteRowActionsCellProperties {
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly column: DomainTypes.TableColumn;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
}

const { resolveCellAttributes } = noteRowHelpersModule,
  NoteRowActionsCell = function NoteRowActionsCell({
    canMove,
    canMoveDown,
    canMoveUp,
    canReorder,
    column,
    handlers,
    model,
    note,
    noteLabel,
  }: NoteRowActionsCellProperties): JSX.Element {
    const {
        onActionsRef,
        onCopyNote,
        onDeleteNote,
        onEditNote,
        onInsertNoteAfter,
        onMoveNote,
        onOpenNote,
        onReorderNote,
      } = handlers,
      cell = resolveCellAttributes(model, column),
      items: ActionsMenuItem[] = [
        {
          icon: "open",
          key: "open",
          label: "Open",
          onSelect: (): void => {
            onOpenNote(note.id);
          },
        },
        {
          icon: "edit",
          key: "edit",
          label: "Edit",
          onSelect: (): void => {
            onEditNote(note.id);
          },
          shortcut: "e",
        },
        {
          icon: "copy",
          key: "copy",
          label: "Copy details",
          onSelect: (): void => {
            onCopyNote(note);
          },
          shortcut: "c",
        },
        {
          icon: "insert",
          key: "insert",
          label: "Insert note below",
          onSelect: (): void => {
            onInsertNoteAfter(note.id);
          },
          shortcut: "a",
        },
      ],
      actionsReference = function actionsReference(
        instance: TableViewTypes.ActionsMenuHandle | null,
      ): void {
        onActionsRef(note.id, instance);
      };

    if (note.url !== undefined && note.url.length > 0) {
      items.push({
        href: note.url,
        icon: "source",
        key: "source",
        label: "Open source",
      });
    }

    if (canMove) {
      items.push({
        icon: "move",
        key: "move",
        label: "Move to…",
        onSelect: () => {
          onMoveNote(note.id);
        },
      });
    }

    if (canReorder) {
      // This menu is row-scoped: it moves this row alone, even when other
      // Rows are selected. Moving a selection is the bulk bar's job.
      items.push(
        {
          disabled: !canMoveUp,
          icon: "arrow-up",
          key: "move-up",
          label: "Move up",
          onSelect: () => {
            onReorderNote(note.id, -1);
          },
        },
        {
          disabled: !canMoveDown,
          icon: "arrow-down",
          key: "move-down",
          label: "Move down",
          onSelect: () => {
            onReorderNote(note.id, 1);
          },
        },
      );
    }

    items.push({
      danger: true,
      icon: "delete",
      key: "delete",
      label: "Delete",
      onSelect: () => {
        onDeleteNote(note.id);
      },
      // Delete is destructive and always closes the menu: the rule sets it
      // Apart, whether Move to… precedes it or not.
      separated: true,
      shortcut: "d",
    });

    return (
      <td className={cell.elementClass} style={cell.style}>
        <ActionsMenu
          items={items}
          label={`Actions for ${noteLabel}`}
          ref={actionsReference}
          shortcut="o"
        />
      </td>
    );
  };

export default NoteRowActionsCell;
