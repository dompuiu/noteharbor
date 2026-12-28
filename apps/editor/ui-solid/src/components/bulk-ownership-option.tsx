/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import type { JSX } from "@solidjs/web";

interface BulkOwnershipOptionProperties {
  readonly count: number;
  readonly groupId: string;
  readonly index: number;
  readonly inputReference?: (element: LockedHTMLInputElement | null) => void;
  readonly label: string;
  readonly onChange: (isValue: boolean) => void;
  readonly optionKey: string;
  readonly saving: boolean;
  readonly selectedCount: number;
  readonly staged: boolean | undefined;
  readonly value: boolean;
}

const ownershipWord = function ownershipWord(isOwned: boolean): string {
    if (isOwned) {
      return "owned";
    }
    return "unowned";
  },
  BulkOwnershipOption = function BulkOwnershipOption(
    properties: BulkOwnershipOptionProperties,
  ): JSX.Element {
    const hintId = (): string =>
        `${properties.groupId}-${properties.optionKey}-hint`,
      inputId = (): string => `${properties.groupId}-${properties.optionKey}`;
    return (
      <label class="bulk-ownership-option" for={inputId()}>
        <input
          aria-describedby={hintId()}
          aria-label={properties.label}
          checked={properties.staged === properties.value}
          disabled={properties.saving}
          id={inputId()}
          name={properties.groupId}
          onChange={(): void => {
            properties.onChange(properties.value);
          }}
          ref={(element: LockedHTMLInputElement | null): void => {
            if (properties.index === 0) {
              properties.inputReference?.(element);
            }
          }}
          type="radio"
        />
        <span class="bulk-ownership-option-copy">
          <span class="bulk-ownership-option-label">{properties.label}</span>
          <span class="bulk-ownership-option-hint" id={hintId()}>
            {properties.count} of {properties.selectedCount} currently{" "}
            {ownershipWord(properties.value)}
          </span>
        </span>
      </label>
    );
  };

export default BulkOwnershipOption;
