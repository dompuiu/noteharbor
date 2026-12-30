/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, import/no-named-export, typescript/prefer-readonly-parameter-types, typescript/strict-void-return -- Paced move owns timers, refs, and walking state in one controller. */
import { createSignal, onCleanup } from "solid-js";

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

interface PacedMoveContext {
  readonly continuousWindowMs: number;
  readonly discreteSettleMs: number;
  readonly intervalMs: number;
  readonly lastMoveAtReference: LockedReferenceObject<number>;
  readonly lastRequestAtReference: LockedReferenceObject<number>;
  readonly moveTimerReference: LockedReferenceObject<
    Readonly<ReturnType<typeof setTimeout>> | undefined
  >;
  readonly pendingMoveReference: LockedReferenceObject<PendingMove | undefined>;
  readonly setWalking: (isWalking: boolean) => void;
  readonly settleMs: number;
  readonly settleTimerReference: LockedReferenceObject<
    Readonly<ReturnType<typeof setTimeout>> | undefined
  >;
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
    timerReference.current = undefined;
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
    context.settleTimerReference.current = setTimeout(() => {
      context.settleTimerReference.current = undefined;
      context.setWalking(false);
    }, value);
  },
  runPacedMove = function runPacedMove(
    context: PacedMoveContext,
    move: () => void,
    isContinuous: boolean,
  ): void {
    context.lastMoveAtReference.current = Date.now();
    // Mark walking first so a flush inside move renders the new note with the
    // Full image already held back.
    context.setWalking(true);
    move();
    scheduleSettleTimeout(context, isContinuous);
  },
  flushPendingPacedMove = function flushPendingPacedMove(
    context: PacedMoveContext,
  ): void {
    context.moveTimerReference.current = undefined;
    const pending = context.pendingMoveReference.current;
    context.pendingMoveReference.current = undefined;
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
    context.moveTimerReference.current = setTimeout(() => {
      flushPendingPacedMove(context);
    }, remaining);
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
    context.pendingMoveReference.current = undefined;
    clearMoveTimer(context.moveTimerReference);
    runPacedMove(context, move, isContinuous);
  },
  requestPacedMove = function requestPacedMove(
    context: PacedMoveContext,
    move: () => void,
  ): void {
    const now = Date.now(),
      isContinuous = isWithinContinuousWindow(context, now),
      remaining = remainingPacedInterval(context, now);
    context.lastRequestAtReference.current = now;
    if (remaining <= 0) {
      runImmediatePacedMove(context, move, isContinuous);
      return;
    }
    context.pendingMoveReference.current = {
      continuous: isContinuous,
      move,
    };
    schedulePendingMove(context, remaining);
  },
  cancelPacedMove = function cancelPacedMove(context: PacedMoveContext): void {
    context.pendingMoveReference.current = undefined;
    if (!context.moveTimerReference.current) {
      return;
    }
    clearMoveTimer(context.moveTimerReference);
  },
  resolvePacedMoveOptions = function resolvePacedMoveOptions(
    options: UsePacedMoveOptions = {},
  ): Pick<
    PacedMoveContext,
    "continuousWindowMs" | "discreteSettleMs" | "intervalMs" | "settleMs"
  > {
    return {
      continuousWindowMs:
        options.continuousWindowMs ?? DEFAULT_CONTINUOUS_WINDOW_MS,
      discreteSettleMs: options.discreteSettleMs ?? DEFAULT_DISCRETE_SETTLE_MS,
      intervalMs: options.intervalMs ?? DEFAULT_INTERVAL_MS,
      settleMs: options.settleMs ?? DEFAULT_SETTLE_MS,
    };
  },
  usePacedMove = function usePacedMove(
    options: UsePacedMoveOptions = {},
  ): UsePacedMoveResult {
    const [walking, setWalking] = createSignal(false),
      lastMoveAtReference: LockedReferenceObject<number> = {
        current: Number.NEGATIVE_INFINITY,
      },
      lastRequestAtReference: LockedReferenceObject<number> = {
        current: Number.NEGATIVE_INFINITY,
      },
      pendingMoveReference: LockedReferenceObject<PendingMove | undefined> = {
        current: undefined,
      },
      moveTimerReference: MoveTimerReference = { current: undefined },
      settleTimerReference: MoveTimerReference = { current: undefined },
      context: PacedMoveContext = {
        ...resolvePacedMoveOptions(options),
        lastMoveAtReference,
        lastRequestAtReference,
        moveTimerReference,
        pendingMoveReference,
        setWalking,
        settleTimerReference,
      },
      cancelPendingMove = function cancelPendingMove(): void {
        cancelPacedMove(context);
      },
      requestMove = function requestMove(move: () => void): void {
        requestPacedMove(context, move);
      };

    onCleanup((): void => {
      clearMoveTimer(moveTimerReference);
      clearMoveTimer(settleTimerReference);
    });

    return {
      cancelPendingMove,
      requestMove,
      get walking(): boolean {
        return walking();
      },
    };
  };

export default usePacedMove;
