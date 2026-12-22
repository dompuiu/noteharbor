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
import { useEffect, useRef, useState } from "react";

const clearMoveTimer = function clearMoveTimer(timerReference: {
    current: ReturnType<typeof setTimeout> | undefined;
  }): void {
    if (!timerReference.current) {
      return;
    }

    clearTimeout(timerReference.current);
    timerReference.current = undefined;
  },
  flushPendingMove = function flushPendingMove(
    moveTimerReference: { current: ReturnType<typeof setTimeout> | undefined },
    pendingMoveReference: { current: PendingMove | undefined },
    runMove: (move: () => void, isContinuous: boolean) => void,
  ): void {
    moveTimerReference.current = undefined;
    const pending = pendingMoveReference.current;

    pendingMoveReference.current = undefined;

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
    const lastMoveAtReference = useRef<number>(Number.NEGATIVE_INFINITY),
      lastRequestAtReference = useRef<number>(Number.NEGATIVE_INFINITY),
      pendingMoveReference = useRef<PendingMove | undefined>(undefined),
      moveTimerReference = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      settleTimerReference = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      [walking, setWalking] = useState<boolean>(false);
    {
      const runMove = function runMove(
        move: () => void,
        isContinuous: boolean,
      ): void {
        lastMoveAtReference.current = Date.now();
        move();
        setWalking(true);

        if (settleTimerReference.current) {
          clearTimeout(settleTimerReference.current);
        }

        let value;
        if (isContinuous) {
          value = settleMs;
        } else {
          value = discreteSettleMs;
        }
        settleTimerReference.current = setTimeout(() => {
          settleTimerReference.current = undefined;
          setWalking(false);
        }, value);
      };
      {
        const requestMove = function requestMove(move: () => void): void {
          const now = Date.now(),
            isContinuous =
              now - lastRequestAtReference.current <= continuousWindowMs,
            remaining = intervalMs - (now - lastMoveAtReference.current);

          lastRequestAtReference.current = now;

          if (remaining <= 0) {
            pendingMoveReference.current = undefined;
            clearMoveTimer(moveTimerReference);
            runMove(move, isContinuous);
            return;
          }

          // Only the newest press in this window matters; earlier ones would move
          // Through notes the collector never sees.
          pendingMoveReference.current = { continuous: isContinuous, move };

          if (!moveTimerReference.current) {
            moveTimerReference.current = setTimeout(() => {
              flushPendingMove(
                moveTimerReference,
                pendingMoveReference,
                runMove,
              );
            }, remaining);
          }
        };
        {
          const cancelPendingMove = function cancelPendingMove(): void {
            pendingMoveReference.current = undefined;

            if (!moveTimerReference.current) {
              return;
            }

            clearTimeout(moveTimerReference.current);
            moveTimerReference.current = undefined;
          };

          useEffect(() => {
            const returnValue = () => {
              if (moveTimerReference.current) {
                clearTimeout(moveTimerReference.current);
              }

              if (settleTimerReference.current) {
                clearTimeout(settleTimerReference.current);
              }
            };
            return returnValue;
          }, []);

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
