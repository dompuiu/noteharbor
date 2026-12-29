/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/no-ternary, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn/no-null -- Position picker filter, list, and selected auto-scroll stay together. */
import {
  For,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
} from "solid-js";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import tableCellsModule from "../lib/table-cells";

interface PositionPickerProperties {
  readonly notes: readonly DomainTypes.Note[];
  readonly onSelect: (id: number) => void;
  readonly selectedId: number | undefined;
}

const { noteThumbnailPath } = tableCellsModule,
  filterNotesForPicker = function filterNotesForPicker(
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
    listRect: Readonly<{ readonly bottom: number; readonly top: number }>,
    selectedRect: Readonly<{ readonly bottom: number; readonly top: number }>,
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
  PositionThumb = function PositionThumb(properties: {
    readonly thumb: string | undefined;
  }): JSX.Element {
    return (
      <div class="position-picker-thumb">
        {properties.thumb !== undefined && properties.thumb !== "" ? (
          <img alt="" src={properties.thumb} />
        ) : (
          <span aria-hidden="true">—</span>
        )}
      </div>
    );
  },
  PositionTitle = function PositionTitle(properties: {
    readonly denomination: string | undefined;
  }): JSX.Element {
    return (
      <span class="position-picker-title">
        {properties.denomination !== undefined &&
        properties.denomination !== "" ? (
          properties.denomination
        ) : (
          <span class="muted">No denomination</span>
        )}
      </span>
    );
  },
  PositionSubtitle = function PositionSubtitle(properties: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    const subtitle = (): string => {
      return [
        properties.note.catalog_number,
        properties.note.grade,
        properties.note.issue_date,
      ]
        .filter(Boolean)
        .join(" · ");
    };
    return (
      <span class="position-picker-subtitle">
        {subtitle() || <span class="muted">—</span>}
      </span>
    );
  },
  PositionPicker = function PositionPicker(
    properties: PositionPickerProperties,
  ): JSX.Element {
    const [filter, setFilter] = createSignal(""),
      listReference: LockedReferenceObject<LockedHTMLDivElement | null> = {
        current: null,
      },
      selectedButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null> =
        { current: null },
      filteredNotes = createMemo(() =>
        filterNotesForPicker(properties.notes, filter()),
      ),
      filterLabel = "Filter by denomination or catalog number";

    let hasAutoScrolled = false;
    createEffect(
      () => properties.selectedId,
      (selectedId) => {
        const listElement = listReference.current,
          selectedElement = selectedButtonReference.current;
        if (
          hasAutoScrolled ||
          selectedId === undefined ||
          selectedId === 0 ||
          !listElement ||
          !selectedElement
        ) {
          return;
        }
        const scrollTop = resolveSelectedScrollTop(
          listElement.getBoundingClientRect(),
          selectedElement.getBoundingClientRect(),
          listElement.scrollTop,
        );
        Reflect.set(listElement, "scrollTop", scrollTop);
        hasAutoScrolled = true;
      },
    );

    onSettled((): void => {
      hasAutoScrolled = false;
    });

    return (
      <div class="position-picker">
        <input
          aria-label={filterLabel}
          class="filter-input"
          onInput={(event): void => {
            setFilter(event.currentTarget.value);
          }}
          placeholder={filterLabel}
          type="text"
          value={filter()}
        />
        <div
          class="position-picker-list"
          ref={(element: LockedHTMLDivElement | null): void => {
            listReference.current = element;
          }}
        >
          {filteredNotes().length === 0 ? (
            <p class="muted position-picker-empty">No notes match.</p>
          ) : (
            <For each={filteredNotes()}>
              {(note) => {
                const isSelected = (): boolean =>
                  note.id === properties.selectedId;
                return (
                  <button
                    class={[
                      "position-picker-item",
                      { "is-selected": isSelected() },
                    ]}
                    onClick={(): void => {
                      properties.onSelect(note.id);
                    }}
                    ref={(element: LockedHTMLButtonElement | null): void => {
                      if (isSelected()) {
                        selectedButtonReference.current = element;
                      }
                    }}
                    type="button"
                  >
                    <PositionThumb thumb={noteThumbnailPath(note)} />
                    <div class="position-picker-label">
                      <PositionTitle denomination={note.denomination} />
                      <PositionSubtitle note={note} />
                    </div>
                  </button>
                );
              }}
            </For>
          )}
        </div>
      </div>
    );
  };

export default PositionPicker;
