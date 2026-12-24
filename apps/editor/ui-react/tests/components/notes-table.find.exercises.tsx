import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";
import findSupportModule from "./notes-table.find.support";

const {
    closeFindWithEscape,
    commitChip,
    currentFindRow,
    expectFindCount,
    expectFindOverlayPlacement,
    expectFindPosition,
    expectNoMatchesInView,
    filterField,
    findBar,
    findInput,
    openFind,
    openFindAndType,
    renderFindLayout,
    renderTable,
    rowFor,
    typeFind,
  } = findSupportModule,
  exerciseFloatingFindOverlay = async function exerciseFloatingFindOverlay(
    user: UserEvent,
  ): Promise<void> {
    const { rail, viewport } = await renderFindLayout();

    expect(filterField()).not.toBeNull();

    await openFind(user);
    expectFindOverlayPlacement(viewport, rail);

    expect(filterField()).not.toBeNull();

    await closeFindWithEscape(user);

    expect(filterField()).not.toBeNull();
  },
  exerciseEnterStepping = async function exerciseEnterStepping(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    const input = await typeFind(user);
    await expectFindCount("1 of 3");
    await user.type(input, "{Enter}");
    expectFindPosition("2 of 3", "Fr. 2,300 Gamma", container);
    await user.type(input, "{Enter}");
    expectFindPosition("3 of 3", "Fr. 2,300 Omega", container);
    await user.type(input, "{Enter}");
    expectFindPosition("1 of 3", "Fr. 2,300 Alpha", container);
    await user.type(input, "{Shift>}{Enter}{/Shift}");
  },
  exerciseF3Stepping = async function exerciseF3Stepping(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    const input = await openFindAndType(user, "2300");

    await expectFindCount("1 of 3");

    await user.keyboard("{F3}");

    expect(within(findBar()).getByText("2 of 3")).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(currentFindRow(container)?.textContent).toContain("Fr. 2,300 Gamma");
  },
  exerciseF3WrapAround = async function exerciseF3WrapAround(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Shift>}{F3}{/Shift}");

    expectFindPosition("1 of 3", "Fr. 2,300 Alpha", container);

    // Both directions wrap.
    await user.keyboard("{Shift>}{F3}{/Shift}");

    expectFindPosition("3 of 3", "Fr. 2,300 Omega", container);

    await user.keyboard("{F3}");

    expectFindPosition("1 of 3", "Fr. 2,300 Alpha", container);
  },
  exerciseFindEscape = async function exerciseFindEscape(
    user: UserEvent,
  ): Promise<void> {
    const input = await typeFind(user);

    await expectFindCount("1 of 3");

    await user.type(input, "{Enter}");

    expect(within(findBar()).getByText("2 of 3")).toBeInTheDocument();

    await user.type(input, "{Escape}");
  },
  filterToNoMatches = async function filterToNoMatches(
    user: UserEvent,
  ): Promise<void> {
    renderTable();
    await screen.findByText("Fr. 2,300 Alpha");
    await commitChip(user, "Company", "PMG");
    await waitFor(() => {
      expect(screen.queryByText("Fr. 500 Beta")).not.toBeInTheDocument();
    });
    await openFindAndType(user, "Omega");
    await expectNoMatchesInView();
  },
  expectKeepViewState = function expectKeepViewState(
    container: LockedHTMLElement,
    sortedHeader: LockedElement | null,
    hashBefore: string | null,
  ): void {
    expect(
      screen.getByRole("button", { name: "Edit Company filter PMG" }),
    ).toBeInTheDocument();
    expect(container.querySelector('th[aria-sort="ascending"]')).toBe(
      sortedHeader,
    );
    expect(
      within(rowFor(container, "Fr. 2,300 Alpha")).getByRole("checkbox"),
    ).toBeChecked();
    expect(screen.getByTestId("hash").textContent).toBe(hashBefore);
  },
  exerciseFindKeepsFiltersAndSort =
    async function exerciseFindKeepsFiltersAndSort(
      user: UserEvent,
      container: LockedHTMLElement,
    ): Promise<void> {
      await commitChip(user, "Company", "PMG");
      await user.click(screen.getByRole("button", { name: "Denomination" }));
      const hashBefore = screen.getByTestId("hash").textContent,
        sortedHeader = container.querySelector<HTMLElement>(
          'th[aria-sort="ascending"]',
        );
      await user.click(
        within(rowFor(container, "Fr. 2,300 Alpha")).getByRole("checkbox"),
      );
      await openFindAndType(user, "2300");
      await expectFindCount("1 of 2");
      expectKeepViewState(container, sortedHeader, hashBefore);
    },
  exerciseFallbackClearsView = async function exerciseFallbackClearsView(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    // PCGS keeps Beta and Omega, so Gamma is hidden by the view.
    await commitChip(user, "Company", "PCGS");
    await openFindAndType(user, "Gamma");
    await expectFindCount("No matches in this view");
    await user.click(screen.getByRole("button", { name: "Search all notes" }));
    await expectFindCount("1 of 1");

    expect(findInput()).toHaveValue("Gamma");
    expect(currentFindRow(container)?.textContent).toContain("Fr. 2,300 Gamma");
  },
  exerciseMergedMarks = async function exerciseMergedMarks(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    await commitChip(user, "Company", "PMG");
    await openFindAndType(user, "2300");
    await expectFindCount("1 of 2");
    const marks = [
      ...(currentFindRow(container)?.querySelectorAll("mark") ?? []),
    ].map((mark: LockedElement) => mark.textContent);

    expect(marks).toContain("PMG");
    expect(marks).toContain("2300");
  },
  findExercisesModule = {
    exerciseEnterStepping,
    exerciseF3Stepping,
    exerciseF3WrapAround,
    exerciseFallbackClearsView,
    exerciseFindEscape,
    exerciseFindKeepsFiltersAndSort,
    exerciseFloatingFindOverlay,
    exerciseMergedMarks,
    filterToNoMatches,
  };

export default findExercisesModule;
