import AllNotesContent from "./all-notes-screen-content";
import AllNotesOverlays from "./all-notes-screen-overlays";
import type { JSX } from "react";
import useAllNotesEscapeKey from "./all-notes-screen-escape";
import useAllNotesScreenActions from "./use-all-notes-screen-actions";
import useAllNotesScreenData from "./use-all-notes-screen-data";

// The All notes empty view: a library with no notes reads differently from a
// Filter that hid them, so each names its own recovery.
const AllNotesHeading = function AllNotesHeading({
    showSubtitle,
    subtitle,
  }: {
    readonly showSubtitle: boolean;
    readonly subtitle: string;
  }): JSX.Element {
    return (
      <div className="panel-heading panel-heading--compact">
        <div className="panel-heading-copy">
          <h1>All notes</h1>
          {showSubtitle && (
            <p className="muted all-notes-subtitle">{subtitle}</p>
          )}
        </div>
      </div>
    );
  },
  AllNotesScreen = function AllNotesScreen(): JSX.Element {
    const data = useAllNotesScreenData(),
      actions = useAllNotesScreenActions(data);
    useAllNotesEscapeKey(data, actions);
    return (
      <section className="screen-stack all-notes-screen">
        <div
          className="screen-body"
          inert={data.slideshowOpen || data.creatingNote}
        >
          <AllNotesHeading
            showSubtitle={!data.displayError}
            subtitle={data.subtitle}
          />
          <AllNotesContent actions={actions} data={data} />
        </div>
        <AllNotesOverlays actions={actions} data={data} />
      </section>
    );
  };

export default AllNotesScreen;
