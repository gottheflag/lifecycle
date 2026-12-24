/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { throwCollectedErrors } from "../errors/index.js";
import type { Cleanup } from "../types.js";
import { Delivery } from "./emission.js";
import {
	createList,
	forgetEntry,
	insertEntry,
	type Call,
	type ListenerEntry,
	type ListenerList,
} from "./list.js";
import { mergeLists } from "./merge.js";
import type { ListenOptions } from "./options.js";
import {
	isPattern,
	patternsOf,
} from "./patterns.js";
import { readPriority } from "./priority.js";

/**
 * Every listener of one lifecycle, by event name or pattern, and the
 * delivery of events to them. Untyped: `Eventful` adds the types.
 *
 * - **One list per name.** Patterns (`"before:*"`) are kept in the same map
 *   under their own text.
 * - **Emitting copies nothing** when one list is involved: it walks the
 *   list's array in place. A change made meanwhile copies the array first
 *   (see `list.ts`), so the running emission is not disturbed.
 * - **Patterns cost nothing until used.** While no pattern has a listener,
 *   emitting looks up the event's own list only. Otherwise it also looks up
 *   the patterns that match the name (worked out once per name) and walks
 *   a merged copy of all of them.
 *
 * @internal
 */
export class EventStore {
	readonly #lists = new Map<PropertyKey, ListenerList>();
	readonly #patternsOf = new Map<string, readonly string[]>();

	/** Next registration number, shared by every list. */
	#order = 0;
	/** Active listeners of patterns, across every pattern. */
	#patternListeners = 0;

	/**
	 * Adds a listener of `type` (an event name or a pattern) and returns the
	 * cleanup that removes it.
	 */
	on(
		type: PropertyKey,
		listener: Call,
		options: ListenOptions = {},
	): Cleanup {
		const entry = this.#entry(type, listener, options);

		this.#add(type, entry);

		return () => {
			this.#remove(type, entry);
		};
	}

	/**
	 * Adds a listener that is removed just before its first call.
	 */
	once(
		type: PropertyKey,
		listener: Call,
		options: ListenOptions = {},
	): Cleanup {
		// The wrapper runs only after `entry` below is set,
		// so it may name it.
		const call: Call = (...args) => {
			this.#remove(type, entry);

			listener(...args);
		};

		const entry = this.#entry(type, call, options);

		this.#add(type, entry);

		return () => {
			this.#remove(type, entry);
		};
	}

	/**
	 * Calls the listeners of `type` and of the patterns that match it.
	 *
	 * @param withPayload - Whether `emit()` received a payload. Without one,
	 * listeners of the event itself receive the emission only.
	 * @returns `false` when a listener canceled the delivery.
	 * @throws AggregateError - With every error the listeners threw, after
	 * the delivery.
	 */
	emit(
		type: PropertyKey,
		payload: unknown,
		withPayload: boolean,
	): boolean {
		const own = this.#lists.get(type);
		const matching = this.#patternListeners > 0 && typeof type === "string"
			? this.#matchingLists(type)
			: undefined;

		if (!own && !matching) {
			return true;
		}

		// One list: walk it in place. Several: walk a merged copy.
		const single = !matching
			? own
			: !own && matching.length === 1
				? matching[ 0 ]
				: undefined;

		const entries = single
			? single.entries
			: mergeLists(own ? [ own, ...matching! ] : matching!);

		const event = new Delivery(type);
		const errors: unknown[] = [];

		if (single) {
			single.walking++;
		}

		try {
			for (const entry of entries) {
				if (!entry.active) {
					continue;
				}

				try {
					if (withPayload || entry.pattern) {
						entry.call(payload, event);
					} else {
						entry.call(event);
					}
				} catch (error) {
					errors.push(error);
				}

				if (event.canceled) {
					break;
				}
			}
		} finally {
			// A change during the walk replaced the array; the new one is not walked.
			if (single && single.entries === entries) {
				single.walking--;
			}

			event.end();
		}

		throwCollectedErrors(
			errors,
			`Errors occurred while emitting "${String(type)}".`,
		);

		return !event.canceled;
	}

	/**
	 * Removes every listener of `type`, or of every name and pattern.
	 */
	clear(type?: PropertyKey): void {
		if (type !== undefined) {
			this.#drop(type);

			return;
		}

		for (const key of [ ...this.#lists.keys() ]) {
			this.#drop(key);
		}
	}

	#entry(
		type: PropertyKey,
		call: Call,
		options: ListenOptions,
	): ListenerEntry {
		return {
			call,
			priority: readPriority(options),
			order: this.#order++,
			pattern: isPattern(type),
			active: true,
		};
	}

	/**
	 * The lists of the patterns that match `type` and have listeners, or
	 * `undefined` when none does.
	 */
	#matchingLists(type: string): ListenerList[] | undefined {
		let patterns = this.#patternsOf.get(type);

		if (!patterns) {
			patterns = patternsOf(type);
			this.#patternsOf.set(type, patterns);
		}

		let lists: ListenerList[] | undefined;

		for (const pattern of patterns) {
			const list = this.#lists.get(pattern);

			if (list) {
				(lists ??= []).push(list);
			}
		}

		return lists;
	}

	#add(type: PropertyKey, entry: ListenerEntry): void {
		let list = this.#lists.get(type);

		if (!list) {
			list = createList();
			this.#lists.set(type, list);
		}

		if (entry.pattern) {
			this.#patternListeners++;
		}

		insertEntry(list, entry);
	}

	#remove(type: PropertyKey, entry: ListenerEntry): void {
		if (!entry.active) {
			return;
		}

		this.#deactivate(entry);

		const list = this.#lists.get(type);

		if (list && forgetEntry(list)) {
			this.#lists.delete(type);
		}
	}

	#drop(type: PropertyKey): void {
		const list = this.#lists.get(type);

		if (!list) {
			return;
		}

		for (const entry of list.entries) {
			if (entry.active) {
				this.#deactivate(entry);
			}
		}

		this.#lists.delete(type);
	}

	#deactivate(entry: ListenerEntry): void {
		entry.active = false;

		if (entry.pattern) {
			this.#patternListeners--;
		}
	}
}
