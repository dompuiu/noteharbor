import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import SlideImages from "./slide-images";
import SlideMeta from "./slide-meta";
import SlideshowTurn from "./slideshow-turn";

type SlideshowLayoutProperties = ComponentProps<typeof SlideImages> & {
  readonly note: DomainTypes.Note;
};
type SlideshowFootTurnProperties = ComponentProps<typeof SlideshowTurn>;

interface SlideshowFootProperties {
  readonly nextNote: DomainTypes.Note | undefined;
  readonly onTurnNext: () => void;
  readonly onTurnPrevious: () => void;
  readonly previousNote: DomainTypes.Note | undefined;
}

const slideImagesProperties = function slideImagesProperties(
    properties: SlideshowLayoutProperties,
  ): ComponentProps<typeof SlideImages> {
    return {
      failedSources: properties.failedSources,
      holdFull: properties.holdFull,
      items: properties.items,
      onFail: properties.onFail,
      onOpen: properties.onOpen,
      onPreload: properties.onPreload,
      readOnly: properties.readOnly,
    };
  },
  SlideshowLayout = function SlideshowLayout(
    properties: SlideshowLayoutProperties,
  ): JSX.Element {
    return (
      <div className="slideshow-layout">
        <div className="slide-card">
          <SlideImages {...slideImagesProperties(properties)} />
          <SlideMeta note={properties.note} />
        </div>
      </div>
    );
  },
  previousTurnProperties = function previousTurnProperties(
    properties: SlideshowFootProperties,
  ): SlideshowFootTurnProperties {
    return {
      direction: "previous",
      edgeCopy: "Start of set",
      note: properties.previousNote,
      onTurn: properties.onTurnPrevious,
    };
  },
  nextTurnProperties = function nextTurnProperties(
    properties: SlideshowFootProperties,
  ): SlideshowFootTurnProperties {
    return {
      direction: "next",
      edgeCopy: "End of set",
      note: properties.nextNote,
      onTurn: properties.onTurnNext,
    };
  },
  SlideshowFoot = function SlideshowFoot(
    properties: SlideshowFootProperties,
  ): JSX.Element {
    return (
      <footer className="slideshow-foot">
        <SlideshowTurn {...previousTurnProperties(properties)} />
        <SlideshowTurn {...nextTurnProperties(properties)} />
      </footer>
    );
  },
  slideshowLayoutModule = {
    SlideshowFoot,
    SlideshowLayout,
  };

export default slideshowLayoutModule;
