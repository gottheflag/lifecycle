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
 * How many event names keep their list of patterns. Past it the cache starts
 * over, which costs one `patternsOf()` per name until it fills again.
 */
const PATTERN_CACHE_LIMIT = 1024;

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
	// The lists, by event name or pattern. Most lifecycles listen to one
	// name, so the first list sits in two fields and the map is made only
	// for a second name: a `Map` is the largest part of a small store.
	#onlyType: PropertyKey | undefined;
	#onlyList: ListenerList | undefined;
	#lists: Map<PropertyKey, ListenerList> | undefined;
	/**
	 * The patterns of each name emitted while pattern listeners exist,
	 * created with the first of them. Capped at {@link PATTERN_CACHE_LIMIT}
	 * names, so names made on the fly (such as `file:${path}`) cannot grow
	 * it without end.
	 */
	#patternsOf: Map<string, readonly string[]> | undefined;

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
		const own = this.#list(type);
		const lists = this.#patternListeners > 0 && typeof type === "string"
			? this.#matchingLists(type, own)
			: undefined;

		if (!own && !lists) {
			return true;
		}

		// One list: walk it in place. Several: walk a merged copy.
		const single = !lists
			? own
			: lists.length === 1
				? lists[ 0 ]
				: undefined;

		const entries = single
			? single.entries
			: mergeLists(lists!);

		const event = new Delivery(type);

		// Made by the first error only: most deliveries have none.
		let errors: unknown[] | undefined;

		if (single) {
			single.walking++;
		}

		try {
			for (let index = 0; index < entries.length; index++) {
				const entry = entries[ index ]!;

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
					(errors ??= []).push(error);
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

		if (errors) {
			throwCollectedErrors(
				errors,
				`Errors occurred while emitting "${String(type)}".`,
			);
		}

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

		const types = this.#onlyList
			? [ this.#onlyType! ]
			: [];

		if (this.#lists) {
			types.push(...this.#lists.keys());
		}

		for (const key of types) {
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
	 * `own` (the list of `type` itself, if any) followed by the lists of the
	 * patterns that match `type` and have listeners, or `undefined` when no
	 * pattern does.
	 */
	#matchingLists(
		type: string,
		own: ListenerList | undefined,
	): ListenerList[] | undefined {
		const cache = this.#patternsOf ??= new Map();

		let patterns = cache.get(type);

		if (!patterns) {
			patterns = patternsOf(type);

			if (cache.size >= PATTERN_CACHE_LIMIT) {
				cache.clear();
			}

			cache.set(type, patterns);
		}

		let lists: ListenerList[] | undefined;

		for (const pattern of patterns) {
			const list = this.#list(pattern);

			if (!list) {
				continue;
			}

			if (lists) {
				lists.push(list);
			} else {
				lists = own
					? [
						own,
						list,
					]
					: [
						list,
					];
			}
		}

		return lists;
	}

	#list(type: PropertyKey): ListenerList | undefined {
		if (this.#onlyList && this.#onlyType === type) {
			return this.#onlyList;
		}

		return this.#lists?.get(type);
	}

	/** Stores the list of a name that has none. */
	#setList(type: PropertyKey, list: ListenerList): void {
		if (!this.#onlyList) {
			this.#onlyType = type;
			this.#onlyList = list;

			return;
		}

		(this.#lists ??= new Map()).set(type, list);
	}

	#deleteList(type: PropertyKey): void {
		if (this.#onlyList && this.#onlyType === type) {
			this.#onlyType = undefined;
			this.#onlyList = undefined;

			return;
		}

		this.#lists?.delete(type);
	}

	#add(type: PropertyKey, entry: ListenerEntry): void {
		if (entry.pattern) {
			this.#patternListeners++;
		}

		const list = this.#list(type);

		if (list) {
			insertEntry(list, entry);
		} else {
			this.#setList(type, createList(entry));
		}
	}

	#remove(type: PropertyKey, entry: ListenerEntry): void {
		if (!entry.active) {
			return;
		}

		this.#deactivate(entry);

		const list = this.#list(type);

		if (list && forgetEntry(list)) {
			this.#deleteList(type);
		}
	}

	#drop(type: PropertyKey): void {
		const list = this.#list(type);

		if (!list) {
			return;
		}

		for (const entry of list.entries) {
			if (entry.active) {
				this.#deactivate(entry);
			}
		}

		this.#deleteList(type);
	}

	#deactivate(entry: ListenerEntry): void {
		entry.active = false;

		if (entry.pattern) {
			this.#patternListeners--;
		}
	}
}
