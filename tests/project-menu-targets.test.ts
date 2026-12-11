import { describe, expect, it } from "vitest"
import { buildProjectMenuTargets } from "../src/project-menu-targets"

describe("buildProjectMenuTargets", () => {
  it("shows other projects by name and their canonical destination", () => {
    expect(
      buildProjectMenuTargets(
        [
          { name: "Current", canonical: "C:\\work\\current" },
          { name: "Toolkit", canonical: "C:\\work\\toolkit" },
        ],
        "C:\\work\\current",
      ),
    ).toEqual([{ label: "Toolkit", directory: "C:\\work\\toolkit" }])
  })

  it("uses the canonical path when a project has no name", () => {
    expect(
      buildProjectMenuTargets([{ canonical: "/work/unnamed" }]),
    ).toEqual([{ label: "/work/unnamed", directory: "/work/unnamed" }])
  })
})
