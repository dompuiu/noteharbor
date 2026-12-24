import type { ComponentProps, JSX } from "react";

interface BulkBarMoveIconProperties {
  readonly direction: "up" | "down";
}

interface BulkBarMoveButtonProperties {
  readonly direction: "up" | "down";
  readonly disabled: boolean;
  readonly onClick: () => void;
  readonly reason: string | undefined;
  readonly reasonId: string;
  readonly selectedNoun: string;
}

interface BulkBarMoveControlsProperties {
  readonly moveDownDisabled: boolean;
  readonly moveDownReason: string | undefined;
  readonly moveDownReasonId: string;
  readonly moveUpDisabled: boolean;
  readonly moveUpReason: string | undefined;
  readonly moveUpReasonId: string;
  readonly onMoveSelectionDown: () => void;
  readonly onMoveSelectionUp: () => void;
  readonly selectedNoun: string;
}

interface MoveReasonOptions {
  readonly canMove: boolean;
  readonly direction: "up" | "down";
  readonly saving: boolean;
  readonly selectionContiguous: boolean;
}

interface BulkBarMoveReasonProperties {
  readonly reason: string | undefined;
  readonly reasonId: string;
}

type MoveButtonAttributes = Omit<
  ComponentProps<"button">,
  "children" | "className"
>;

const moveDirectionLabel = function moveDirectionLabel(
    direction: "up" | "down",
  ): string {
    if (direction === "up") {
      return "top";
    }
    return "bottom";
  },
  moveBoundReason = function moveBoundReason(
    canMove: boolean,
    direction: "up" | "down",
  ): string | undefined {
    if (canMove) {
      return undefined;
    }
    return `The selection is already at the ${moveDirectionLabel(direction)}`;
  },
  moveReason = function moveReason(
    options: MoveReasonOptions,
  ): string | undefined {
    if (!options.selectionContiguous) {
      return "Select a continuous range to reorder";
    }
    if (options.saving) {
      return "Saving manual order…";
    }
    return moveBoundReason(options.canMove, options.direction);
  },
  moveButtonDescribedBy = function moveButtonDescribedBy(
    reason: string | undefined,
    reasonId: string,
  ): string | undefined {
    if (reason !== undefined && reason !== "") {
      return reasonId;
    }
    return undefined;
  },
  moveButtonOnClick = function moveButtonOnClick(
    isDisabled: boolean,
    onClick: () => void,
  ): (() => void) | undefined {
    if (isDisabled) {
      return undefined;
    }
    return onClick;
  },
  moveButtonTabIndex = function moveButtonTabIndex(
    isDisabled: boolean,
  ): number | undefined {
    if (isDisabled) {
      return -1;
    }
    return undefined;
  },
  moveIconPath = function moveIconPath(direction: "up" | "down"): string {
    if (direction === "up") {
      return "M12 19V5m0 0-6 6m6-6 6 6";
    }
    return "M12 5v14m0 0-6-6m6 6 6-6";
  },
  moveIconSvgAttributes =
    function moveIconSvgAttributes(): ComponentProps<"svg"> {
      return {
        "aria-hidden": "true",
        focusable: "false",
        height: "13",
        viewBox: "0 0 24 24",
        width: "13",
      };
    },
  MoveIconPath = function MoveIconPath({
    direction,
  }: BulkBarMoveIconProperties): JSX.Element {
    return (
      <path
        d={moveIconPath(direction)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    );
  },
  BulkBarMoveIcon = function BulkBarMoveIcon({
    direction,
  }: BulkBarMoveIconProperties): JSX.Element {
    return (
      <svg {...moveIconSvgAttributes()}>
        <MoveIconPath direction={direction} />
      </svg>
    );
  },
  BulkBarMoveReason = function BulkBarMoveReason({
    reason,
    reasonId,
  }: BulkBarMoveReasonProperties): JSX.Element | undefined {
    if (reason === undefined || reason === "") {
      return undefined;
    }
    return (
      <span className="table-bulk-bar-note" id={reasonId}>
        {reason}
      </span>
    );
  },
  moveButtonTitle = function moveButtonTitle(
    properties: BulkBarMoveButtonProperties,
  ): string {
    if (properties.reason !== undefined) {
      return properties.reason;
    }
    return `Move ${properties.selectedNoun} ${properties.direction}`;
  },
  moveButtonAttributes = function moveButtonAttributes(
    properties: BulkBarMoveButtonProperties,
  ): MoveButtonAttributes {
    return {
      "aria-describedby": moveButtonDescribedBy(
        properties.reason,
        properties.reasonId,
      ),
      "aria-disabled": properties.disabled || undefined,
      "aria-label": `Move ${properties.selectedNoun} ${properties.direction}`,
      onClick: moveButtonOnClick(properties.disabled, properties.onClick),
      tabIndex: moveButtonTabIndex(properties.disabled),
      title: moveButtonTitle(properties),
    };
  },
  BulkBarMoveButton = function BulkBarMoveButton(
    properties: BulkBarMoveButtonProperties,
  ): JSX.Element {
    const attributes = moveButtonAttributes(properties);
    return (
      <>
        <button {...attributes} className="table-bulk-bar-move" type="button">
          <BulkBarMoveIcon direction={properties.direction} />
        </button>
        <BulkBarMoveReason
          reason={properties.reason}
          reasonId={properties.reasonId}
        />
      </>
    );
  },
  upMoveProperties = function upMoveProperties(
    properties: BulkBarMoveControlsProperties,
  ): BulkBarMoveButtonProperties {
    return {
      direction: "up",
      disabled: properties.moveUpDisabled,
      onClick: properties.onMoveSelectionUp,
      reason: properties.moveUpReason,
      reasonId: properties.moveUpReasonId,
      selectedNoun: properties.selectedNoun,
    };
  },
  downMoveProperties = function downMoveProperties(
    properties: BulkBarMoveControlsProperties,
  ): BulkBarMoveButtonProperties {
    return {
      direction: "down",
      disabled: properties.moveDownDisabled,
      onClick: properties.onMoveSelectionDown,
      reason: properties.moveDownReason,
      reasonId: properties.moveDownReasonId,
      selectedNoun: properties.selectedNoun,
    };
  },
  BulkBarMoveControls = function BulkBarMoveControls(
    properties: BulkBarMoveControlsProperties,
  ): JSX.Element {
    return (
      <>
        <BulkBarMoveButton {...upMoveProperties(properties)} />
        <BulkBarMoveButton {...downMoveProperties(properties)} />
      </>
    );
  },
  tableBulkBarMoveModule = {
    BulkBarMoveControls,
    moveReason,
  };

export default tableBulkBarMoveModule;
