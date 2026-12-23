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

const { CardPhoto, CatalogGrade } = showcaseCatalogCardParts,
  CatalogRailDetails = function CatalogRailDetails({
    code,
    date,
    denomination,
    grade,
    grip,
    notes,
    notesDescriptionId,
    showEmptyNotice,
  }: CatalogRailDetailsProperties): JSX.Element {
    return (
      <span className="showcase-catalog-rail">
        <span className="showcase-catalog-railtop">{grip}</span>
        <span className="showcase-catalog-kicker">Catalog</span>
        {Boolean(code) && <span className="showcase-catalog-code">{code}</span>}
        {Boolean(denomination) && (
          <span className="showcase-catalog-denom">{denomination}</span>
        )}
        {Boolean(date) && <span className="showcase-catalog-date">{date}</span>}
        <ShowcaseCardNotes id={notesDescriptionId} layout="rail" text={notes} />
        <CatalogGrade grade={grade} layout="rail" />
        {showEmptyNotice && !notes && (
          <span className="showcase-catalog-empty">
            No specimen recorded yet.
          </span>
        )}
      </span>
    );
  },
  UnseenCatalogRailBody = function UnseenCatalogRailBody({
    code,
    date,
    denomination,
    grip,
    notesDescriptionId,
    placeholderNotes,
  }: UnseenCatalogRailBodyProperties): JSX.Element {
    return (
      <span className="showcase-catalog-body">
        <span className="showcase-catalog-wellshot">
          <ShowcaseCatalogWell />
        </span>
        <CatalogRailDetails
          code={code}
          date={date}
          denomination={denomination}
          grade={undefined}
          grip={grip}
          notes={placeholderNotes}
          notesDescriptionId={notesDescriptionId}
          showEmptyNotice
        />
      </span>
    );
  },
  CatalogRailBody = function CatalogRailBody({
    backPath,
    code,
    date,
    denomination,
    grade,
    grip,
    image,
    label,
    notes,
    notesDescriptionId,
    onFlipToggle,
    showFlip,
    swapped,
  }: CatalogRailBodyProperties): JSX.Element {
    return (
      <span className="showcase-catalog-body">
        <CardPhoto
          backPath={backPath}
          image={image}
          label={label}
          onFlipToggle={onFlipToggle}
          showFlip={showFlip}
          swapped={swapped}
        />
        <CatalogRailDetails
          code={code}
          date={date}
          denomination={denomination}
          grade={grade}
          grip={grip}
          notes={notes}
          notesDescriptionId={notesDescriptionId}
          showEmptyNotice={false}
        />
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
