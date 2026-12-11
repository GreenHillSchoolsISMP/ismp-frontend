import { describe, expect, it } from "vitest";
import { getSchoolsForCampus } from "./schools";

const campuses = [
  { value: "1", label: "Greenhill Kibuli" },
  { value: "2", label: "Greenhill International" },
  { value: "3", label: "Greenhill Buwaate" },
];

describe("getSchoolsForCampus", () => {
  it("returns the schools belonging to each selected campus", () => {
    expect(getSchoolsForCampus("1", campuses).map(({ value }) => value)).toEqual([
      "PK",
      "NK",
      "S",
    ]);
    expect(getSchoolsForCampus("3", campuses).map(({ value }) => value)).toEqual([
      "PB",
      "NB",
    ]);
    expect(getSchoolsForCampus("2", campuses).map(({ value }) => value)).toEqual([
      "GIS",
    ]);
  });

  it("has no school choices before a known campus is selected", () => {
    expect(getSchoolsForCampus("", campuses)).toEqual([]);
    expect(getSchoolsForCampus("unknown", campuses)).toEqual([]);
  });
});
