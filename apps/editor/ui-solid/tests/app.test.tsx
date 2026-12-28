import { describe, expect, test } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import App from "../src/app";

describe("solid editor scaffold", () => {
  test("renders the editor shell heading", () => {
    expect.hasAssertions();

    render(() => <App />);

    expect(
      screen.getByRole("heading", { name: "Note Harbor Editor" }),
    ).toBeInTheDocument();
  });
});
