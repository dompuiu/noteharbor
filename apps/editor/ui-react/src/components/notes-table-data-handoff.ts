import { type NavigateFunction, useNavigate } from "react-router-dom";
import { useEffect, useEffectEvent, useRef } from "react";
import notesTableHandoffModule from "./notes-table-handoff";

interface NotesTableLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  readonly state: unknown;
}

interface HandoffConfig {
  readonly location: NotesTableLocation;
  readonly resetSort: () => void;
  readonly showToast: (message: LockedReactNode) => void;
}

interface HandoffEnvironment {
  readonly location: NotesTableLocation;
  readonly navigate: NavigateFunction;
  readonly resetSort: () => void;
  readonly setPendingHighlightIds: (
    noteIds: readonly number[] | undefined,
  ) => void;
  readonly showToast: (message: LockedReactNode) => void;
}

interface PendingHighlightHandle {
  readonly pendingHighlightNoteIdsRef: LockedReferenceObject<
    number[] | undefined
  >;
  readonly setPendingHighlightIds: (
    noteIds: readonly number[] | undefined,
  ) => void;
}

interface HandoffResult {
  readonly navigate: NavigateFunction;
  readonly pendingHighlightNoteIdsRef: LockedReferenceObject<
    number[] | undefined
  >;
}

const { handoffStateFor } = notesTableHandoffModule,
  usePendingHighlightReference =
    function usePendingHighlightReference(): PendingHighlightHandle {
      const reference = useRef<number[] | undefined>(undefined);
      return {
        pendingHighlightNoteIdsRef: reference,
        setPendingHighlightIds: (noteIds): void => {
          const highlightedIds = noteIds ?? [];
          if (highlightedIds.length > 0) {
            reference.current = [...highlightedIds];
          } else {
            reference.current = undefined;
          }
        },
      };
    },
  buildHandoffEnvironment = function buildHandoffEnvironment(
    config: Readonly<HandoffConfig>,
    navigate: NavigateFunction,
    pendingHighlight: LockNode<PendingHighlightHandle>,
  ): HandoffEnvironment {
    return {
      location: config.location,
      navigate,
      resetSort: config.resetSort,
      setPendingHighlightIds: pendingHighlight.setPendingHighlightIds,
      showToast: config.showToast,
    };
  },
  applyHandoff = function applyHandoff(
    handoffState:
      | LockNode<NonNullable<ReturnType<typeof handoffStateFor>>>
      | undefined,
    environment: Readonly<HandoffEnvironment>,
  ): void {
    if (handoffState === undefined) {
      return;
    }
    if (handoffState.toast !== null && handoffState.toast !== undefined) {
      environment.showToast(handoffState.toast);
    }
    environment.setPendingHighlightIds(handoffState.highlightNoteIds);
    environment.resetSort();
    void environment.navigate(
      `${environment.location.pathname}${environment.location.search}${environment.location.hash}`,
      { replace: true, state: undefined },
    );
  },
  useTableHandoff = function useTableHandoff(
    config: HandoffConfig,
  ): HandoffResult {
    const navigate = useNavigate(),
      pending = usePendingHighlightReference(),
      handoffState = handoffStateFor(config.location.state),
      environment = buildHandoffEnvironment(config, navigate, pending),
      consumeHandoff = useEffectEvent(() => {
        applyHandoff(handoffState, environment);
      });
    useEffect(() => {
      if (handoffState !== undefined) {
        consumeHandoff();
      }
    }, [handoffState]);
    return {
      navigate,
      pendingHighlightNoteIdsRef: pending.pendingHighlightNoteIdsRef,
    };
  },
  notesTableDataHandoffModule = {
    useTableHandoff,
  };

export default notesTableDataHandoffModule;
