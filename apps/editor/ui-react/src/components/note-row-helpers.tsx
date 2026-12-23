import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import tableCellsModule from "../lib/table-cells";

const { highlightTerms } = tableCellsModule,
  resolveRowStateClass = function resolveRowStateClass(
    isActive: boolean,
    elementClass: string,
  ): string | undefined {
    if (isActive) {
      return elementClass;
    }
    return undefined;
  },
  resolveAriaCurrent = function resolveAriaCurrent(
    isFindCurrent: boolean,
  ): "true" | undefined {
    if (isFindCurrent) {
      return "true";
    }
    return undefined;
  },
  mergeRowMarks = function mergeRowMarks(
    findMarks: Readonly<Record<string, readonly string[]>> | undefined,
    marks: Readonly<Record<string, readonly string[]>>,
  ): Record<string, readonly string[]> {
    if (!findMarks || Object.keys(findMarks).length === 0) {
      return marks;
    }

    const merged = { ...marks };

    for (const [key, terms] of Object.entries(findMarks)) {
      const nextMarks = new Set(merged[key]);
      for (const term of terms) {
        nextMarks.add(term);
      }
      merged[key] = [...nextMarks];
    }

    return merged;
  },
  resolveAriaKeyshortcuts = function resolveAriaKeyshortcuts(
    isReorderRail: boolean,
  ): string | undefined {
    if (isReorderRail) {
      return "Alt+ArrowUp Alt+ArrowDown";
    }
    return undefined;
  },
  isDragEvent = function isDragEvent<Item extends LockedHTMLElement>(
    value: unknown,
  ): value is LockedReactDragEvent<Item> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  toDragHandler = function toDragHandler<Item extends LockedHTMLElement>(
    handler: (event: LockedReactDragEvent<Item>) => void,
  ): (event: unknown) => void {
    return function handleDragEvent(event: unknown): void {
      if (isDragEvent<Item>(event)) {
        handler(event);
      }
    };
  },
  resolveOrderTitle = function resolveOrderTitle(
    displayOrder: number | undefined,
  ): string | undefined {
    if (displayOrder === undefined) {
      return undefined;
    }
    return String(displayOrder);
  },
  resolveCellAttributes = function resolveCellAttributes(
    model: TableViewTypes.NoteRowModel,
    column: DomainTypes.TableColumn,
  ): TableViewTypes.StickyCellAttributes {
    return model.cells.get(column.key) ?? {};
  },
  // An empty field reads as the same muted dash the tags, grade and
  // Thumbnail cells use, so one absence never looks like two different
  // Things across a row.
  resolvePlainDataContent = function resolvePlainDataContent(
    value: unknown,
    isEmpty: boolean,
    marks: readonly string[] | undefined,
  ): ReactNode {
    if (isEmpty) {
      return <span className="muted">-</span>;
    }
    return highlightTerms(value, marks);
  },
  DragHandleDots = function DragHandleDots(): JSX.Element {
    return (
      <span className="drag-handle-dots" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
    );
  },
  TableDropPlaceholderRow = function TableDropPlaceholderRow({
    totalColumnCount,
  }: {
    readonly totalColumnCount: number;
  }): JSX.Element {
    return (
      <tr className="table-drop-placeholder-row" aria-hidden="true">
        <td className="table-drop-placeholder-cell" colSpan={totalColumnCount}>
          <span className="table-drop-placeholder-line" />
        </td>
      </tr>
    );
  },
  noteRowHelpersModule = {
    DragHandleDots,
    TableDropPlaceholderRow,
    mergeRowMarks,
    resolveAriaCurrent,
    resolveAriaKeyshortcuts,
    resolveCellAttributes,
    resolveOrderTitle,
    resolvePlainDataContent,
    resolveRowStateClass,
    toDragHandler,
  };

export default noteRowHelpersModule;
