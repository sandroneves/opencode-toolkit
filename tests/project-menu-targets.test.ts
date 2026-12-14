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

  it("uses the final canonical directory segment when a name is missing", () => {
    expect(
      buildProjectMenuTargets([{ canonical: "/work/unnamed" }]),
    ).toEqual([{ label: "unnamed", directory: "/work/unnamed" }])
  })

  it("uses the final canonical directory segment for blank or path-like names", () => {
    expect(
      buildProjectMenuTargets([
        { name: "   ", canonical: "C:\\work\\blank" },
        { name: "C:\\old\\project", canonical: "C:\\work\\toolkit" },
        { name: "/old/project", canonical: "/work/target" },
      ]),
    ).toEqual([
      { label: "blank", directory: "C:\\work\\blank" },
      { label: "toolkit", directory: "C:\\work\\toolkit" },
      { label: "target", directory: "/work/target" },
    ])
  })
})
