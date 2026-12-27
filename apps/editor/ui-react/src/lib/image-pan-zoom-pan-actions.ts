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
  readonly imageReference: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly offsetReference: LockedReferenceObject<Offset>;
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
  applyImageOffset = function applyImageOffset(
    image: LockedHTMLImageElement | null,
    offset: Offset,
  ): void {
    if (image === null) {
      return;
    }
    Reflect.set(
      image.style,
      "transform",
      `translate(${offset.x}px, ${offset.y}px)`,
    );
  },
  commitOffset = function commitOffset(
    dependencies: PanActionsDependencies,
    offset: Offset,
  ): void {
    Reflect.set(dependencies.offsetReference, "current", offset);
    applyImageOffset(dependencies.imageReference.current, offset);
  },
  panOffsetBy = function panOffsetBy(
    dependencies: PanActionsDependencies,
    deltaX: number,
    deltaY: number,
  ): void {
    if (!dependencies.pannable) {
      return;
    }

    const base = dependencies.clampOffset(dependencies.offsetReference.current),
      nextOffset = dependencies.clampOffset({
        x: base.x + deltaX,
        y: base.y + deltaY,
      });
    commitOffset(dependencies, nextOffset);
    dependencies.setOffset(nextOffset);
  },
  panDirection = function panDirection(direction: Direction): Offset {
    if (direction === "left") {
      return { x: 1, y: 0 };
    }
    if (direction === "right") {
      return { x: -1, y: 0 };
    }
    if (direction === "up") {
      return { x: 0, y: 1 };
    }
    return { x: 0, y: -1 };
  },
  // A modified arrow moves the plate by a fraction of the overflow on that
  // Axis, so the step gets shorter near an edge.
  panStepBy = function panStepBy(
    dependencies: PanActionsDependencies,
    direction: Direction,
  ): void {
    const vector = panDirection(direction);

    panOffsetBy(
      dependencies,
      vector.x * dependencies.overflowX * PAN_OVERFLOW_FRACTION,
      vector.y * dependencies.overflowY * PAN_OVERFLOW_FRACTION,
    );
  },
  handlePointerDown = function handlePointerDown(
    dependencies: PanActionsDependencies,
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ): void {
    if (!dependencies.pannable) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    Reflect.set(dependencies.dragReference, "current", {
      offset: dependencies.effectiveOffset,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    });
    dependencies.setIsDragging(true);
  },
  handlePointerMove = function handlePointerMove(
    dependencies: PanActionsDependencies,
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ): void {
    const drag = dependencies.dragReference.current;
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    // oxlint-disable-next-line one-var -- nextOffset depends on drag after the pointer-id guard
    const nextOffset = dependencies.clampOffset({
        x: drag.offset.x + event.clientX - drag.x,
        y: drag.offset.y + event.clientY - drag.y,
      }),
      { current: image } = dependencies.imageReference;
    Reflect.set(dependencies.offsetReference, "current", nextOffset);
    applyImageOffset(image, nextOffset);
    dependencies.setOffset(nextOffset);
  },
  handlePointerUp = function handlePointerUp(
    dependencies: PanActionsDependencies,
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ): void {
    const drag = dependencies.dragReference.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    Reflect.set(dependencies.dragReference, "current", undefined);
    dependencies.setOffset(dependencies.offsetReference.current);
    dependencies.setIsDragging(false);
  },
  usePanActions = function usePanActions(
    dependencies: PanActionsDependencies,
  ): PanActions {
    return {
      onImagePointerDown: (event): void => {
        handlePointerDown(dependencies, event);
      },
      onImagePointerMove: (event): void => {
        handlePointerMove(dependencies, event);
      },
      onImagePointerUp: (event): void => {
        handlePointerUp(dependencies, event);
      },
      panStep: (direction): void => {
        panStepBy(dependencies, direction);
      },
    };
  },
  imagePanZoomPanActionsModule = {
    usePanActions,
  };

export default imagePanZoomPanActionsModule;
