/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The cleanup registry both lifecycles keep their work in: registration
 * order, run-at-most-once entries, and reverse order for teardown. See
 * README.md.
 *
 * @internal
 */

export { CleanupRegistry } from "./registry.js";
export type { CleanupEntry } from "./types.js";
