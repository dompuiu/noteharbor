import type { TableFilterBarHandle } from "./table-filter-bar";
import { useEffect } from "react";
import useShowcasePickerModal from "../lib/use-showcase-picker-modal";

const useShowcasePickerMount = function useShowcasePickerMount({
  embedded,
  filterBarRef,
  onClose,
  panelRef,
}: {
  readonly embedded: boolean;
  readonly filterBarRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly onClose: () => void;
  readonly panelRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}): void {
  useShowcasePickerModal({
    embedded,
    filterBarRef,
    onClose,
    panelRef,
  });

  // The picker opens with its one filter input focused, whether it owns the
  // Modal (Replace) or sits inside the Add dialog's Notes tab. The Add dialog
  // Has no focus of its own, so this is also what moves focus into the modal.
  useEffect(() => {
    filterBarRef.current?.focus();
  }, [filterBarRef]);
};

export default useShowcasePickerMount;
