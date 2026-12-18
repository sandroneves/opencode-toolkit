type ContractMethodDescriptor = {
  readonly input?: unknown
  readonly output?: unknown
}

type ContractDefinition = {
  readonly id: string
  readonly methods: Record<string, ContractMethodDescriptor>
  readonly events?: Record<string, unknown>
}

/**
 * Keep schema metadata available to callers without coupling contracts to a
 * GUI transport package. This describes data only; it does not implement IPC.
 */
export function defineContractDescriptor<const Definition extends ContractDefinition>(
  definition: Definition,
): { readonly id: Definition["id"]; readonly spec: Omit<Definition, "id"> } {
  const { id, ...spec } = definition
  return { id, spec }
}
