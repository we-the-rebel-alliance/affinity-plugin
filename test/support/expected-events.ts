/**
 * Independent snapshots of the fixture's work event hashes used by the packed-host cursor proofs.
 */
import { deepFreeze } from "./expected-requests.ts"

export const EXPECTED_WORK_EVENT_HASHES = deepFreeze({
  "1100": "sha256:dd06f4cc7766fbf3d5e807af743433426c306d7176139544a0a7bbd6a9d8dc2e",
  "1101": "sha256:61e0a89edf8f9f891d84a3d2b1f7523e3f44e53e44d6305c21bd257281e1a26b"
})
