import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import showcaseNotePickerHelpers from "./showcase-note-picker-helpers";

type ShowcaseNotePickerProperties =
  ShowcaseNotePickerTypes["ShowcaseNotePickerProperties"];
type PickerAddOptions = ShowcaseNotePickerTypes["PickerAddOptions"];
type PickerModel = ShowcaseNotePickerTypes["PickerModel"];

const { beginPickerAdd, failPickerAdd, finishPickerAdd } =
    showcaseNotePickerHelpers,
  submitPickerAdd = async function submitPickerAdd(
    options: PickerAddOptions,
    ids: readonly number[],
    isCloseAfter: boolean,
  ): Promise<void> {
    await options.onAdd(ids, options.notes, options.mode);
    finishPickerAdd({
      closeAfter: isCloseAfter,
      onClose: options.onClose,
      selection: options.selection,
      setBusy: options.setBusy,
    });
  },
  addSelectedNotes = async function addSelectedNotes(
    options: PickerAddOptions,
    ids: readonly number[],
    isCloseAfter: boolean,
  ): Promise<void> {
    beginPickerAdd(options.setBusy, options.setAddError);
    try {
      await submitPickerAdd(options, ids, isCloseAfter);
    } catch (error) {
      failPickerAdd(error, options.setBusy, options.setAddError);
    }
  },
  createPickerAddHandler = function createPickerAddHandler(
    options: PickerAddOptions,
  ): (isCloseAfter: boolean) => Promise<void> {
    return async function add(isCloseAfter: boolean): Promise<void> {
      const ids = [...options.selection.selectedIds];
      if (ids.length === 0 || options.busy) {
        return;
      }
      await addSelectedNotes(options, ids, isCloseAfter);
    };
  },
  pickerAddOptions = function pickerAddOptions(
    properties: ShowcaseNotePickerProperties,
    model: PickerModel,
  ): PickerAddOptions {
    return {
      busy: model.state.actionsState.busy,
      mode: properties.mode ?? "notes",
      notes: model.sources.notesState.data,
      onAdd: properties.onAdd,
      onClose: properties.onClose,
      selection: model.selection,
      setAddError: model.state.actionsState.setAddError,
      setBusy: model.state.actionsState.setBusy,
    };
  },
  showcaseNotePickerAddModule = {
    createPickerAddHandler,
    pickerAddOptions,
  };

export default showcaseNotePickerAddModule;
