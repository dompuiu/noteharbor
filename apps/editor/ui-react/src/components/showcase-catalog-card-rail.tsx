"use no memo";

import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type { JSX } from "react";
import ShowcaseCardNotes from "./showcase-card-notes";
import ShowcaseCatalogWell from "./showcase-catalog-well";
import showcaseCatalogCardParts from "./showcase-catalog-card-parts";

interface UnseenCatalogRailBodyProperties {
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grip: LockedReactNode;
  readonly notesDescriptionId: string | undefined;
  readonly placeholderNotes: string;
}

interface CatalogRailBodyProperties {
  readonly backPath: string | undefined;
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grade: CatalogGradeValue | undefined;
  readonly grip: LockedReactNode;
  readonly image: CatalogCardImage | undefined;
  readonly label: string;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
  readonly onFlipToggle: (isViaPointer: boolean) => void;
  readonly showFlip: boolean;
  readonly swapped: boolean;
}

interface CatalogRailDetailsProperties {
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grade: CatalogGradeValue | undefined;
  readonly grip: LockedReactNode;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
  readonly showEmptyNotice: boolean;
}

interface CatalogPhotoProperties {
  readonly backPath: string | undefined;
  readonly image: CatalogCardImage | undefined;
  readonly label: string;
  readonly onFlipToggle: (isViaPointer: boolean) => void;
  readonly showFlip: boolean;
  readonly swapped: boolean;
}

const { CardPhoto, CatalogGrade } = showcaseCatalogCardParts,
  CatalogRailDetailLine = function CatalogRailDetailLine(properties: {
    readonly elementClass: string;
    readonly value: string;
  }): JSX.Element | undefined {
    if (properties.value.length === 0) {
      return undefined;
    }
    return <span className={properties.elementClass}>{properties.value}</span>;
  },
  renderCatalogRailLine = function renderCatalogRailLine(
    elementClass: string,
    value: string,
  ): JSX.Element | undefined {
    return <CatalogRailDetailLine elementClass={elementClass} value={value} />;
  },
  CatalogRailHeadingLines = function CatalogRailHeadingLines(properties: {
    readonly code: string;
    readonly date: string;
    readonly denomination: string;
  }): JSX.Element {
    return (
      <>
        {renderCatalogRailLine("showcase-catalog-code", properties.code)}
        {renderCatalogRailLine(
          "showcase-catalog-denom",
          properties.denomination,
        )}
        {renderCatalogRailLine("showcase-catalog-date", properties.date)}
      </>
    );
  },
  CatalogRailHeading = function CatalogRailHeading(
    properties: CatalogRailDetailsProperties,
  ): JSX.Element {
    return (
      <>
        <span className="showcase-catalog-railtop">{properties.grip}</span>
        <span className="showcase-catalog-kicker">Catalog</span>
        <CatalogRailHeadingLines
          code={properties.code}
          date={properties.date}
          denomination={properties.denomination}
        />
      </>
    );
  },
  CatalogRailNotes = function CatalogRailNotes(
    properties: CatalogRailDetailsProperties,
  ): JSX.Element {
    return (
      <>
        <ShowcaseCardNotes
          id={properties.notesDescriptionId}
          layout="rail"
          text={properties.notes}
        />
        <CatalogGrade grade={properties.grade} layout="rail" />
        {properties.showEmptyNotice && !properties.notes && (
          <span className="showcase-catalog-empty">
            No specimen recorded yet.
          </span>
        )}
      </>
    );
  },
  CatalogRailDetails = function CatalogRailDetails(
    properties: CatalogRailDetailsProperties,
  ): JSX.Element {
    return (
      <span className="showcase-catalog-rail">
        <CatalogRailHeading {...properties} />
        <CatalogRailNotes {...properties} />
      </span>
    );
  },
  buildUnseenRailDetailsProperties = function buildUnseenRailDetailsProperties(
    properties: UnseenCatalogRailBodyProperties,
  ): CatalogRailDetailsProperties {
    return {
      code: properties.code,
      date: properties.date,
      denomination: properties.denomination,
      grade: undefined,
      grip: properties.grip,
      notes: properties.placeholderNotes,
      notesDescriptionId: properties.notesDescriptionId,
      showEmptyNotice: true,
    };
  },
  UnseenCatalogRailBody = function UnseenCatalogRailBody(
    properties: UnseenCatalogRailBodyProperties,
  ): JSX.Element {
    return (
      <span className="showcase-catalog-body">
        <span className="showcase-catalog-wellshot">
          <ShowcaseCatalogWell />
        </span>
        <CatalogRailDetails {...buildUnseenRailDetailsProperties(properties)} />
      </span>
    );
  },
  buildCatalogPhotoProperties = function buildCatalogPhotoProperties(
    properties: CatalogRailBodyProperties,
  ): CatalogPhotoProperties {
    return {
      backPath: properties.backPath,
      image: properties.image,
      label: properties.label,
      onFlipToggle: properties.onFlipToggle,
      showFlip: properties.showFlip,
      swapped: properties.swapped,
    };
  },
  buildCatalogRailBodyDetails = function buildCatalogRailBodyDetails(
    properties: CatalogRailBodyProperties,
  ): CatalogRailDetailsProperties {
    return {
      code: properties.code,
      date: properties.date,
      denomination: properties.denomination,
      grade: properties.grade,
      grip: properties.grip,
      notes: properties.notes,
      notesDescriptionId: properties.notesDescriptionId,
      showEmptyNotice: false,
    };
  },
  CatalogRailBody = function CatalogRailBody(
    properties: CatalogRailBodyProperties,
  ): JSX.Element {
    return (
      <span className="showcase-catalog-body">
        <CardPhoto {...buildCatalogPhotoProperties(properties)} />
        <CatalogRailDetails {...buildCatalogRailBodyDetails(properties)} />
      </span>
    );
  },
  CatalogTopline = function CatalogTopline({
    code,
    grip,
  }: {
    readonly code: string;
    readonly grip: LockedReactNode;
  }): JSX.Element {
    return (
      <span className="showcase-catalog-topline">
        {grip}
        {Boolean(code) && <span className="showcase-catalog-code">{code}</span>}
      </span>
    );
  },
  CatalogWellshot = function CatalogWellshot(): JSX.Element {
    return (
      <span className="showcase-catalog-wellshot">
        <ShowcaseCatalogWell />
      </span>
    );
  },
  CatalogMetaLine = function CatalogMetaLine({
    metaLine,
  }: {
    readonly metaLine: string;
  }): JSX.Element {
    return (
      <span className="showcase-catalog-meta">
        <span className="showcase-catalog-line">{metaLine}</span>
      </span>
    );
  },
  CatalogLabelMeta = function CatalogLabelMeta({
    grade,
    metaLine,
  }: {
    readonly grade: CatalogGradeValue | undefined;
    readonly metaLine: string;
  }): JSX.Element {
    return (
      <span className="showcase-catalog-meta">
        <span className="showcase-catalog-line">{metaLine}</span>
        <CatalogGrade grade={grade} layout="labels" />
      </span>
    );
  },
  showcaseCatalogCardRail = {
    CatalogLabelMeta,
    CatalogMetaLine,
    CatalogRailBody,
    CatalogRailDetails,
    CatalogTopline,
    CatalogWellshot,
    UnseenCatalogRailBody,
  };

export default showcaseCatalogCardRail;
