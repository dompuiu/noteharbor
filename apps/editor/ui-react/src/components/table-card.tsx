import type { DragEventHandler, JSX } from "react";

interface TableCardProperties {
  readonly cardClassName?: string;
  readonly children: LockedReactNode;
  readonly chipsOwnLine?: boolean;
  readonly focusAnchorRef?: LockedReference<LockedHTMLElement>;
  readonly onDragOver?: DragEventHandler<LockedHTMLDivElement>;
  readonly railActions?: LockedReactNode;
  readonly railActionsRef?: LockedReference<LockedHTMLDivElement>;
  readonly railControls?: LockedReactNode;
  readonly shellRef?: LockedReference<LockedHTMLDivElement>;
  readonly shortcuts?: LockedReactNode;
}

interface TableRailProperties {
  readonly chipsOwnLine: boolean;
  readonly railActions: LockedReactNode;
  readonly railActionsRef: LockedReference<LockedHTMLDivElement> | undefined;
  readonly railControls: LockedReactNode;
}

interface TableRailActionsProperties {
  readonly railActions: LockedReactNode;
  readonly railActionsRef: LockedReference<LockedHTMLDivElement> | undefined;
}

interface TableContentProperties extends TableCardProperties {
  readonly resolvedClassName: string;
  readonly hasRail: boolean;
}

interface TableFocusAnchorProperties {
  readonly focusAnchorRef: LockedReference<LockedHTMLElement> | undefined;
}

const tableShellClassName = function tableShellClassName(
    cardClassName: string,
  ): string {
    if (cardClassName) {
      return ` ${cardClassName}`;
    }
    return "";
  },
  tableRailClassName = function tableRailClassName(
    isChipsOwnLine: boolean,
  ): string {
    if (isChipsOwnLine) {
      return " table-rail--chips-own-line";
    }
    return "";
  },
  assignReference = function assignReference<ElementType>(
    reference: LockedReference<ElementType> | undefined,
    element: ElementType | null,
  ): void {
    if (typeof reference === "function") {
      reference(element);
    } else if (reference !== undefined && reference !== null) {
      Reflect.set(reference, "current", element);
    }
  },
  TableRailActions = function TableRailActions({
    railActions,
    railActionsRef,
  }: TableRailActionsProperties): JSX.Element {
    return (
      <div
        className="table-rail-actions"
        ref={(element: LockedHTMLDivElement | null): void => {
          assignReference(railActionsRef, element);
        }}
      >
        {railActions}
      </div>
    );
  },
  TableRail = function TableRail({
    chipsOwnLine,
    railActions,
    railActionsRef,
    railControls,
  }: TableRailProperties): JSX.Element {
    return (
      <div className={`table-rail${tableRailClassName(chipsOwnLine)}`}>
        {railControls}
        {Boolean(railActions) && (
          <TableRailActions
            railActions={railActions}
            railActionsRef={railActionsRef}
          />
        )}
      </div>
    );
  },
  TableFocusAnchor = function TableFocusAnchor({
    focusAnchorRef,
  }: TableFocusAnchorProperties): JSX.Element {
    return (
      <span
        aria-hidden="true"
        className="table-focus-anchor"
        ref={(element: LockedHTMLElement | null): void => {
          assignReference(focusAnchorRef, element);
        }}
        tabIndex={-1}
      />
    );
  },
  tableRailProperties = function tableRailProperties(
    properties: TableContentProperties,
  ): TableRailProperties {
    return {
      chipsOwnLine: properties.chipsOwnLine ?? false,
      railActions: properties.railActions,
      railActionsRef: properties.railActionsRef,
      railControls: properties.railControls,
    };
  },
  TableContent = function TableContent(
    properties: TableContentProperties,
  ): JSX.Element {
    return (
      <div
        className={`table-shell${properties.resolvedClassName}`}
        onDragOver={properties.onDragOver}
        ref={(element: LockedHTMLDivElement | null): void => {
          assignReference(properties.shellRef, element);
        }}
      >
        <TableFocusAnchor focusAnchorRef={properties.focusAnchorRef} />
        {properties.hasRail && (
          <TableRail {...tableRailProperties(properties)} />
        )}
        {properties.children}
      </div>
    );
  },
  TableCard = function TableCard(properties: TableCardProperties): JSX.Element {
    const cardClassName = properties.cardClassName ?? "",
      resolvedClassName = tableShellClassName(cardClassName);
    return (
      <>
        {properties.shortcuts}
        <TableContent
          {...properties}
          hasRail={
            Boolean(properties.railControls) || Boolean(properties.railActions)
          }
          resolvedClassName={resolvedClassName}
        />
      </>
    );
  };

export default TableCard;
