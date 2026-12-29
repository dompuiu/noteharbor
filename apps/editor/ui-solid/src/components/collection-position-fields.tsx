/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/no-duplicate-imports, eslint/no-ternary, eslint/no-unused-vars, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-boolean-name -- Collection target, position, picker, and checkbox stay in one field group. */
import { Show } from "solid-js";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import type { PositionMode } from "../lib/note-form";
import PositionPicker from "./position-picker";
import SelectField from "./select-field";
import noteFormModule from "../lib/note-form";
import reactiveModule from "../lib/reactive";

interface CollectionPositionFieldsProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly currentCollectionId: number | undefined;
  readonly emptyPositionMessage?: string;
  readonly onCollectionChange: (collectionId: number) => void;
  readonly onPositionModeChange: (mode: PositionMode) => void;
  readonly onPositionReferenceChange: (id: number | undefined) => void;
  readonly onShowCollectionAfterChange: (isChecked: boolean) => void;
  readonly positionError?: string;
  readonly positionLoading?: boolean;
  readonly positionMode: PositionMode;
  readonly positionNotes: readonly DomainTypes.Note[];
  readonly positionReferenceId: number | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly showAfterAction: string;
  readonly showCollectionAfter: boolean;
  readonly showKeepPosition?: boolean;
}

const { needsPositionReference } = noteFormModule,
  { createDomId } = reactiveModule,
  isPositionMode = function isPositionMode(
    value: string,
  ): value is PositionMode {
    return ["keep", "start", "end", "before", "after"].includes(value);
  },
  CollectionPositionFields = function CollectionPositionFields(
    properties: CollectionPositionFieldsProperties,
  ): JSX.Element {
    const checkboxId = createDomId("position-show-after"),
      hasCollection = (): boolean =>
        properties.selectedCollectionId !== undefined,
      targetCollection = (): DomainTypes.Collection | undefined => {
        return properties.collections.find(
          (collection) => collection.id === properties.selectedCollectionId,
        );
      },
      collectionOptions = (): readonly {
        readonly label: string;
        readonly value: number;
      }[] => {
        return properties.collections.map((collection) => {
          return {
            label: collection.name,
            value: collection.id,
          };
        });
      },
      positionOptions = (): readonly {
        readonly label: string;
        readonly value: string;
      }[] => {
        const keepOptions: {
          readonly label: string;
          readonly value: string;
        }[] = [];
        if (properties.showKeepPosition ?? false) {
          keepOptions.push({
            label: "Keep current position",
            value: "keep",
          });
        }
        return [
          ...keepOptions,
          { label: "Start of collection", value: "start" },
          { label: "End of collection", value: "end" },
          { label: "Before a note...", value: "before" },
          { label: "After a note...", value: "after" },
        ];
      },
      isPositionNeedsReference = (): boolean =>
        needsPositionReference(properties.positionMode),
      pickerKey = (): string | undefined =>
        isPositionNeedsReference() ? properties.positionMode : undefined,
      isChoosingDifferentCollection = (): boolean => {
        return (
          hasCollection() &&
          properties.selectedCollectionId !== properties.currentCollectionId
        );
      },
      selectedCollectionName = (): string =>
        targetCollection()?.name ?? "the collection",
      emptyPositionMessage = (): string | undefined => {
        return properties.emptyPositionMessage !== undefined &&
          properties.emptyPositionMessage.length > 0
          ? properties.emptyPositionMessage
          : undefined;
      },
      positionErrorText = (): string => properties.positionError ?? "",
      positionLoadingValue = (): boolean => properties.positionLoading ?? false,
      showPositionContent = (): string => {
        if (!hasCollection()) {
          return "no-collection";
        }
        if (positionLoadingValue()) {
          return "loading";
        }
        if (positionErrorText()) {
          return "error";
        }
        if (properties.positionNotes.length === 0) {
          return "empty";
        }
        return "ready";
      };

    return (
      <>
        <div class="field-block full-span">
          <span>Collection</span>
          <SelectField
            ariaLabel="Collection"
            onChange={(value: string | number): void => {
              if (typeof value === "number") {
                properties.onCollectionChange(value);
              }
            }}
            options={collectionOptions()}
            placeholder="Select a collection"
            value={properties.selectedCollectionId ?? ""}
          />
        </div>
        <Show when={showPositionContent() === "no-collection"}>
          <p class="muted field-block full-span">
            Select a collection to set the note’s position and save.
          </p>
        </Show>
        <Show when={showPositionContent() === "loading"}>
          <p class="muted field-block full-span">Loading notes…</p>
        </Show>
        <Show when={showPositionContent() === "error"}>
          <p class="error-text field-block full-span">{positionErrorText()}</p>
        </Show>
        <Show when={showPositionContent() === "empty"}>
          <Show when={emptyPositionMessage() !== undefined}>
            <p class="muted field-block full-span">{emptyPositionMessage()}</p>
          </Show>
        </Show>
        <Show when={showPositionContent() === "ready"}>
          <div class="field-block full-span">
            <span>Position in collection</span>
            <SelectField
              ariaLabel="Position in collection"
              onChange={(value: string | number): void => {
                if (typeof value === "string" && isPositionMode(value)) {
                  properties.onPositionModeChange(value);
                }
              }}
              options={positionOptions()}
              value={properties.positionMode}
            />
            <Show
              when={
                isPositionNeedsReference() &&
                properties.positionReferenceId === undefined
              }
            >
              <p class="error-text">
                Select a reference note from the list below.
              </p>
            </Show>
            <Show keyed when={pickerKey()}>
              {(mode) => {
                return (
                  <PositionPicker
                    notes={properties.positionNotes}
                    onSelect={(id): void => {
                      properties.onPositionReferenceChange(id);
                    }}
                    selectedId={properties.positionReferenceId}
                  />
                );
              }}
            </Show>
          </div>
        </Show>
        <label class="field-checkbox full-span" for={checkboxId}>
          <input
            checked={properties.showCollectionAfter}
            disabled={!isChoosingDifferentCollection()}
            id={checkboxId}
            onChange={(event): void => {
              properties.onShowCollectionAfterChange(
                event.currentTarget.checked,
              );
            }}
            type="checkbox"
          />
          <span>
            Show {selectedCollectionName()} after {properties.showAfterAction}
          </span>
        </label>
      </>
    );
  };

export default CollectionPositionFields;
