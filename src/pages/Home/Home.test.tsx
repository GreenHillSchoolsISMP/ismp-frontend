import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Home } from "./Home";

afterEach(() => {
  cleanup();
});

describe("Home page branding", () => {
  it("renders the GreenHill Schools logo", () => {
    render(<Home />);

    expect(
      screen.getByRole("img", {
        name: /greenhill schools/i,
      })
    ).toBeInTheDocument();
  });

  it("renders the GreenHill Schools name", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", {
        name: /greenhill schools/i,
      })
    ).toBeInTheDocument();
  });

  it("renders the ISMP subtitle", () => {
    render(<Home />);

    expect(screen.getByText("ISMP")).toBeInTheDocument();
  });

  it("renders the profile button", () => {
    render(<Home />);

    expect(
      screen.getByRole("button", {
        name: /profile/i,
      })
    ).toBeInTheDocument();
  });
});
it("renders the welcome message", () => {
  render(<Home />);

  expect(
    screen.getByText(/hello, welcome back/i)
  ).toBeInTheDocument();

  expect(
    screen.getByRole("heading", {
      name: /what do you need help with today/i,
    })
  ).toBeInTheDocument();
});
it("renders the search for an Incident ", () => {
  render(<Home />);

  expect(
    screen.getByRole("searchbox", {
      name: /search for an incident/i,})
  ).toBeInTheDocument();
});
it("renders both main actions", () => {
  render(<Home />);

  expect(
    screen.getByRole("button", {
      name: /report incident/i,
    })
  ).toBeInTheDocument();

  expect(
    screen.getByRole("button", {
      name: /request service/i,
    })
  ).toBeInTheDocument();
});
it("renders all Incident categories", () => {
  render(<Home />);

  expect(screen.getByText("ICT")).toBeInTheDocument();
  expect(screen.getByText("Transport")).toBeInTheDocument();
  expect(screen.getByText("Administration")).toBeInTheDocument();
  expect(screen.getByText("Student Affairs")).toBeInTheDocument();
  expect(screen.getByText("Security")).toBeInTheDocument();
  expect(screen.getByText("Facilities Management")).toBeInTheDocument();
  expect(screen.getByText("Human Resource Management")).toBeInTheDocument();
  expect(screen.getByText("Marketing and Communication")).toBeInTheDocument();
  expect(screen.getByText("Boarding and Pastoral")).toBeInTheDocument();
});
it("renders the View all action", () => {
  render(<Home />);

  expect(
    screen.getByRole("button", {
      name: /view all/i,
    })
  ).toBeInTheDocument();
});
it("renders the main navigation", () => {
  render(<Home />);

  expect(
    screen.getByRole("navigation", {
      name: /main navigation/i,
    })
  ).toBeInTheDocument();
});