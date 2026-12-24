import type { JSX } from "react";
import NotesTableScreenBody from "./notes-table-screen-body";
import NotesTableScreenLayers from "./notes-table-screen-layers";
import type NotesTableScreenProperties from "./notes-table-screen.types";

const createTableScreenReference = function createTableScreenReference(
    properties: Readonly<NotesTableScreenProperties>,
  ): (element: LockedHTMLElement | null) => void {
    return function tableScreenReference(element): void {
      Reflect.set(properties.data.tableScreenRef, "current", element);
    };
  },
  NotesTableScreen = function NotesTableScreen(
    properties: Readonly<NotesTableScreenProperties>,
  ): JSX.Element {
    return (
      <section
        className="screen-stack"
        ref={createTableScreenReference(properties)}
      >
        <NotesTableScreenLayers {...properties} />
        <NotesTableScreenBody {...properties} />
      </section>
    );
  };

export default NotesTableScreen;
