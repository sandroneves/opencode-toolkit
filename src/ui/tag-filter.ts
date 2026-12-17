export const allTagsFilterOption = "all"

export const tagFilterOption = (tag: string) => tag ? `tag:${tag}` : allTagsFilterOption

export const tagFromFilterOption = (option: string) => option.startsWith("tag:") ? option.slice(4) : ""
