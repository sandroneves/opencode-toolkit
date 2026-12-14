export interface KnownProject {
  canonical: string
  name?: string | null
}

export interface ProjectMenuTarget {
  label: string
  directory: string
}

function isPathLike(value: string): boolean {
  return /[\\/]/.test(value) || /^[A-Za-z]:/.test(value)
}

function finalDirectoryName(directory: string): string {
  const segments = directory.split(/[\\/]+/).filter(Boolean)
  return segments.pop() || directory
}

export function buildProjectMenuTargets(
  projects: readonly KnownProject[],
  currentProject?: string,
): ProjectMenuTarget[] {
  return projects
    .filter((project) => project.canonical !== currentProject)
    .map((project) => {
      const name = project.name?.trim()
      const label =
        name && !isPathLike(name)
          ? name
          : finalDirectoryName(project.canonical)
      return {
        label,
        directory: project.canonical,
      }
    })
}
