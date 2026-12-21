import type { DragEventHandler, ReactNode, Ref } from "react";

// The notes table's card shell: the bordered white card, its focus anchor, the
// Rail at the top when a loaded view has controls to put in it, and whatever
// Body the screen puts under it. Every state of the Table screen — loaded,
// Loading, failed, empty — is this same card, so the footprint holds from the
// First frame while the collection's name stays above it.
interface TableCardProperties {
  cardClassName?: string;
  children: ReactNode;
  chipsOwnLine?: boolean;
  focusAnchorRef?: Ref<HTMLElement>;
  onDragOver?: DragEventHandler<HTMLDivElement>;
  railActions?: ReactNode;
  railActionsRef?: Ref<HTMLDivElement>;
  railControls?: ReactNode;
  shellRef?: Ref<HTMLDivElement>;
  shortcuts?: ReactNode;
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
    chipsOwnLine: boolean;
    hasRail: boolean;
    railActions: ReactNode;
    railActionsRef: Ref<HTMLDivElement> | undefined;
    railControls: ReactNode;
  }): ReactNode {
    if (!hasRail) {
      return undefined;
    }

    const railClassName = tableRailClassName(chipsOwnLine);

    return (
      <div className={`table-rail${railClassName}`}>
        {railControls}
        {Boolean(railActions) && (
          <div className="table-rail-actions" ref={railActionsRef}>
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
  }: TableCardProperties) {
    const hasRail = Boolean(railControls || railActions),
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
          ref={shellRef}
        >
          <span
            aria-hidden="true"
            className="table-focus-anchor"
            ref={focusAnchorRef}
            tabIndex={-1}
          />
          {content}
          {children}
        </div>
      </>
    );
  };

export default TableCard;
