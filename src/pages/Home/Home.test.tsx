import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Home } from "./Home";

describe("Home page", () => {
  it("renders GreenHill Schools branding", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", {
        name: /greenhill schools/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByText("ISMP")).toBeInTheDocument();
  });
});