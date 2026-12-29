/* oxlint-disable eslint/max-lines-per-function, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, typescript/strict-void-return -- The showcase-note-picker-properties module keeps the ported React structure and co-located handlers. */
import type { ComponentProps } from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseNotePickerBodyTypes from "./showcase-note-picker-body-types";
import type ShowcaseNotePickerTypes from "./showcase-note-picker-types";
import type ShowcasePickerFrame from "./showcase-note-picker-frame";
import showcaseNotePickerAddModule from "./showcase-note-picker-add";
import showcaseNotePickerHelpers from "./showcase-note-picker-helpers";

type ShowcaseNotePickerProperties =
  ShowcaseNotePickerTypes["ShowcaseNotePickerProperties"];
type PickerModel = ShowcaseNotePickerTypes["PickerModel"];
type PickerAddOptions = ShowcaseNotePickerTypes["PickerAddOptions"];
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

const { createPickerAddHandler: createPickerAddHandlerSolid } =
    showcaseNotePickerAddModule,
  {
    pickerAriaLabel: pickerAriaLabelSolid,
    pickerCatalogRule: pickerCatalogRuleSolid,
    pickerSubtitleText: pickerSubtitleTextSolid,
    pickerTitleText: pickerTitleTextSolid,
  } = showcaseNotePickerHelpers,
  pickerFramePropertiesSolid = function pickerFramePropertiesSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    modelSolid: PickerModel,
  ): FrameProperties {
    return {
      get ariaLabel(): string {
        return pickerAriaLabelSolid(propertiesSolid.singleSelect ?? false);
      },
      get embedded(): boolean {
        return propertiesSolid.embedded ?? false;
      },
      get onClose(): () => void {
        return propertiesSolid.onClose;
      },
      panelRef: modelSolid.state.references.panelReference,
      get subtitle(): string {
        return pickerSubtitleTextSolid(propertiesSolid.singleSelect ?? false);
      },
      get title(): string {
        const isSingleSelectSolid = propertiesSolid.singleSelect ?? false,
          nodeLabelSolid = propertiesSolid.node?.name ?? "this node";
        return pickerTitleTextSolid(isSingleSelectSolid, nodeLabelSolid);
      },
    };
  },
  pickerBodyDataPropertiesSolid = function pickerBodyDataPropertiesSolid(
    modelSolid: PickerModel,
  ): Pick<ShowcaseNotePickerBodyProperties, BodyDataKeys> {
    return {
      get addedIds(): Readonly<Set<number>> {
        return modelSolid.sources.addedIds;
      },
      get availableNotes() {
        return modelSolid.view.availableNotes;
      },
      get catalogFinder(): boolean {
        return modelSolid.view.catalogFinder;
      },
      get conditions() {
        return modelSolid.state.conditionsState.conditions;
      },
      get list() {
        return modelSolid.list;
      },
      get loadError(): string {
        return modelSolid.sources.notesState.error;
      },
      get loading(): boolean {
        return modelSolid.sources.notesState.loading;
      },
      get notes() {
        return modelSolid.sources.notesState.data;
      },
      get selection() {
        return modelSolid.selection;
      },
      get tagNames(): readonly string[] {
        return modelSolid.view.tagNames;
      },
      get visible() {
        return modelSolid.view.visible;
      },
    };
  },
  pickerBodyUiPropertiesSolid = function pickerBodyUiPropertiesSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    modelSolid: PickerModel,
  ): Pick<ShowcaseNotePickerBodyProperties, BodyUiKeys> {
    return {
      get addError(): string {
        return modelSolid.state.actionsState.addError;
      },
      get busy(): boolean {
        return modelSolid.state.actionsState.busy;
      },
      get embedded(): boolean {
        return propertiesSolid.embedded ?? false;
      },
      filterBarRef: modelSolid.state.references.filterBarReference,
      listRef: modelSolid.state.references.listReference,
      get mode(): string {
        return propertiesSolid.mode ?? "notes";
      },
      get notice(): string {
        return propertiesSolid.notice ?? "";
      },
      selectAllRef: modelSolid.state.references.selectAllReference,
      get singleSelect(): boolean {
        return propertiesSolid.singleSelect ?? false;
      },
      get sortDirection(): "asc" | "desc" {
        return modelSolid.state.sortState.sortDirection;
      },
      get sortKey(): string {
        return modelSolid.state.sortState.sortKey;
      },
    };
  },
  buildDynamicPickerAddOptionsSolid =
    function buildDynamicPickerAddOptionsSolid(
      propertiesSolid: ShowcaseNotePickerProperties,
      modelSolid: PickerModel,
    ): PickerAddOptions {
      return {
        get busy(): boolean {
          return modelSolid.state.actionsState.busy;
        },
        get mode(): string {
          return propertiesSolid.mode ?? "notes";
        },
        get notes(): readonly DomainTypes.Note[] {
          return modelSolid.sources.notesState.data;
        },
        get onAdd(): ShowcaseNotePickerProperties["onAdd"] {
          return propertiesSolid.onAdd;
        },
        get onClose(): () => void {
          return propertiesSolid.onClose;
        },
        get selection() {
          return modelSolid.selection;
        },
        get setAddError(): (messageSolid: string) => void {
          return modelSolid.state.actionsState.setAddError;
        },
        get setBusy(): (isBusySolid: boolean) => void {
          return modelSolid.state.actionsState.setBusy;
        },
      };
    },
  pickerBodyHandlerPropertiesSolid = function pickerBodyHandlerPropertiesSolid(
    propertiesSolid: ShowcaseNotePickerProperties,
    modelSolid: PickerModel,
  ): Pick<ShowcaseNotePickerBodyProperties, BodyHandlerKeys> {
    return {
      add: createPickerAddHandlerSolid(
        buildDynamicPickerAddOptionsSolid(propertiesSolid, modelSolid),
      ),
      get catalogRule(): string {
        return pickerCatalogRuleSolid(
          propertiesSolid.mode ?? "notes",
          modelSolid.state.conditionsState.conditions,
        );
      },
      get onClose(): () => void {
        return propertiesSolid.onClose;
      },
      onConditionsChange: modelSolid.state.conditionsState.onConditionsChange,
      get onModeChange(): ((modeSolid: string) => void) | undefined {
        return propertiesSolid.onModeChange;
      },
      onToggleSort: modelSolid.state.sortState.toggleSort,
    };
  },
  showcaseNotePickerPropertiesModuleSolid = {
    pickerBodyDataProperties: pickerBodyDataPropertiesSolid,
    pickerBodyHandlerProperties: pickerBodyHandlerPropertiesSolid,
    pickerBodyUiProperties: pickerBodyUiPropertiesSolid,
    pickerFrameProperties: pickerFramePropertiesSolid,
  };

export default showcaseNotePickerPropertiesModuleSolid;
