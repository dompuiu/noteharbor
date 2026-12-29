/* oxlint-disable typescript/prefer-readonly-parameter-types -- The showcase-note-picker-mount module keeps the ported React structure and co-located handlers. */
import type { TableFilterBarHandle } from "./table-filter-bar";
import { onSettled } from "solid-js";
import useShowcasePickerModal from "../lib/use-showcase-picker-modal";

interface ShowcasePickerMountOptions {
  readonly embedded: boolean;
  readonly filterBarRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly onClose: () => void;
  readonly panelRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const useShowcasePickerMountSolid = function useShowcasePickerMountSolid(
  optionsSolid: ShowcasePickerMountOptions,
): void {
  useShowcasePickerModal(optionsSolid);
  // The picker opens with its one filter input focused, whether it owns the
  // Modal (Replace) or sits inside the Add dialog's Notes tab. The Add dialog
  // Has no focus of its own, so this is also what moves focus into the modal.
  onSettled((): void => {
    optionsSolid.filterBarRef.current?.focus();
  });
};

export default useShowcasePickerMountSolid;
