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
import { useCallback, useEffect, useRef, useState } from "react";

const clearMoveTimer = function clearMoveTimer(timerRef: {
    current: ReturnType<typeof setTimeout> | undefined;
  }): void {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  },
  flushPendingMove = function flushPendingMove(
    moveTimerRef: { current: ReturnType<typeof setTimeout> | undefined },
    pendingMoveRef: { current: PendingMove | undefined },
    runMove: (move: () => void, continuous: boolean) => void,
  ): void {
    moveTimerRef.current = undefined;
    const pending = pendingMoveRef.current;

    pendingMoveRef.current = undefined;

    if (pending) {
      runMove(pending.move, pending.continuous);
    }
  },
  DEFAULT_INTERVAL_MS = 200,
  DEFAULT_SETTLE_MS = 300,
  DEFAULT_DISCRETE_SETTLE_MS = 120,
  DEFAULT_CONTINUOUS_WINDOW_MS = 250,
  usePacedMove = function usePacedMove({
    intervalMs = DEFAULT_INTERVAL_MS,
    settleMs = DEFAULT_SETTLE_MS,
    discreteSettleMs = DEFAULT_DISCRETE_SETTLE_MS,
    continuousWindowMs = DEFAULT_CONTINUOUS_WINDOW_MS,
  }: UsePacedMoveOptions = {}): UsePacedMoveResult {
    const lastMoveAtRef = useRef<number>(Number.NEGATIVE_INFINITY),
      lastRequestAtRef = useRef<number>(Number.NEGATIVE_INFINITY),
      pendingMoveRef = useRef<PendingMove | undefined>(undefined),
      moveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      settleTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      [walking, setWalking] = useState<boolean>(false);
    {
      const runMove = useCallback(
        (move: () => void, continuous: boolean): void => {
          lastMoveAtRef.current = Date.now();
          move();
          setWalking(true);

          if (settleTimerRef.current) {
            clearTimeout(settleTimerRef.current);
          }

          let value;
          if (continuous) {
            value = settleMs;
          } else {
            value = discreteSettleMs;
          }
          settleTimerRef.current = setTimeout(() => {
            settleTimerRef.current = undefined;
            setWalking(false);
          }, value);
        },
        [discreteSettleMs, settleMs],
      );
      {
        const requestMove = useCallback(
          (move: () => void): void => {
            const now = Date.now(),
              continuous = now - lastRequestAtRef.current <= continuousWindowMs,
              remaining = intervalMs - (now - lastMoveAtRef.current);

            lastRequestAtRef.current = now;

            if (remaining <= 0) {
              pendingMoveRef.current = undefined;
              clearMoveTimer(moveTimerRef);
              runMove(move, continuous);
              return;
            }

            // Only the newest press in this window matters; earlier ones would move
            // Through notes the collector never sees.
            pendingMoveRef.current = { continuous, move };

            if (!moveTimerRef.current) {
              moveTimerRef.current = setTimeout(() => {
                flushPendingMove(moveTimerRef, pendingMoveRef, runMove);
              }, remaining);
            }
          },
          [continuousWindowMs, intervalMs, runMove],
        );
        {
          const cancelPendingMove = useCallback((): void => {
            pendingMoveRef.current = undefined;

            if (moveTimerRef.current) {
              clearTimeout(moveTimerRef.current);
              moveTimerRef.current = undefined;
            }
          }, []);

          useEffect(
            () => () => {
              if (moveTimerRef.current) {
                clearTimeout(moveTimerRef.current);
              }

              if (settleTimerRef.current) {
                clearTimeout(settleTimerRef.current);
              }
            },
            [],
          );

          return { cancelPendingMove, requestMove, walking };
        }
      }
    }
  };

interface UsePacedMoveOptions {
  continuousWindowMs?: number;
  discreteSettleMs?: number;
  intervalMs?: number;
  settleMs?: number;
}

interface PendingMove {
  continuous: boolean;
  move: () => void;
}

interface UsePacedMoveResult {
  cancelPendingMove: () => void;
  requestMove: (move: () => void) => void;
  walking: boolean;
}

export default usePacedMove;
