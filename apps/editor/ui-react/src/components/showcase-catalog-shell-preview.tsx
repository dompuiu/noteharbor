import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseCardNotes from "./showcase-card-notes";
import ShowcaseCatalogWell from "./showcase-catalog-well";
import showcaseTreeModule from "../lib/showcase-tree";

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
  CatalogPreviewCard = function CatalogPreviewCard({
    caption,
    notes,
    previewIdentity,
  }: {
    readonly caption: string;
    readonly notes: string;
    readonly previewIdentity: string;
  }): JSX.Element {
    return (
      <div className="showcase-entry-preview-card">
        <ShowcaseCatalogWell identity={previewIdentity} />
        <span className="showcase-card-caption-row">
          <span className="showcase-card-caption">{caption}</span>
        </span>
        <ShowcaseCardNotes text={notes} />
        <span className="showcase-catalog-foot">
          <span>Replace with a note</span>
          <span aria-hidden="true" className="showcase-catalog-arrow">
            →
          </span>
        </span>
      </div>
    );
  },
  CatalogPreviewColumn = function CatalogPreviewColumn({
    editing,
    entryCount,
    parentLabel,
    preview,
    previewIdentity,
  }: {
    readonly editing: boolean;
    readonly entryCount: number;
    readonly parentLabel: string;
    readonly preview: DomainTypes.CatalogEntry;
    readonly previewIdentity: string;
  }): JSX.Element {
    return (
      <div className="showcase-entry-preview">
        <p className="muted showcase-entry-preview-label">
          Placeholder preview
        </p>
        <CatalogPreviewCard
          caption={catalogEntryCaption({ entry: preview })}
          notes={preview.notes}
          previewIdentity={previewIdentity}
        />
        <p aria-live="polite" className="muted showcase-entry-count">
          {resolveSummaryText({
            editing,
            entryCount,
            parentLabel,
            previewIdentity,
          })}
        </p>
      </div>
    );
  },
  showcaseCatalogShellPreviewModule = {
    CatalogPreviewColumn,
    resolveSubmitButtonLabel,
  };

export default showcaseCatalogShellPreviewModule;
