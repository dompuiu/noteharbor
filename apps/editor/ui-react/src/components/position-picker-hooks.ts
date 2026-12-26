"use no memo";

import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import type DomainTypes from "../types/domain";

interface SelectedPickerState {
  readonly filter: string;
  readonly filteredNotes: readonly DomainTypes.Note[];
  readonly listReference: RefObject<HTMLDivElement | null>;
  readonly selectedButtonReference: ReferenceLike<LockedHTMLButtonElement>;
  readonly setFilter: (value: string) => void;
}

interface ScrollRect {
  readonly bottom: number;
  readonly top: number;
}

interface ReferenceLike<T> {
  readonly current: T | null;
}

interface ListElementLike {
  readonly getBoundingClientRect: () => DOMRect;
  readonly scrollTop: number;
}

interface SelectedElementLike {
  readonly getBoundingClientRect: () => DOMRect;
}

const filterNotesForPicker = function filterNotesForPicker(
    notes: readonly DomainTypes.Note[],
    filter: string,
  ): readonly DomainTypes.Note[] {
    const term = filter.trim().toLowerCase();
    if (!term) {
      return notes;
    }
    return notes.filter((note) => {
      const denomination = (note.denomination ?? "").toLowerCase(),
        catalog = (note.catalog_number ?? "").toLowerCase();
      return denomination.includes(term) || catalog.includes(term);
    });
  },
  resolveSelectedScrollTop = function resolveSelectedScrollTop(
    listRect: Readonly<ScrollRect>,
    selectedRect: Readonly<ScrollRect>,
    scrollTop: number,
  ): number {
    if (selectedRect.top < listRect.top) {
      return scrollTop - (listRect.top - selectedRect.top);
    }
    if (selectedRect.bottom > listRect.bottom) {
      return scrollTop + (selectedRect.bottom - listRect.bottom);
    }
    return scrollTop;
  },
  scrollSelectedIntoList = function scrollSelectedIntoList(
    listElement: ListElementLike,
    selectedElement: SelectedElementLike,
  ): void {
    const scrollTop = resolveSelectedScrollTop(
      listElement.getBoundingClientRect(),
      selectedElement.getBoundingClientRect(),
      listElement.scrollTop,
    );
    Reflect.set(listElement, "scrollTop", scrollTop);
  },
  shouldAutoScroll = function shouldAutoScroll(
    hasScrolled: boolean,
    selectedId: number | undefined,
  ): boolean {
    return !hasScrolled && selectedId !== undefined && selectedId !== 0;
  },
  useAutoScrollSelected = function useAutoScrollSelected(
    listReference: ReferenceLike<LockedHTMLDivElement>,
    selectedButtonReference: ReferenceLike<LockedHTMLButtonElement>,
    selectedId: number | undefined,
  ): void {
    const hasAutoScrolledReference = useRef(false);
    useEffect(() => {
      const listElement = listReference.current,
        selectedElement = selectedButtonReference.current;
      if (
        !shouldAutoScroll(hasAutoScrolledReference.current, selectedId) ||
        !listElement ||
        !selectedElement
      ) {
        return;
      }
      scrollSelectedIntoList(listElement, selectedElement);
      hasAutoScrolledReference.current = true;
    }, [listReference, selectedButtonReference, selectedId]);
  },
  usePositionPickerState = function usePositionPickerState(
    notes: readonly DomainTypes.Note[],
    selectedId: number | undefined,
  ): SelectedPickerState {
    const [filter, setFilter] = useState(""),
      listReference = useRef<HTMLDivElement | null>(null),
      selectedButtonReference = useRef<HTMLButtonElement | null>(null),
      filteredNotes = useMemo(
        () => filterNotesForPicker(notes, filter),
        [notes, filter],
      );
    useAutoScrollSelected(listReference, selectedButtonReference, selectedId);
    return {
      filter,
      filteredNotes,
      listReference,
      selectedButtonReference,
      setFilter,
    };
  },
  positionPickerHooksModule = {
    usePositionPickerState,
  };

export default positionPickerHooksModule;
