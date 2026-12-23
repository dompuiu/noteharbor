import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import SlideImages from "./slide-images";
import SlideMeta from "./slide-meta";
import SlideshowTurn from "./slideshow-turn";

const SlideshowLayout = function SlideshowLayout({
    failedSources,
    holdFull,
    items,
    note,
    onFail,
    onOpen,
    onPreload,
    readOnly,
  }: ComponentProps<typeof SlideImages> & {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <div className="slideshow-layout">
        <div className="slide-card">
          <SlideImages
            failedSources={failedSources}
            holdFull={holdFull}
            items={items}
            onFail={onFail}
            onOpen={onOpen}
            onPreload={onPreload}
            readOnly={readOnly}
          />
          <SlideMeta note={note} />
        </div>
      </div>
    );
  },
  SlideshowFoot = function SlideshowFoot({
    nextNote,
    onTurnNext,
    onTurnPrevious,
    previousNote,
  }: {
    readonly nextNote: DomainTypes.Note | undefined;
    readonly onTurnNext: () => void;
    readonly onTurnPrevious: () => void;
    readonly previousNote: DomainTypes.Note | undefined;
  }): JSX.Element {
    return (
      <footer className="slideshow-foot">
        <SlideshowTurn
          direction="previous"
          edgeCopy="Start of set"
          note={previousNote}
          onTurn={onTurnPrevious}
        />
        <SlideshowTurn
          direction="next"
          edgeCopy="End of set"
          note={nextNote}
          onTurn={onTurnNext}
        />
      </footer>
    );
  },
  slideshowLayoutModule = {
    SlideshowFoot,
    SlideshowLayout,
  };

export default slideshowLayoutModule;
