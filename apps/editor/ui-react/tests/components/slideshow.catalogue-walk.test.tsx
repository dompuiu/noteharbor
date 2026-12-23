import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import slideshowSupport from "./slideshow.support";
import testWindow from "../support/window";
import toastModule from "../../src/components/toast";
import userEvent from "@testing-library/user-event";

const { makeImage } = fixturesModule,
  { ToastProvider } = toastModule,
  { DETAIL_VALUE_COUNT, note, required, slideshow } = slideshowSupport;

describe("slideshow catalogue page", () => {
  test("the End key reaches the last note even though the turns stop there", () => {
    expect.hasAssertions();

    const onChangeIndex = vi.fn((): void => {});

    slideshow({
      properties: {
        notes: [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })],
        onChangeIndex,
      },
    });

    fireEvent.keyDown(testWindow, { key: "End" });

    expect(onChangeIndex).toHaveBeenCalledWith(2);
  });

  test("enter skips a failed plate and opens the face that still loads", () => {
    expect.hasAssertions();

    const onOpenPreview = vi.fn((): void => {});

    slideshow({
      noteOverrides: {
        images: [
          makeImage({
            localPath: "/missing/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({
            localPath: "/back-thumb.jpg",
            type: "back",
            variant: "thumbnail",
          }),
        ],
      },
      properties: { onOpenPreview },
    });

    fireEvent.error(required(document.querySelector(".slide-plate-thumb")));
    fireEvent.keyDown(testWindow, { key: "Enter" });

    expect(onOpenPreview).toHaveBeenCalledWith(1, "back");
  });

  test("a read-only room keeps the set header but drops Add and Edit", () => {
    expect.hasAssertions();

    slideshow({
      properties: { collectionName: "All notes", readOnly: true },
    });

    expect(screen.getByText("All notes")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add before this note" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit note" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Copy fields" }),
    ).toBeInTheDocument();
  });

  test("copy fields raises the success toast", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onCopy = vi.fn((): void => {});

    render(
      <ToastProvider>
        <Slideshow
          currentIndex={0}
          notes={[note()]}
          onChangeIndex={() => {}}
          onClose={() => {}}
          onCopy={onCopy}
        />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Copy fields" }));

    await expect(
      screen.findByText("Note fields copied"),
    ).resolves.toBeInTheDocument();
    // Success confirms with the toast; it must not clear an earlier failure
    // Banner behind the room.
    expect(onCopy).not.toHaveBeenCalled();
  });

  test("a failed copy keeps the danger line", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onCopy = vi.fn((): void => {}),
      writeText = vi
        .spyOn(navigator.clipboard, "writeText")
        .mockRejectedValue(new Error("denied"));

    try {
      render(
        <Slideshow
          currentIndex={0}
          notes={[note()]}
          onChangeIndex={() => {}}
          onClose={() => {}}
          onCopy={onCopy}
        />,
      );

      await user.click(screen.getByRole("button", { name: "Copy fields" }));

      await waitFor(() => {
        expect(onCopy).toHaveBeenCalledWith(
          "Could not copy note details to clipboard.",
        );
      });
    } finally {
      writeText.mockRestore();
    }
  });

  test("a plate whose image failed keeps its geometry and cannot be previewed", () => {
    expect.hasAssertions();

    slideshow({
      noteOverrides: {
        images: [
          makeImage({
            localPath: "/missing/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
        ],
      },
    });

    fireEvent.error(required(document.querySelector(".slide-plate-thumb")));

    expect(screen.getByText("Image unavailable")).toBeInTheDocument();
    expect(screen.getByText("front-thumb.jpg")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Front image unavailable: front-thumb.jpg",
      }),
    ).toBeDisabled();
  });

  test("an empty value reads as the table's muted dash", () => {
    expect.hasAssertions();

    slideshow({
      noteOverrides: {
        catalog_number: "",
        grade: "",
        issue_date: "",
        serial: "",
        watermark: "",
      },
    });

    const values = document.querySelectorAll(".detail-grid p");

    expect(values).toHaveLength(DETAIL_VALUE_COUNT);

    for (const value of values) {
      expect(value.querySelector(".muted")).toHaveTextContent("-");
    }

    expect(document.querySelector(".slide-issue .muted")).toHaveTextContent(
      "-",
    );
  });

  test("a note without a body renders no body line", () => {
    expect.hasAssertions();

    slideshow({ noteOverrides: { notes: "" } });

    expect(document.querySelector(".slide-notes")).toBeNull();
  });
});
