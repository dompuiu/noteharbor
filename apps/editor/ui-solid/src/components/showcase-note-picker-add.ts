/* oxlint-disable typescript/prefer-readonly-parameter-types, typescript/strict-void-return -- The showcase-note-picker-add module keeps the ported React structure and co-located handlers. */
import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import showcaseNotePickerHelpers from "./showcase-note-picker-helpers";

type ShowcaseNotePickerProperties =
  ShowcaseNotePickerTypes["ShowcaseNotePickerProperties"];
type PickerAddOptions = ShowcaseNotePickerTypes["PickerAddOptions"];
type PickerModel = ShowcaseNotePickerTypes["PickerModel"];

const {
    beginPickerAdd: beginPickerAddSolid,
    failPickerAdd: failPickerAddSolid,
    finishPickerAdd: finishPickerAddSolid,
  } = showcaseNotePickerHelpers,
  submitPickerAddSolid = async function submitPickerAddSolid(
    optionsSolid: PickerAddOptions,
    idsSolid: readonly number[],
    isCloseAfterSolid: boolean,
  ): Promise<void> {
    await optionsSolid.onAdd(idsSolid, optionsSolid.notes, optionsSolid.mode);
    finishPickerAddSolid({
      closeAfter: isCloseAfterSolid,
      onClose: optionsSolid.onClose,
      selection: optionsSolid.selection,
      setBusy: optionsSolid.setBusy,
    });
  },
  addSelectedNotesSolid = async function addSelectedNotesSolid(
    optionsSolid: PickerAddOptions,
    idsSolid: readonly number[],
    isCloseAfterSolid: boolean,
  ): Promise<void> {
    beginPickerAddSolid(optionsSolid.setBusy, optionsSolid.setAddError);
    try {
      await submitPickerAddSolid(optionsSolid, idsSolid, isCloseAfterSolid);
    } catch (error) {
      failPickerAddSolid(error, optionsSolid.setBusy, optionsSolid.setAddError);
    }
  },
  createPickerAddHandlerSolid = function createPickerAddHandlerSolid(
    optionsSolid: PickerAddOptions,
  ): (isCloseAfterSolid: boolean) => Promise<void> {
    return async function addSolid(isCloseAfterSolid: boolean): Promise<void> {
      const idsSolid = [...optionsSolid.selection.selectedIds];
      if (idsSolid.length === 0 || optionsSolid.busy) {
        return;
      }
      await addSelectedNotesSolid(optionsSolid, idsSolid, isCloseAfterSolid);
    };
  },
  pickerAddOptionsSolid = function pickerAddOptionsSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    modelSolid: PickerModel,
  ): PickerAddOptions {
    return {
      busy: modelSolid.state.actionsState.busy,
      mode: propertiesSolid.mode ?? "notes",
      notes: modelSolid.sources.notesState.data,
      onAdd: propertiesSolid.onAdd,
      onClose: propertiesSolid.onClose,
      selection: modelSolid.selection,
      setAddError: modelSolid.state.actionsState.setAddError,
      setBusy: modelSolid.state.actionsState.setBusy,
    };
  },
  showcaseNotePickerAddModuleSolid = {
    createPickerAddHandler: createPickerAddHandlerSolid,
    pickerAddOptions: pickerAddOptionsSolid,
  };

export default showcaseNotePickerAddModuleSolid;
