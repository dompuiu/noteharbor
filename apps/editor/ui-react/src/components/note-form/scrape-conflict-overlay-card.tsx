"use no memo";

import type { ConflictDecision, ScrapeConflict } from "../../lib/note-scrape";
import type { JSX } from "react";
import type { NoteScrapeController } from "../../lib/use-note-scrape";

interface ScrapeControllerProperties {
  readonly scrape: NoteScrapeController;
}

interface ScrapeConflictCardProperties {
  readonly conflict: ScrapeConflict;
  readonly scrape: NoteScrapeController;
}

interface ConflictProperties {
  readonly conflict: ScrapeConflict;
}

interface ConflictChoice {
  readonly label: string;
  readonly value: ConflictDecision;
}

interface ScrapeConflictChoiceProperties {
  readonly checked: boolean;
  readonly inputName: string;
  readonly label: string;
  readonly onSelect: () => void;
}

interface ScrapeConflictValueProperties {
  readonly label: string;
  readonly value: string;
}

interface ChoiceBuildProperties {
  readonly inputName: string;
  readonly properties: ScrapeConflictCardProperties;
  readonly selection: ConflictDecision;
}

const conflictChoices: ConflictChoice[] = [
    { label: "Keep current", value: "keep" },
    { label: "Use scraped", value: "replace" },
  ],
  ScrapeConflictValue = function ScrapeConflictValue({
    label,
    value,
  }: ScrapeConflictValueProperties): JSX.Element {
    return (
      <div className="scrape-conflict-value-block">
        <span className="eyebrow">{label}</span>
        <p>{value}</p>
      </div>
    );
  },
  ScrapeConflictChoice = function ScrapeConflictChoice({
    checked,
    inputName,
    label,
    onSelect,
  }: ScrapeConflictChoiceProperties): JSX.Element {
    return (
      <label className="scrape-conflict-choice">
        <input
          checked={checked}
          name={inputName}
          onChange={onSelect}
          type="radio"
        />
        <span>{label}</span>
      </label>
    );
  },
  createConflictSelectHandler = function createConflictSelectHandler(
    scrape: NoteScrapeController,
    fieldName: string,
    value: ConflictDecision,
  ): () => void {
    return function handleConflictSelect(): void {
      scrape.handleScrapeConflictSelection(fieldName, value);
    };
  },
  buildConflictChoice = function buildConflictChoice(
    choiceProperties: ChoiceBuildProperties,
    choice: ConflictChoice,
  ): JSX.Element {
    const { inputName, properties, selection } = choiceProperties;
    return (
      <ScrapeConflictChoice
        checked={selection === choice.value}
        inputName={inputName}
        key={choice.value}
        label={choice.label}
        onSelect={createConflictSelectHandler(
          properties.scrape,
          properties.conflict.fieldName,
          choice.value,
        )}
      />
    );
  },
  collectConflictChoices = function collectConflictChoices(
    choiceProperties: ChoiceBuildProperties,
  ): readonly JSX.Element[] {
    return conflictChoices.map((choice) => {
      const returnValue = buildConflictChoice(choiceProperties, choice);
      return returnValue;
    });
  },
  resolveConflictSelection = function resolveConflictSelection(
    properties: ScrapeConflictCardProperties,
  ): ConflictDecision {
    return (
      properties.scrape.scrapeConflictSelections[
        properties.conflict.fieldName
      ] ?? "keep"
    );
  },
  ScrapeConflictChoices = function ScrapeConflictChoices(
    properties: ScrapeConflictCardProperties,
  ): JSX.Element {
    const choiceProperties = {
      inputName: `scrape-conflict-${properties.conflict.fieldName}`,
      properties,
      selection: resolveConflictSelection(properties),
    };
    return (
      <div
        aria-label={`${properties.conflict.label} scrape decision`}
        className="scrape-conflict-choice-row"
        role="radiogroup"
      >
        {collectConflictChoices(choiceProperties)}
      </div>
    );
  },
  ScrapeConflictCardHeader = function ScrapeConflictCardHeader(
    properties: ConflictProperties,
  ): JSX.Element {
    return (
      <div className="scrape-conflict-card-header">
        <h2>{properties.conflict.label}</h2>
      </div>
    );
  },
  ScrapeConflictValues = function ScrapeConflictValues(
    properties: ConflictProperties,
  ): JSX.Element {
    return (
      <div className="scrape-conflict-values">
        <ScrapeConflictValue
          label="Current"
          value={properties.conflict.currentValue}
        />
        <ScrapeConflictValue
          label="Scraped"
          value={properties.conflict.scrapedValue}
        />
      </div>
    );
  },
  ScrapeConflictCard = function ScrapeConflictCard(
    properties: ScrapeConflictCardProperties,
  ): JSX.Element {
    return (
      <div className="scrape-conflict-card">
        <ScrapeConflictCardHeader conflict={properties.conflict} />
        <ScrapeConflictValues conflict={properties.conflict} />
        <ScrapeConflictChoices {...properties} />
      </div>
    );
  },
  ScrapeConflictList = function ScrapeConflictList(
    properties: ScrapeControllerProperties,
  ): JSX.Element {
    return (
      <div className="scrape-conflict-list">
        {properties.scrape.scrapeConflicts.map((conflict) => {
          const returnValue = (
            <ScrapeConflictCard
              conflict={conflict}
              key={conflict.fieldName}
              scrape={properties.scrape}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  scrapeConflictOverlayCardModule = {
    ScrapeConflictList,
  };

export default scrapeConflictOverlayCardModule;
