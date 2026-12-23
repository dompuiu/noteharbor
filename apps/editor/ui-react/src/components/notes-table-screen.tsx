import type { JSX } from "react";
import NotesTableScreenBody from "./notes-table-screen-body";
import NotesTableScreenLayers from "./notes-table-screen-layers";
import type NotesTableScreenProperties from "./notes-table-screen.types";

const NotesTableScreen = function NotesTableScreen({
  controller,
  data,
  interactions,
  rowState,
  ui,
  ...properties
}: Readonly<NotesTableScreenProperties>): JSX.Element {
  return (
    <section
      className="screen-stack"
      ref={(element: LockedHTMLElement | null): void => {
        Reflect.set(data.tableScreenRef, "current", element);
      }}
    >
      <NotesTableScreenLayers
        {...properties}
        controller={controller}
        data={data}
        interactions={interactions}
        rowState={rowState}
        ui={ui}
      />
      <NotesTableScreenBody
        {...properties}
        controller={controller}
        data={data}
        interactions={interactions}
        rowState={rowState}
        ui={ui}
      />
    </section>
  );
};

export default NotesTableScreen;
