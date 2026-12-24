// Leading+trailing throttle for a walk through a list.
//
// A held arrow key repeats faster than the slideshow can paint a new note. The
// First press moves immediately; presses that arrive inside the interval wait
// For the remaining time and then apply only the newest one. The result is at
// Most one move per interval, with the last press never lost.
//
// `walking` stays true for a short while after the last applied move so
// Callers can defer expensive work (large image scans). A single tap settles
// Quickly; a burst of presses keeps it true for longer, because that is when
// The next key is likely to arrive and throw the work away.
import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";

interface UsePacedMoveOptions {
  readonly continuousWindowMs?: number;
  readonly discreteSettleMs?: number;
  readonly intervalMs?: number;
  readonly settleMs?: number;
}

interface PendingMove {
  readonly continuous: boolean;
  readonly move: () => void;
}

interface UsePacedMoveResult {
  readonly cancelPendingMove: () => void;
  readonly requestMove: (move: () => void) => void;
  readonly walking: boolean;
}

interface PacedMoveTimeReferences {
  readonly lastMoveAtReference: LockedReferenceObject<number>;
  readonly lastRequestAtReference: LockedReferenceObject<number>;
  readonly pendingMoveReference: LockedReferenceObject<PendingMove | undefined>;
}

interface PacedMoveTimerReferences {
  readonly moveTimerReference: MoveTimerReference;
  readonly settleTimerReference: MoveTimerReference;
}

interface WalkingState {
  readonly setWalking: Dispatch<SetStateAction<boolean>>;
  readonly walking: boolean;
}

interface ResolvedPacedMoveOptions {
  readonly continuousWindowMs: number;
  readonly discreteSettleMs: number;
  readonly intervalMs: number;
  readonly settleMs: number;
}

interface PacedMoveContext extends ResolvedPacedMoveOptions {
  readonly lastMoveAtReference: LockedReferenceObject<number>;
  readonly lastRequestAtReference: LockedReferenceObject<number>;
  readonly moveTimerReference: MoveTimerReference;
  readonly pendingMoveReference: LockedReferenceObject<PendingMove | undefined>;
  readonly setWalking: Dispatch<SetStateAction<boolean>>;
  readonly settleTimerReference: MoveTimerReference;
}

type MoveTimerReference = LockedReferenceObject<
  Readonly<ReturnType<typeof setTimeout>> | undefined
>;

