import type { ComponentProps } from "react";
import type ShowcaseNotePickerBodyTypes from "./showcase-note-picker-body-types";
import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import type ShowcasePickerFrame from "./showcase-note-picker-frame";
import showcaseNotePickerAddModule from "./showcase-note-picker-add";
import showcaseNotePickerHelpers from "./showcase-note-picker-helpers";

type ShowcaseNotePickerProperties =
  ShowcaseNotePickerTypes["ShowcaseNotePickerProperties"];
type PickerModel = ShowcaseNotePickerTypes["PickerModel"];
type ShowcaseNotePickerBodyProperties =
  ShowcaseNotePickerBodyTypes["ShowcaseNotePickerBodyProperties"];
type FrameProperties = Omit<
  ComponentProps<typeof ShowcasePickerFrame>,
  "children"
>;
type BodyDataKeys =
  | "addedIds"
  | "availableNotes"
  | "catalogFinder"
  | "conditions"
  | "list"
  | "loadError"
  | "loading"
  | "notes"
  | "selection"
  | "tagNames"
  | "visible";
type BodyUiKeys =
  | "addError"
  | "busy"
  | "embedded"
  | "filterBarRef"
  | "listRef"
  | "mode"
  | "notice"
  | "selectAllRef"
  | "singleSelect"
  | "sortDirection"
  | "sortKey";
type BodyHandlerKeys =
  | "add"
  | "catalogRule"
  | "onClose"
  | "onConditionsChange"
  | "onModeChange"
  | "onToggleSort";

const { createPickerAddHandler, pickerAddOptions } =
    showcaseNotePickerAddModule,
  { pickerAriaLabel, pickerCatalogRule, pickerSubtitleText, pickerTitleText } =
    showcaseNotePickerHelpers,
  pickerFrameProperties = function pickerFrameProperties(
    properties: ShowcaseNotePickerProperties,
    model: PickerModel,
  ): FrameProperties {
    const isSingleSelect = properties.singleSelect ?? false,
      nodeLabel = properties.node?.name ?? "this node";
    return {
      ariaLabel: pickerAriaLabel(isSingleSelect),
      embedded: properties.embedded ?? false,
      onClose: properties.onClose,
      panelRef: model.state.references.panelReference,
      subtitle: pickerSubtitleText(isSingleSelect),
      title: pickerTitleText(isSingleSelect, nodeLabel),
    };
  },
  pickerBodyDataProperties = function pickerBodyDataProperties(
    model: PickerModel,
  ): Pick<ShowcaseNotePickerBodyProperties, BodyDataKeys> {
    return {
      addedIds: model.sources.addedIds,
      availableNotes: model.view.availableNotes,
      catalogFinder: model.view.catalogFinder,
      conditions: model.state.conditionsState.conditions,
      list: model.list,
      loadError: model.sources.notesState.error,
      loading: model.sources.notesState.loading,
      notes: model.sources.notesState.data,
      selection: model.selection,
      tagNames: model.view.tagNames,
      visible: model.view.visible,
    };
  },
  pickerBodyUiProperties = function pickerBodyUiProperties(
    properties: ShowcaseNotePickerProperties,
    model: PickerModel,
  ): Pick<ShowcaseNotePickerBodyProperties, BodyUiKeys> {
    return {
      addError: model.state.actionsState.addError,
      busy: model.state.actionsState.busy,
      embedded: properties.embedded ?? false,
      filterBarRef: model.state.references.filterBarReference,
      listRef: model.state.references.listReference,
      mode: properties.mode ?? "notes",
      notice: properties.notice ?? "",
      selectAllRef: model.state.references.selectAllReference,
      singleSelect: properties.singleSelect ?? false,
      sortDirection: model.state.sortState.sortDirection,
      sortKey: model.state.sortState.sortKey,
    };
  },
  pickerBodyHandlerProperties = function pickerBodyHandlerProperties(
    properties: ShowcaseNotePickerProperties,
    model: PickerModel,
  ): Pick<ShowcaseNotePickerBodyProperties, BodyHandlerKeys> {
    return {
      add: createPickerAddHandler(pickerAddOptions(properties, model)),
      catalogRule: pickerCatalogRule(
        properties.mode ?? "notes",
        model.state.conditionsState.conditions,
      ),
      onClose: properties.onClose,
      onConditionsChange: model.state.conditionsState.onConditionsChange,
      onModeChange: properties.onModeChange,
      onToggleSort: model.state.sortState.toggleSort,
    };
  },
  showcaseNotePickerPropertiesModule = {
    pickerBodyDataProperties,
    pickerBodyHandlerProperties,
    pickerBodyUiProperties,
    pickerFrameProperties,
  };

export default showcaseNotePickerPropertiesModule;
