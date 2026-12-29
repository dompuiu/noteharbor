/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, jsx-a11y/click-events-have-key-events, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-boolean-name, unicorn-js/no-unused-properties, unicorn/no-null -- Counter display, inline jump editing, and arrow controls stay in one component. */
import { Show, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import domTypeGuards from "../lib/dom-guards";

type NoteCounterVariant = "light" | "dark";
type NoteCounterValueRole = "textbox" | "spinbutton";
type CounterJumpHandler = (position: number | undefined) => void;

interface NoteCounterProperties {
  readonly addMode?: boolean;
  readonly canGoNext?: boolean;
  readonly canGoPrevious?: boolean;
  readonly counterTitle?: string;
  readonly countNoun?: string;
  readonly jumpLabel?: string;
  readonly nextLabel?: string;
  readonly onJump?: CounterJumpHandler;
  readonly onNext?: () => void;
  readonly onPrevious?: () => void;
  readonly position?: number;
  readonly previousLabel?: string;
  readonly separator?: string;
  readonly showArrows?: boolean;
  readonly total?: number;
  readonly valueRole?: NoteCounterValueRole;
  readonly variant?: NoteCounterVariant;
}

const whenEditableSolid = function whenEditableSolid<T>(
    editable: boolean,
    value: () => T,
  ): T | undefined {
    if (!editable) {
      return undefined;
    }
    return value();
  },
  clampPositionSolid = function clampPositionSolid(
    valueSolid: number,
    totalSolid: number,
  ): number {
    return Math.min(Math.max(valueSolid, 1), totalSolid);
  },
  formatCurrentPositionSolid = function formatCurrentPositionSolid(
    isAddModeSolid: boolean,
    position: number | undefined,
  ): string {
    if (isAddModeSolid) {
      return "?";
    }
    if (position === undefined) {
      return "-";
    }
    return String(position);
  },
  rootClassNameSolid = function rootClassNameSolid(
    variantSolid: "light" | "dark",
    isAddModeSolid: boolean,
  ): string {
    if (variantSolid === "dark") {
      return "counter-pill note-counter note-counter--dark";
    }
    if (isAddModeSolid) {
      return "note-nav-group note-counter note-counter--add";
    }
    return "note-nav-group note-counter";
  },
  valueClassNameSolid = function valueClassNameSolid(
    variantSolid: "light" | "dark",
    isAddModeSolid: boolean,
  ): string {
    return [
      variantSolid === "light" && "note-nav-counter",
      "note-counter-value",
      isAddModeSolid && "note-counter-value--add",
    ]
      .filter(Boolean)
      .join(" ");
  },
  CounterArrowSolid = function CounterArrowSolid(propertiesSolid: {
    readonly disabled: boolean;
    readonly label: string;
    readonly onClick: (() => void) | undefined;
    readonly title: string;
    readonly pathData: string;
  }): JSX.Element {
    return (
      <button
        aria-label={propertiesSolid.label}
        class="icon-link note-nav-arrow"
        disabled={propertiesSolid.disabled}
        onClick={(): void => {
          propertiesSolid.onClick?.();
        }}
        title={propertiesSolid.title}
        type="button"
      >
        <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
          <path
            d={propertiesSolid.pathData}
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          />
        </svg>
      </button>
    );
  },
  NoteCounterSolid = function NoteCounterSolid(
    propertiesSolid: NoteCounterProperties,
  ): JSX.Element {
    const [editing, setEditing] = createSignal(false),
      [draft, setDraft] = createSignal(""),
      inputReferenceSolid: LockedReferenceObject<LockedHTMLInputElement | null> =
        {
          current: null,
        },
      variantSolid = (): "light" | "dark" => propertiesSolid.variant ?? "light",
      isAddModeSolid = (): boolean => propertiesSolid.addMode ?? false,
      totalSolid = (): number => propertiesSolid.total ?? 0,
      isEditableSolid = (): boolean =>
        typeof propertiesSolid.onJump === "function" && totalSolid() > 0,
      currentPositionSolid = (): string =>
        formatCurrentPositionSolid(isAddModeSolid(), propertiesSolid.position),
      beginEditSolid = function beginEditSolid(): void {
        if (!isEditableSolid() || editing()) {
          return;
        }
        setDraft("");
        setEditing(true);
      },
      commitJumpSolid = function commitJumpSolid(): void {
        const draftValueSolid = draft().trim(),
          parsedValueSolid = Math.trunc(Number(draftValueSolid));
        setEditing(false);
        if (!draftValueSolid || !Number.isFinite(parsedValueSolid)) {
          return;
        }
        propertiesSolid.onJump?.(
          clampPositionSolid(parsedValueSolid, totalSolid()),
        );
      },
      handleInputKeyDownSolid = function handleInputKeyDownSolid(
        eventSolid: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (eventSolid.key === "Enter") {
          eventSolid.preventDefault();
          commitJumpSolid();
          return;
        }
        if (eventSolid.key === "Escape") {
          eventSolid.preventDefault();
          eventSolid.stopPropagation();
          setEditing(false);
          return;
        }
        if (
          eventSolid.key.startsWith("Arrow") ||
          eventSolid.key === "Home" ||
          eventSolid.key === "End"
        ) {
          eventSolid.stopPropagation();
        }
      },
      isShowArrowControlsSolid = (): boolean =>
        (propertiesSolid.showArrows ?? true) && totalSolid() > 0,
      editableNowSolid = (): boolean => isEditableSolid() && !editing(),
      spinbuttonAttributesSolid = ():
        | {
            readonly "aria-valuemax": number;
            readonly "aria-valuemin": number;
            readonly "aria-valuenow": number;
            readonly "aria-valuetext": string;
          }
        | undefined => {
        if ((propertiesSolid.valueRole ?? "textbox") !== "spinbutton") {
          return undefined;
        }
        const currentTotalSolid = totalSolid(),
          { position } = propertiesSolid;
        return {
          "aria-valuemax": currentTotalSolid,
          "aria-valuemin": 1,
          "aria-valuenow": position ?? 1,
          "aria-valuetext": `${position ?? 1} of ${currentTotalSolid}`,
        };
      },
      jumpLabelSolid = (): string =>
        propertiesSolid.jumpLabel ?? "Note position",
      editableValueSolid = function editableValueSolid(): JSX.Element {
        const isEditableNowSolid = editableNowSolid(),
          spinbuttonSolid = spinbuttonAttributesSolid();
        return (
          <span
            aria-label={whenEditableSolid(isEditableNowSolid, jumpLabelSolid)}
            aria-valuemax={whenEditableSolid(
              isEditableNowSolid,
              () => spinbuttonSolid?.["aria-valuemax"],
            )}
            aria-valuemin={whenEditableSolid(
              isEditableNowSolid,
              () => spinbuttonSolid?.["aria-valuemin"],
            )}
            aria-valuenow={whenEditableSolid(
              isEditableNowSolid,
              () => spinbuttonSolid?.["aria-valuenow"],
            )}
            aria-valuetext={whenEditableSolid(
              isEditableNowSolid,
              () => spinbuttonSolid?.["aria-valuetext"],
            )}
            class={whenEditableSolid(
              isEditableNowSolid,
              () => "note-counter-value--editable",
            )}
            onClick={whenEditableSolid(
              isEditableNowSolid,
              () => beginEditSolid,
            )}
            onFocus={whenEditableSolid(
              isEditableNowSolid,
              () => beginEditSolid,
            )}
            role={whenEditableSolid(
              isEditableNowSolid,
              () => propertiesSolid.valueRole ?? "textbox",
            )}
            tabindex={whenEditableSolid(isEditableNowSolid, () => 0)}
          >
            <Show when={editing()} fallback={currentPositionSolid()}>
              <input
                aria-label={jumpLabelSolid()}
                class="note-counter-input"
                data-note-counter-input="true"
                inputmode="numeric"
                onBlur={(): void => {
                  setEditing(false);
                }}
                onInput={(eventSolid: LockedDOMInputFieldEvent): void => {
                  setDraft(
                    domTypeGuards
                      .requireHTMLInputElement(eventSolid.currentTarget)
                      .value.replaceAll(/\D/g, ""),
                  );
                }}
                onKeyDown={handleInputKeyDownSolid}
                placeholder={currentPositionSolid()}
                ref={(elementSolid: LockedHTMLInputElement | null): void => {
                  inputReferenceSolid.current = elementSolid;
                }}
                value={draft()}
              />
            </Show>
          </span>
        );
      };

    createEffect(
      () => editing(),
      (isEditingSolid) => {
        if (isEditingSolid) {
          inputReferenceSolid.current?.focus();
        }
      },
    );

    return (
      <div class={rootClassNameSolid(variantSolid(), isAddModeSolid())}>
        <Show when={isShowArrowControlsSolid()}>
          <CounterArrowSolid
            disabled={propertiesSolid.canGoPrevious === false}
            label={propertiesSolid.previousLabel ?? "Edit previous note"}
            onClick={propertiesSolid.onPrevious}
            pathData="M15 6l-6 6 6 6"
            title="Previous note (Alt+←)"
          />
        </Show>
        <span
          class={valueClassNameSolid(variantSolid(), isAddModeSolid())}
          title={propertiesSolid.counterTitle}
        >
          <Show when={Boolean(propertiesSolid.countNoun)}>
            <span class="note-counter-label">{propertiesSolid.countNoun}</span>
          </Show>
          {editableValueSolid()}
          {`${propertiesSolid.separator ?? " / "}${totalSolid()}`}
        </span>
        <Show when={isShowArrowControlsSolid()}>
          <CounterArrowSolid
            disabled={propertiesSolid.canGoNext === false}
            label={propertiesSolid.nextLabel ?? "Edit next note"}
            onClick={propertiesSolid.onNext}
            pathData="M9 6l6 6-6 6"
            title="Next note (Alt+→)"
          />
        </Show>
      </div>
    );
  };

export default NoteCounterSolid;