const DEFAULT_INTERVAL_MS = 200,
  DEFAULT_SETTLE_MS = 300,
  DEFAULT_DISCRETE_SETTLE_MS = 120,
  DEFAULT_CONTINUOUS_WINDOW_MS = 250,
  clearMoveTimer = function clearMoveTimer(
    timerReference: MoveTimerReference,
  ): void {
    if (!timerReference.current) {
      return;
    }
    clearTimeout(timerReference.current);
    Reflect.set(timerReference, "current", undefined);
  },
  scheduleSettleTimeout = function scheduleSettleTimeout(
    context: PacedMoveContext,
    isContinuous: boolean,
  ): void {
    if (context.settleTimerReference.current) {
      clearTimeout(context.settleTimerReference.current);
    }
    let value = context.discreteSettleMs;
    if (isContinuous) {
      value = context.settleMs;
    }
    const timer = setTimeout(() => {
      Reflect.set(context.settleTimerReference, "current", undefined);
      context.setWalking(false);
    }, value);
    Reflect.set(context.settleTimerReference, "current", timer);
  },
  runPacedMove = function runPacedMove(
    context: PacedMoveContext,
    move: () => void,
    isContinuous: boolean,
  ): void {
    Reflect.set(context.lastMoveAtReference, "current", Date.now());
    move();
    context.setWalking(true);
    scheduleSettleTimeout(context, isContinuous);
  },
  flushPendingPacedMove = function flushPendingPacedMove(
    context: PacedMoveContext,
  ): void {
    Reflect.set(context.moveTimerReference, "current", undefined);
    const pending = context.pendingMoveReference.current;
    Reflect.set(context.pendingMoveReference, "current", undefined);
    if (pending) {
      runPacedMove(context, pending.move, pending.continuous);
    }
  },
  schedulePendingMove = function schedulePendingMove(
    context: PacedMoveContext,
    remaining: number,
  ): void {
    if (context.moveTimerReference.current) {
      return;
    }
    const timer = setTimeout(() => {
      flushPendingPacedMove(context);
    }, remaining);
    Reflect.set(context.moveTimerReference, "current", timer);
  },
  isWithinContinuousWindow = function isWithinContinuousWindow(
    context: PacedMoveContext,
    now: number,
  ): boolean {
    return (
      now - context.lastRequestAtReference.current <= context.continuousWindowMs
    );
  },
  remainingPacedInterval = function remainingPacedInterval(
    context: PacedMoveContext,
    now: number,
  ): number {
    return context.intervalMs - (now - context.lastMoveAtReference.current);
  },
  runImmediatePacedMove = function runImmediatePacedMove(
    context: PacedMoveContext,
    move: () => void,
    isContinuous: boolean,
  ): void {
    Reflect.set(context.pendingMoveReference, "current", undefined);
    clearMoveTimer(context.moveTimerReference);
    runPacedMove(context, move, isContinuous);
  },
  // Only the newest press in this window matters; earlier ones would move
  // Through notes the collector never sees.
  requestPacedMove = function requestPacedMove(
    context: PacedMoveContext,
    move: () => void,
  ): void {
    const now = Date.now(),
      isContinuous = isWithinContinuousWindow(context, now),
      remaining = remainingPacedInterval(context, now);
    Reflect.set(context.lastRequestAtReference, "current", now);
    if (remaining <= 0) {
      runImmediatePacedMove(context, move, isContinuous);
      return;
    }
    Reflect.set(context.pendingMoveReference, "current", {
      continuous: isContinuous,
      move,
    });
    schedulePendingMove(context, remaining);
  },
  cancelPacedMove = function cancelPacedMove(context: PacedMoveContext): void {
    Reflect.set(context.pendingMoveReference, "current", undefined);
    if (!context.moveTimerReference.current) {
      return;
    }
    clearMoveTimer(context.moveTimerReference);
  },
  resolvePacedMoveOptions = function resolvePacedMoveOptions(
    options: UsePacedMoveOptions = {},
  ): ResolvedPacedMoveOptions {
    return {
      continuousWindowMs:
        options.continuousWindowMs ?? DEFAULT_CONTINUOUS_WINDOW_MS,
      discreteSettleMs: options.discreteSettleMs ?? DEFAULT_DISCRETE_SETTLE_MS,
      intervalMs: options.intervalMs ?? DEFAULT_INTERVAL_MS,
      settleMs: options.settleMs ?? DEFAULT_SETTLE_MS,
    };
  },
  usePacedMoveTimeReferences =
    function usePacedMoveTimeReferences(): PacedMoveTimeReferences {
      const lastMoveAtReference = useRef<number>(Number.NEGATIVE_INFINITY),
        lastRequestAtReference = useRef<number>(Number.NEGATIVE_INFINITY),
        pendingMoveReference = useRef<PendingMove | undefined>(undefined);
      return {
        lastMoveAtReference,
        lastRequestAtReference,
        pendingMoveReference,
      };
    },
  usePacedMoveTimerReferences =
    function usePacedMoveTimerReferences(): PacedMoveTimerReferences {
      const moveTimerReference = useRef<
          ReturnType<typeof setTimeout> | undefined
        >(undefined),
        settleTimerReference = useRef<
          ReturnType<typeof setTimeout> | undefined
        >(undefined);
      return { moveTimerReference, settleTimerReference };
    },
  useWalkingState = function useWalkingState(): WalkingState {
    const [walking, setWalking] = useState<boolean>(false);
    return { setWalking, walking };
  },
  usePacedMoveCleanup = function usePacedMoveCleanup(
    timerReferences: PacedMoveTimerReferences,
  ): void {
    const { moveTimerReference, settleTimerReference } = timerReferences;
    useEffect(() => {
      const returnValue = (): void => {
        clearMoveTimer(moveTimerReference);
        clearMoveTimer(settleTimerReference);
      };
      return returnValue;
    }, [moveTimerReference, settleTimerReference]);
  },
  usePacedMove = function usePacedMove(
    options: UsePacedMoveOptions = {},
  ): UsePacedMoveResult {
    const timeReferences = usePacedMoveTimeReferences(),
      timerReferences = usePacedMoveTimerReferences(),
      walkingState = useWalkingState(),
      context: PacedMoveContext = {
        ...resolvePacedMoveOptions(options),
        ...timeReferences,
        ...timerReferences,
        ...walkingState,
      },
      cancelPendingMove = cancelPacedMove.bind(undefined, context),
      requestMove = requestPacedMove.bind(undefined, context);
    usePacedMoveCleanup(timerReferences);
    return { cancelPendingMove, requestMove, walking: walkingState.walking };
  };

export default usePacedMove;
