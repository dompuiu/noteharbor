import type { JSX } from "@solidjs/web";
import allNotesScreenModelModule from "./all-notes-screen-model";
import allNotesScreenViewModule from "./all-notes-screen-view";

const { useAllNotesScreenModel } = allNotesScreenModelModule,
  { AllNotesScreenView } = allNotesScreenViewModule,
  AllNotesScreen = function AllNotesScreen(): JSX.Element {
    const model = useAllNotesScreenModel();
    return <AllNotesScreenView model={model} />;
  };

export default AllNotesScreen;
