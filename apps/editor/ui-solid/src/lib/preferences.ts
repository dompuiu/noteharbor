import { createContext, useContext } from "solid-js";
import type UiTypes from "../types/ui";

interface PreferencesContextValue {
  readonly ready?: UiTypes.PreferencesReady;
}

const PreferencesContext = createContext<PreferencesContextValue | undefined>(),
  usePreferencesReady = function usePreferencesReady():
    | UiTypes.PreferencesReady
    | undefined {
    return useContext(PreferencesContext)?.ready;
  },
  preferencesModule = {
    PreferencesContext,
    usePreferencesReady,
  };

export default preferencesModule;
