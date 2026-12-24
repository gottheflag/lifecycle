/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CleanupEntry } from "./types.js";

/**
 * The cleanup work of one lifecycle, in order of registration.
 *
 * It stores work and hands it out; running it is the lifecycle's job, so the
 * same registry serves `Lifecycle` (calls the work) and `AsyncLifecycle`
 * (awaits it). Each entry is handed out at most once: by {@link take} when
 * it runs early or during teardown, or never, after {@link detach}.
 *
 * A `Set` iterates in insertion order and adds and deletes in sublinear
 * time on average (a hash table in engines), so running one cleanup early
 * never walks the others.
 *
 * @internal
 */
export class CleanupRegistry<TCleanup> {
	readonly #entries = new Set<CleanupEntry<TCleanup>>();

	/**
	 * Stores `cleanup` after every entry registered before it.
	 */
	add(cleanup: TCleanup): CleanupEntry<TCleanup> {
		const entry: CleanupEntry<TCleanup> = {
			cleanup,
			active: true,
		};

		this.#entries.add(entry);

		return entry;
	}

	/**
	 * Hands out the work of `entry` to run now, and forgets it. Returns
	 * nothing when the entry already ran or was detached.
	 */
	take(entry: CleanupEntry<TCleanup>): TCleanup | undefined {
		if (!entry.active) {
			return undefined;
		}

		entry.active = false;
		this.#entries.delete(entry);

		return entry.cleanup;
	}

	/**
	 * Forgets `entry` without running it: used when what it would end has
	 * already ended on its own, such as a child lifecycle destroyed first.
	 */
	detach(entry: CleanupEntry<TCleanup>): void {
		this.take(entry);
	}

	/**
	 * Empties the registry and returns its entries, last registered first:
	 * the order teardown runs them in.
	 *
	 * The entries stay active. Teardown still passes each one to
	 * {@link take}, so an entry that a cleanup before it ran early, or
	 * detached, is skipped instead of running twice.
	 */
	drain(): CleanupEntry<TCleanup>[] {
		const entries = [
			...this.#entries,
		].reverse();

		this.#entries.clear();

		return entries;
	}
}
