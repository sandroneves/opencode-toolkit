export interface KnownProject {
  canonical: string
  name?: string | null
}

export interface ProjectMenuTarget {
  label: string
  directory: string
}

export function buildProjectMenuTargets(
  projects: readonly KnownProject[],
  currentProject?: string,
): ProjectMenuTarget[] {
  return projects
    .filter((project) => project.canonical !== currentProject)
    .map((project) => ({
      label: project.name || project.canonical,
      directory: project.canonical,
    }))
}
