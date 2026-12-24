import confirmDialogContentModule from "./confirm-dialog-content";
import confirmDialogHooksModule from "./confirm-dialog-hooks";

const { ConfirmDialog } = confirmDialogContentModule,
  { useConfirmation } = confirmDialogHooksModule,
  confirmDialogModule = {
    ConfirmDialog,
    useConfirmation,
  };

export default confirmDialogModule;
