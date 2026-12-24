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
  createOpenAction = function createOpenAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      icon: "open",
      key: "open",
      label: "Open",
      onSelect: (): void => {
        properties.handlers.onOpenNote(properties.note.id);
      },
    };
  },
  createEditAction = function createEditAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      icon: "edit",
      key: "edit",
      label: "Edit",
      onSelect: (): void => {
        properties.handlers.onEditNote(properties.note.id);
      },
      shortcut: "e",
    };
  },
  createCopyAction = function createCopyAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      icon: "copy",
      key: "copy",
      label: "Copy details",
      onSelect: (): void => {
        properties.handlers.onCopyNote(properties.note);
      },
      shortcut: "c",
    };
  },
  createInsertAction = function createInsertAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      icon: "insert",
      key: "insert",
      label: "Insert note below",
      onSelect: (): void => {
        properties.handlers.onInsertNoteAfter(properties.note.id);
      },
      shortcut: "a",
    };
  },
  createSourceAction = function createSourceAction(
    url: string,
  ): ActionsMenuItem {
    return {
      href: url,
      icon: "source",
      key: "source",
      label: "Open source",
    };
  },
  createMoveAction = function createMoveAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      icon: "move",
      key: "move",
      label: "Move to…",
      onSelect: (): void => {
        properties.handlers.onMoveNote(properties.note.id);
      },
    };
  },
  createMoveUpAction = function createMoveUpAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      disabled: !properties.canMoveUp,
      icon: "arrow-up",
      key: "move-up",
      label: "Move up",
      onSelect: (): void => {
        properties.handlers.onReorderNote(properties.note.id, -1);
      },
    };
  },
  createMoveDownAction = function createMoveDownAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      disabled: !properties.canMoveDown,
      icon: "arrow-down",
      key: "move-down",
      label: "Move down",
      onSelect: (): void => {
        properties.handlers.onReorderNote(properties.note.id, 1);
      },
    };
  },
  createDeleteAction = function createDeleteAction(
    properties: NoteRowActionsCellProperties,
  ): ActionsMenuItem {
    return {
      danger: true,
      icon: "delete",
      key: "delete",
      label: "Delete",
      onSelect: (): void => {
        properties.handlers.onDeleteNote(properties.note.id);
      },
      separated: true,
      shortcut: "d",
    };
  },
  buildSourceActions = function buildSourceActions(
    properties: NoteRowActionsCellProperties,
  ): readonly ActionsMenuItem[] {
    const { url } = properties.note;
    if (url !== undefined && url.length > 0) {
      return [createSourceAction(url)];
    }
    return [];
  },
  buildMoveActions = function buildMoveActions(
    properties: NoteRowActionsCellProperties,
  ): readonly ActionsMenuItem[] {
    if (properties.canMove) {
      return [createMoveAction(properties)];
    }
    return [];
  },
  buildReorderActions = function buildReorderActions(
    properties: NoteRowActionsCellProperties,
  ): readonly ActionsMenuItem[] {
    if (!properties.canReorder) {
      return [];
    }
    // This menu is row-scoped: it moves this row alone, even when other
    // Rows are selected. Moving a selection is the bulk bar's job.
    return [createMoveUpAction(properties), createMoveDownAction(properties)];
  },
  buildActionItems = function buildActionItems(
    properties: NoteRowActionsCellProperties,
  ): readonly ActionsMenuItem[] {
    return [
      createOpenAction(properties),
      createEditAction(properties),
      createCopyAction(properties),
      createInsertAction(properties),
      ...buildSourceActions(properties),
      ...buildMoveActions(properties),
      ...buildReorderActions(properties),
      createDeleteAction(properties),
    ];
  },
  createActionsReference = function createActionsReference(
    properties: NoteRowActionsCellProperties,
  ): (instance: TableViewTypes.ActionsMenuHandle | null) => void {
    return function actionsReference(instance): void {
      properties.handlers.onActionsRef(properties.note.id, instance);
    };
  },
  NoteRowActionsCell = function NoteRowActionsCell(
    properties: NoteRowActionsCellProperties,
  ): JSX.Element {
    const cell = resolveCellAttributes(properties.model, properties.column),
      items = buildActionItems(properties);
    return (
      <td className={cell.elementClass} style={cell.style}>
        <ActionsMenu
          items={items}
          label={`Actions for ${properties.noteLabel}`}
          ref={createActionsReference(properties)}
          shortcut="o"
        />
      </td>
    );
  };

export default NoteRowActionsCell;
