import { useEffect, useEffectEvent, useState } from "react";
import type DomainTypes from "../types/domain";

interface UseFindResetOptions {
  readonly resetKey: unknown;
  readonly setCurrentId: (id: number | undefined) => void;
  readonly setIsOpen: (isOpen: boolean) => void;
  readonly setQuery: (query: string) => void;
}

interface UseFindRevealOptions {
  readonly currentIndex: number;
  readonly currentMatchId: number | undefined;
  readonly isOpen: boolean;
  readonly onRevealMatch?: (noteId: number) => void;
}

interface UseReconcileFindOptions {
  readonly currentId: number | undefined;
  readonly isOpen: boolean;
  readonly matches: readonly DomainTypes.Note[];
  readonly setCurrentId: (id: number | undefined) => void;
}

const useFindRevealMatch = function useFindRevealMatch({
    currentIndex,
    currentMatchId,
    isOpen,
    onRevealMatch,
  }: UseFindRevealOptions): void {
    const revealMatch = useEffectEvent((noteId: number) => {
      onRevealMatch?.(noteId);
    });

    useEffect(() => {
      // Reveal the current match after it lands. Focus stays in the input, so no
      // Row cursor is painted and typing is never interrupted.
      if (!isOpen || currentMatchId === undefined) {
        return;
      }

      revealMatch(currentMatchId);
      // The index is a dependency because a filter or sort change can re-order
      // The matches while the current note stays the same.
    }, [currentIndex, currentMatchId, isOpen]);
  },
  useFindInputFocus = function useFindInputFocus(
    isOpen: boolean,
    inputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): void {
    useEffect((): undefined | (() => void) => {
      if (!isOpen) {
        return undefined;
      }

      const frameId = requestAnimationFrame(() => {
        inputReference.current?.focus();
        inputReference.current?.select();
      });

      return (): void => {
        cancelAnimationFrame(frameId);
      };
    }, [inputReference, isOpen]);
  },
  useFindResetOnKeyChange = function useFindResetOnKeyChange({
    resetKey,
    setCurrentId,
    setIsOpen,
    setQuery,
  }: UseFindResetOptions): void {
    const [previousResetKey, setPreviousResetKey] = useState(resetKey);
    if (previousResetKey === resetKey) {
      return;
    }

    setPreviousResetKey(resetKey);
    if (resetKey === undefined) {
      return;
    }

    setIsOpen(false);
    setQuery("");
    setCurrentId(undefined);
  },
  useReconcileFindCurrentId = function useReconcileFindCurrentId({
    currentId,
    isOpen,
    matches,
    setCurrentId,
  }: UseReconcileFindOptions): void {
    // Keep the stored current match honest: a filter, sort or column change
    // Can remove it, in which case find falls back to the first match.
    if (isOpen && matches.length === 0 && currentId !== undefined) {
      setCurrentId(undefined);
    } else if (
      isOpen &&
      matches.length > 0 &&
      matches.every((note) => note.id !== currentId)
    ) {
      setCurrentId(matches[0].id);
    }
  },
  tableFindEffectsModule = {
    useFindInputFocus,
    useFindResetOnKeyChange,
    useFindRevealMatch,
    useReconcileFindCurrentId,
  };

export default tableFindEffectsModule;
