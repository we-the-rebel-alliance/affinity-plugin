/**
 * Credential-bound persisted owner cache for `status` right after a restart or inside a fenced session.
 *
 * Each entry is stored under the alias alongside the host's active `integrationID` and `credentialID`. On read, an
 * entry is returned only when the alias is active and both IDs match byte for byte, so signing out, re-signing in, or
 * swapping accounts never surfaces a stale owner. `probe` and `events_list` still verify the live owner with Affinity
 * on every call.
 */
import type { AccountStorage } from "@we-the-rebel-alliance/plugin-contract/accounts"
import type { EventsOwner } from "@we-the-rebel-alliance/plugin-contract/events"

const STORAGE_KEY = "affinity:owners:v1"
const OWNER_PREFIX = "affinity:tenant:"
const ORG_PREFIX = "affinity:tenant:"
const LABEL_MAX = 200

/** Non-secret active credential binding for one account alias. */
export interface ActiveCredentialBinding {
  readonly integrationID: string
  readonly credentialID: string
}

/** Reader returning the alias's active non-secret credential binding, or undefined when disconnected or unknown. */
export type CredentialBindingReader = (alias: string) => Promise<ActiveCredentialBinding | undefined>

/** Revision snapshot captured before calling `get_current_user`. */
export type OwnerCapture = { readonly ok: true; readonly binding: ActiveCredentialBinding; readonly epoch: number } | { readonly ok: false }

interface StoredOwner {
  readonly integrationID: string
  readonly credentialID: string
  readonly owner: EventsOwner
}

/** Persisted credential-bound owner cache interface. */
export interface PersistedOwnerCache {
  begin(alias: string): Promise<OwnerCapture>
  record(alias: string, owner: EventsOwner, started: OwnerCapture): Promise<void>
  get(alias: string): Promise<EventsOwner | undefined>
  clear(alias: string): Promise<void>
}

const isSafeAlias = (alias: string): boolean => alias !== "__proto__" && alias !== "constructor" && alias !== "prototype"

function cleanLabel(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const text = value
    .replace(/\p{Cc}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
  if (text === "" || text.length > LABEL_MAX) return undefined
  return text
}

function validOwner(value: unknown): EventsOwner | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined
  const rec = value as { readonly id?: unknown; readonly label?: unknown; readonly orgs?: unknown }
  if (typeof rec.id !== "string" || !rec.id.startsWith(OWNER_PREFIX) || rec.id.length <= OWNER_PREFIX.length || rec.id.length > 512) return undefined
  const label = cleanLabel(rec.label)
  if (label === undefined) return undefined
  if (rec.orgs === undefined) return { id: rec.id, label }
  if (!Array.isArray(rec.orgs) || rec.orgs.length > 16) return undefined
  const orgs: { id: string; label: string }[] = []
  for (const org of rec.orgs) {
    if (typeof org !== "object" || org === null || Array.isArray(org)) return undefined
    const orgRec = org as { readonly id?: unknown; readonly label?: unknown }
    if (typeof orgRec.id !== "string" || !orgRec.id.startsWith(ORG_PREFIX) || orgRec.id.length <= ORG_PREFIX.length || orgRec.id.length > 256) return undefined
    const orgLabel = cleanLabel(orgRec.label)
    if (orgLabel === undefined) return undefined
    orgs.push({ id: orgRec.id, label: orgLabel })
  }
  return { id: rec.id, label, orgs }
}

function readMap(raw: unknown): Record<string, StoredOwner> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {}
  const out: Record<string, StoredOwner> = {}
  for (const [alias, entry] of Object.entries(raw)) {
    if (!isSafeAlias(alias)) continue
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue
    const rec = entry as { readonly integrationID?: unknown; readonly credentialID?: unknown; readonly owner?: unknown }
    if (typeof rec.integrationID !== "string" || rec.integrationID.trim() === "") continue
    if (typeof rec.credentialID !== "string" || rec.credentialID.trim() === "") continue
    const owner = validOwner(rec.owner)
    if (owner === undefined) continue
    out[alias] = { integrationID: rec.integrationID, credentialID: rec.credentialID, owner }
  }
  return out
}

const sameBinding = (a: ActiveCredentialBinding, b: ActiveCredentialBinding): boolean => a.integrationID === b.integrationID && a.credentialID === b.credentialID

/** Create a persisted owner cache bound strictly to each alias's active `(integrationID, credentialID)`. */
export function createPersistedOwners(storage: AccountStorage, readBinding: CredentialBindingReader): PersistedOwnerCache {
  let queue: Promise<void> = Promise.resolve()
  const epochs = new Map<string, number>()
  const epochOf = (alias: string): number => epochs.get(alias) ?? 0

  const serialize = (task: () => Promise<void>): Promise<void> => {
    const next = queue.then(task, task).catch(() => undefined)
    queue = next
    return next
  }

  const liveBinding = async (alias: string): Promise<ActiveCredentialBinding | undefined> => {
    try {
      const binding = await readBinding(alias)
      if (binding === undefined) return undefined
      if (typeof binding.integrationID !== "string" || binding.integrationID.trim() === "") return undefined
      if (typeof binding.credentialID !== "string" || binding.credentialID.trim() === "") return undefined
      return { integrationID: binding.integrationID, credentialID: binding.credentialID }
    } catch {
      return undefined
    }
  }

  const readStoredMap = async (): Promise<Record<string, StoredOwner> | undefined> => {
    try {
      return readMap(await storage.get(STORAGE_KEY))
    } catch {
      return undefined
    }
  }

  return {
    async begin(alias) {
      if (!isSafeAlias(alias)) return { ok: false }
      const epoch = epochOf(alias)
      const binding = await liveBinding(alias)
      if (binding === undefined || epochOf(alias) !== epoch) return { ok: false }
      return { ok: true, binding, epoch }
    },
    record(alias, owner, started) {
      if (!isSafeAlias(alias) || !started.ok) return Promise.resolve()
      const clean = validOwner(owner)
      if (clean === undefined) return Promise.resolve()
      return serialize(async () => {
        if (epochOf(alias) !== started.epoch) return
        const current = await liveBinding(alias)
        if (current === undefined || !sameBinding(current, started.binding) || epochOf(alias) !== started.epoch) return
        const map = await readStoredMap()
        if (map === undefined) return
        map[alias] = { integrationID: current.integrationID, credentialID: current.credentialID, owner: clean }
        await storage.set(STORAGE_KEY, map)
      })
    },
    async get(alias) {
      if (!isSafeAlias(alias)) return undefined
      const current = await liveBinding(alias)
      if (current === undefined) return undefined
      const map = await readStoredMap()
      if (map === undefined) return undefined
      const entry = Object.hasOwn(map, alias) ? map[alias] : undefined
      if (entry === undefined) return undefined
      return sameBinding(entry, current) ? entry.owner : undefined
    },
    clear(alias) {
      if (!isSafeAlias(alias)) return Promise.resolve()
      epochs.set(alias, epochOf(alias) + 1)
      return serialize(async () => {
        const map = await readStoredMap()
        if (map === undefined || !Object.hasOwn(map, alias)) return
        delete map[alias]
        await storage.set(STORAGE_KEY, map)
      })
    }
  }
}
