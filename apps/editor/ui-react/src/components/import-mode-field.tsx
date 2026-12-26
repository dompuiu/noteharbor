"use no memo";

import type ImportArchivePanelTypes from "./import-archive-panel-types";
import type { JSX } from "react";

type ImportPanelTransfer = ImportArchivePanelTypes["importPanelTransfer"];

interface ImportModeOptionProperties {
  readonly checked: boolean;
  readonly description: string;
  readonly disabled: boolean;
  readonly label: string;
  readonly onChange: () => void;
  readonly value: string;
}

interface ImportModeFieldProperties {
  readonly frozen: boolean;
  readonly importMode: string;
  readonly setImportMode: ImportPanelTransfer["setImportMode"];
}

interface ImportModeChoiceProperties extends ImportModeFieldProperties {
  readonly description: string;
  readonly label: string;
  readonly mode: "merge" | "replace";
}

const ImportModeOptionInput = function ImportModeOptionInput(
    properties: ImportModeOptionProperties,
  ): JSX.Element {
    return (
      <input
        aria-label={properties.label}
        checked={properties.checked}
        disabled={properties.disabled}
        id={`import-mode-${properties.value}`}
        name="import-mode"
        onChange={properties.onChange}
        type="radio"
        value={properties.value}
      />
    );
  },
  ImportModeOption = function ImportModeOption(
    properties: ImportModeOptionProperties,
  ): JSX.Element {
    return (
      <label
        className="import-mode-option"
        htmlFor={`import-mode-${properties.value}`}
      >
        <ImportModeOptionInput {...properties} />
        <span className="import-mode-copy">
          <strong>{properties.label}</strong>
          <span>{properties.description}</span>
        </span>
      </label>
    );
  },
  ImportModeChoice = function ImportModeChoice(
    properties: ImportModeChoiceProperties,
  ): JSX.Element {
    const handleModeChange = function handleModeChange(): void {
      properties.setImportMode(properties.mode);
    };
    return (
      <ImportModeOption
        checked={properties.importMode === properties.mode}
        description={properties.description}
        disabled={properties.frozen}
        label={properties.label}
        onChange={handleModeChange}
        value={properties.mode}
      />
    );
  },
  ImportModeReplaceChoice = function ImportModeReplaceChoice(
    properties: ImportModeFieldProperties,
  ): JSX.Element {
    return (
      <ImportModeChoice
        {...properties}
        description="The archive becomes the catalog. Whatever it does not contain is deleted."
        label="Replace everything"
        mode="replace"
      />
    );
  },
  ImportModeMergeChoice = function ImportModeMergeChoice(
    properties: ImportModeFieldProperties,
  ): JSX.Element {
    return (
      <ImportModeChoice
        {...properties}
        description="Collections named in the archive are rebuilt; everything else stays as it is."
        label="Merge by name"
        mode="merge"
      />
    );
  },
  ImportModeField = function ImportModeField(
    properties: ImportModeFieldProperties,
  ): JSX.Element {
    return (
      <div className="field-block">
        <span>How to apply it</span>
        <div
          aria-label="Import mode"
          className="import-mode-grid"
          role="radiogroup"
        >
          <ImportModeReplaceChoice {...properties} />
          <ImportModeMergeChoice {...properties} />
        </div>
      </div>
    );
  },
  importModeFieldModule = {
    ImportModeField,
  };

export default importModeFieldModule;
