"use no memo";

import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseCardNotes from "./showcase-card-notes";
import ShowcaseCatalogWell from "./showcase-catalog-well";
import showcaseTreeModule from "../lib/showcase-tree";

interface CatalogPreviewCardProperties {
  readonly caption: string;
  readonly notes: string;
  readonly previewIdentity: string;
}

interface CatalogPreviewColumnProperties {
  readonly editing: boolean;
  readonly entryCount: number;
  readonly parentLabel: string;
  readonly preview: DomainTypes.CatalogEntry;
  readonly previewIdentity: string;
}

const { catalogEntryCaption } = showcaseTreeModule,
  placeholderWord = function placeholderWord(count: number): string {
    if (count === 1) {
      return "placeholder";
    }
    return "placeholders";
  },
  resolveSummaryText = function resolveSummaryText({
    editing,
    entryCount,
    parentLabel,
    previewIdentity,
  }: {
    readonly editing: boolean;
    readonly entryCount: number;
    readonly parentLabel: string;
    readonly previewIdentity: string;
  }): string {
    if (editing) {
      return `Updates ${previewIdentity}.`;
    }
    return `${entryCount} ${placeholderWord(entryCount)} will be added to ${parentLabel}.`;
  },
  resolveSubmitButtonLabel = function resolveSubmitButtonLabel(
    isEditing: boolean,
    entryCount: number,
    submitLabel: string,
  ): string {
    if (isEditing) {
      return "Save details";
    }
    if (entryCount) {
      return `Add ${entryCount} ${placeholderWord(entryCount)}`;
    }
    return submitLabel;
  },
  CatalogPreviewCard = function CatalogPreviewCard(
    properties: CatalogPreviewCardProperties,
  ): JSX.Element {
    return (
      <div className="showcase-entry-preview-card">
        <ShowcaseCatalogWell identity={properties.previewIdentity} />
        <span className="showcase-card-caption-row">
          <span className="showcase-card-caption">{properties.caption}</span>
        </span>
        <ShowcaseCardNotes text={properties.notes} />
        <span className="showcase-catalog-foot">
          <span>Replace with a note</span>
          <span aria-hidden="true" className="showcase-catalog-arrow">
            →
          </span>
        </span>
      </div>
    );
  },
  buildPreviewCardProperties = function buildPreviewCardProperties(
    properties: CatalogPreviewColumnProperties,
  ): CatalogPreviewCardProperties {
    return {
      caption: catalogEntryCaption({ entry: properties.preview }),
      notes: properties.preview.notes,
      previewIdentity: properties.previewIdentity,
    };
  },
  buildSummaryProperties = function buildSummaryProperties(
    properties: CatalogPreviewColumnProperties,
  ): Parameters<typeof resolveSummaryText>[0] {
    return {
      editing: properties.editing,
      entryCount: properties.entryCount,
      parentLabel: properties.parentLabel,
      previewIdentity: properties.previewIdentity,
    };
  },
  CatalogPreviewSummary = function CatalogPreviewSummary(
    properties: CatalogPreviewColumnProperties,
  ): JSX.Element {
    return (
      <p aria-live="polite" className="muted showcase-entry-count">
        {resolveSummaryText(buildSummaryProperties(properties))}
      </p>
    );
  },
  CatalogPreviewColumn = function CatalogPreviewColumn(
    properties: CatalogPreviewColumnProperties,
  ): JSX.Element {
    return (
      <div className="showcase-entry-preview">
        <p className="muted showcase-entry-preview-label">
          Placeholder preview
        </p>
        <CatalogPreviewCard {...buildPreviewCardProperties(properties)} />
        <CatalogPreviewSummary {...properties} />
      </div>
    );
  },
  showcaseCatalogShellPreviewModule = {
    CatalogPreviewColumn,
    resolveSubmitButtonLabel,
  };

export default showcaseCatalogShellPreviewModule;
