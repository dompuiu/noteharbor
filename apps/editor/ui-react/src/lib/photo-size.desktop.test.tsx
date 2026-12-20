import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import photoSizeModule from "./photo-size";
import userEvent from "@testing-library/user-event";

let { usePhotoSize } = photoSizeModule;

const TestHarness = function TestHarness() {
  const [photoSize, setPhotoSize] = usePhotoSize();
  return (
    <div>
      <span data-testid="photo-size">{photoSize}</span>
      <button onClick={() => setPhotoSize("medium")} type="button">
        use medium
      </button>
    </div>
  );
};

beforeEach(() => {
  window.localStorage.clear();
  delete window.noteHarborDesktop;
  vi.restoreAllMocks();
});

describe("usePhotoSize in the desktop app", () => {
  test("hydrates from the file-backed desktop preference when localStorage is empty", async () => {
    expect.hasAssertions();

    // Every desktop launch is a fresh `localStorage` origin (random port),
    // So the remembered size must come from the main-process preference.
    const bridge = {
      getShowcasePhotoSize: vi.fn().mockResolvedValue("large"),
      setShowcasePhotoSize: vi.fn().mockResolvedValue("large"),
    };
    window.noteHarborDesktop = bridge;

    render(<TestHarness />);

    await waitFor(() =>
      expect(screen.getByTestId("photo-size").textContent).toBe("large"),
    );

    expect(bridge.getShowcasePhotoSize).toHaveBeenCalledTimes(1);
  });

  test("persists changes to the desktop preference", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      bridge = {
        getShowcasePhotoSize: vi.fn().mockResolvedValue("small"),
        setShowcasePhotoSize: vi.fn().mockResolvedValue("small"),
      };
    window.noteHarborDesktop = bridge;

    render(<TestHarness />);
    await waitFor(() => expect(bridge.getShowcasePhotoSize).toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: "use medium" }));

    await waitFor(() =>
      expect(bridge.setShowcasePhotoSize).toHaveBeenCalledWith("medium"),
    );

    expect(window.localStorage.getItem("noteharbor.showcasePhotoSize")).toBe(
      "medium",
    );
  });

  test("keeps working with localStorage only when no desktop bridge exists", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    render(<TestHarness />);

    expect(screen.getByTestId("photo-size").textContent).toBe("small");

    await user.click(screen.getByRole("button", { name: "use medium" }));

    await waitFor(() =>
      expect(screen.getByTestId("photo-size").textContent).toBe("medium"),
    );

    expect(window.localStorage.getItem("noteharbor.showcasePhotoSize")).toBe(
      "medium",
    );
  });
});
