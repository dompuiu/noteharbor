import type { Offset, Size } from "./image-pan-zoom-layout";
import type { Direction } from "./keyboard";

interface DragState {
  readonly offset: Offset;
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
}

interface PanActionsDependencies {
  readonly clampOffset: (
    nextOffset: Offset,
    scale?: number,
    size?: Size,
  ) => Offset;
  readonly dragReference: LockedReferenceObject<DragState | undefined>;
  readonly effectiveOffset: Offset;
  readonly overflowX: number;
  readonly overflowY: number;
  readonly pannable: boolean;
  readonly setOffset: (
    value: Offset | ((currentOffset: Offset) => Offset),
  ) => void;
  readonly setIsDragging: (isValue: boolean) => void;
}

interface PanActions {
  readonly onImagePointerDown: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerMove: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerUp: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly panStep: (direction: Direction) => void;
}

const PAN_OVERFLOW_FRACTION = 0.05,
  usePanActions = function usePanActions({
    clampOffset,
    dragReference,
    effectiveOffset,
    overflowX,
    overflowY,
    pannable,
    setOffset,
    setIsDragging,
  }: PanActionsDependencies): PanActions {
    const panBy = function panBy(deltaX: number, deltaY: number): void {
        if (!pannable) {
          return;
        }

        setOffset((currentOffset) => {
          const base = clampOffset(currentOffset);
          return clampOffset({
            x: base.x + deltaX,
            y: base.y + deltaY,
          });
        });
      },
      // A modified arrow moves the plate by a fraction of the overflow on that
      // Axis, so the step gets shorter near an edge.
      panStep = function panStep(direction: Direction): void {
        switch (direction) {
          case "left": {
            panBy(overflowX * PAN_OVERFLOW_FRACTION, 0);

            break;
          }
          case "right": {
            panBy(-overflowX * PAN_OVERFLOW_FRACTION, 0);

            break;
          }
          case "up": {
            panBy(0, overflowY * PAN_OVERFLOW_FRACTION);

            break;
          }
          default: {
            panBy(0, -overflowY * PAN_OVERFLOW_FRACTION);
          }
        }
      },
      onImagePointerDown = function onImagePointerDown(
        event: LockedReactPointerEvent<LockedHTMLImageElement>,
      ): void {
        if (!pannable) {
          return;
        }

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        Reflect.set(dragReference, "current", {
          offset: effectiveOffset,
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        });
        setIsDragging(true);
      },
      onImagePointerMove = function onImagePointerMove(
        event: LockedReactPointerEvent<LockedHTMLImageElement>,
      ): void {
        const drag = dragReference.current;

        if (!drag || drag.pointerId !== event.pointerId) {
          return;
        }

        setOffset(
          clampOffset({
            x: drag.offset.x + event.clientX - drag.x,
            y: drag.offset.y + event.clientY - drag.y,
          }),
        );
      },
      onImagePointerUp = function onImagePointerUp(
        event: LockedReactPointerEvent<LockedHTMLImageElement>,
      ): void {
        const drag = dragReference.current;

        if (!drag || drag.pointerId !== event.pointerId) {
          return;
        }

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        Reflect.set(dragReference, "current", undefined);
        setIsDragging(false);
      };

    return {
      onImagePointerDown,
      onImagePointerMove,
      onImagePointerUp,
      panStep,
    };
  },
  imagePanZoomPanActionsModule = {
    usePanActions,
  };

export default imagePanZoomPanActionsModule;
