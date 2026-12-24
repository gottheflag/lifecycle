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
 * Entries live in a plain array. Taking one early only marks it and counts
 * it; the array is rebuilt without the marked entries once they are the
 * majority. So adding and taking stay constant time on average, without
 * searching the array, and an array costs far less memory than a `Set`.
 *
 * @internal
 */
export class CleanupRegistry<TCleanup> {
	/** Created by the first {@link add}, so an unused registry costs nothing. */
	#entries: CleanupEntry<TCleanup>[] | undefined;
	/** Entries in {@link #entries} that were taken or detached. */
	#removed = 0;

	/**
	 * Stores `cleanup` after every entry registered before it.
	 */
	add(cleanup: TCleanup): CleanupEntry<TCleanup> {
		const entry: CleanupEntry<TCleanup> = {
			cleanup,
			active: true,
			listed: true,
		};

		if (this.#entries) {
			this.#entries.push(entry);
		} else {
			// Sized for one: most lifecycles register only a few cleanups.
			this.#entries = [
				entry,
			];
		}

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

		if (entry.listed) {
			this.#forget();
		}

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
	 * Empties the registry and returns its active entries, last registered
	 * first: the order teardown runs them in.
	 *
	 * The entries stay active. Teardown still passes each one to
	 * {@link take}, so an entry that a cleanup before it ran early, or
	 * detached, is skipped instead of running twice.
	 */
	drain(): CleanupEntry<TCleanup>[] {
		const entries = this.#entries;

		this.#entries = undefined;
		this.#removed = 0;

		if (!entries) {
			return [];
		}

		const drained: CleanupEntry<TCleanup>[] = [];

		for (let index = entries.length - 1; index >= 0; index--) {
			const entry = entries[ index ]!;

			entry.listed = false;

			if (entry.active) {
				drained.push(entry);
			}
		}

		return drained;
	}

	/**
	 * Counts one entry of the array as removed, and rebuilds the array once
	 * removed entries are the majority.
	 */
	#forget(): void {
		const entries = this.#entries!;

		this.#removed++;

		if (this.#removed * 2 <= entries.length) {
			return;
		}

		const kept = entries.filter((entry) => entry.active);

		this.#entries = kept.length > 0
			? kept
			: undefined;
		this.#removed = 0;
	}
}
