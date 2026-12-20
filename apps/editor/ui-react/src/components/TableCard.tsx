import type { DragEventHandler, ReactNode, Ref } from "react";

// The notes table's card shell: the bordered white card, its focus anchor, the
// Rail at the top when a loaded view has controls to put in it, and whatever
// Body the screen puts under it. Every state of the Table screen — loaded,
// Loading, failed, empty — is this same card, so the footprint holds from the
// First frame while the collection's name stays above it.
export interface TableCardProps {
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

export const TableCard = function TableCard({
  cardClassName = "",
  children,
  focusAnchorRef,
  onDragOver,
  chipsOwnLine = false,
  railActions = null,
  railActionsRef,
  railControls = null,
  shellRef,
  shortcuts = null,
}: TableCardProps) {
  const hasRail = Boolean(railControls || railActions);

  return (
    <>
      {shortcuts}
      <div
        className={`table-shell${cardClassName ? ` ${cardClassName}` : ""}`}
        onDragOver={onDragOver}
        ref={shellRef}
      >
        <span
          aria-hidden="true"
          className="table-focus-anchor"
          ref={focusAnchorRef as Ref<HTMLSpanElement>}
          tabIndex={-1}
        />
        {hasRail ? (
          <div
            className={`table-rail${chipsOwnLine ? " table-rail--chips-own-line" : ""}`}
          >
            {railControls}
            {railActions ? (
              <div className="table-rail-actions" ref={railActionsRef}>
                {railActions}
              </div>
            ) : null}
          </div>
        ) : null}
        {children}
      </div>
    </>
  );
};
