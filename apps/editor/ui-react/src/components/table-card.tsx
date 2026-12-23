import type { DragEventHandler, JSX, ReactNode } from "react";

// The notes table's card shell: the bordered white card, its focus anchor, the
// Rail at the top when a loaded view has controls to put in it, and whatever
// Body the screen puts under it. Every state of the Table screen — loaded,
// Loading, failed, empty — is this same card, so the footprint holds from the
// First frame while the collection's name stays above it.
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
  renderTableRail = function renderTableRail({
    chipsOwnLine,
    hasRail,
    railActions,
    railActionsRef,
    railControls,
  }: {
    readonly chipsOwnLine: boolean;
    readonly hasRail: boolean;
    readonly railActions: LockedReactNode;
    readonly railActionsRef: LockedReference<LockedHTMLDivElement> | undefined;
    readonly railControls: LockedReactNode;
  }): ReactNode {
    if (!hasRail) {
      return undefined;
    }

    const railClassName = tableRailClassName(chipsOwnLine);

    return (
      <div className={`table-rail${railClassName}`}>
        {railControls}
        {Boolean(railActions) && (
          <div
            className="table-rail-actions"
            ref={(element: LockedHTMLDivElement | null): void => {
              const reference = railActionsRef;
              if (typeof reference === "function") {
                reference(element);
              } else if (reference !== undefined && reference !== null) {
                Reflect.set(reference, "current", element);
              }
            }}
          >
            {railActions}
          </div>
        )}
      </div>
    );
  },
  TableCard = function TableCard({
    cardClassName = "",
    children,
    focusAnchorRef,
    onDragOver,
    chipsOwnLine = false,
    railActions,
    railActionsRef,
    railControls,
    shellRef,
    shortcuts,
  }: TableCardProperties): JSX.Element {
    const hasRail = Boolean(railControls) || Boolean(railActions),
      resolvedClassName = tableShellClassName(cardClassName),
      content = renderTableRail({
        chipsOwnLine,
        hasRail,
        railActions,
        railActionsRef,
        railControls,
      });

    return (
      <>
        {shortcuts}
        <div
          className={`table-shell${resolvedClassName}`}
          onDragOver={onDragOver}
          ref={(element: LockedHTMLDivElement | null): void => {
            const reference = shellRef;
            if (typeof reference === "function") {
              reference(element);
            } else if (reference !== undefined && reference !== null) {
              Reflect.set(reference, "current", element);
            }
          }}
        >
          <span
            aria-hidden="true"
            className="table-focus-anchor"
            ref={(element: LockedHTMLElement | null): void => {
              const reference = focusAnchorRef;
              if (typeof reference === "function") {
                reference(element);
              } else if (reference !== undefined && reference !== null) {
                Reflect.set(reference, "current", element);
              }
            }}
            tabIndex={-1}
          />
          {content}
          {children}
        </div>
      </>
    );
  };

export default TableCard;
