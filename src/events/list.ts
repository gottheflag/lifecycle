/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * A listener as the store calls it. Listeners of one event get the payload
 * only when the event has one; listeners of a pattern always get it.
 *
 * @internal
 */
export type Call = (...args: unknown[]) => void;

/**
 * One registered listener.
 *
 * @internal
 */
export interface ListenerEntry {
	readonly call: Call;
	readonly priority: number;
	/** Order of registration across every list of the store, to merge lists stably. */
	readonly order: number;
	/** Whether it listens to a pattern such as `"before:*"`. */
	readonly pattern: boolean;
	/** Turns `false` when removed; an emission skips inactive entries. */
	active: boolean;
}

/**
 * The listeners of one event or one pattern, highest priority first and
 * equal priorities in order of registration.
 *
 * @internal
 */
export interface ListenerList {
	entries: ListenerEntry[];
	/** Emissions walking `entries` right now. */
	walking: number;
	/** Removed entries still in `entries`. */
	removed: number;
}

/**
 * A list holding `first`. The array starts sized for one entry, because most
 * events have one or a few listeners.
 *
 * @internal
 */
export function createList(first: ListenerEntry): ListenerList {
	return {
		entries: [
			first,
		],
		walking: 0,
		removed: 0,
	};
}

/**
 * Inserts `entry` after every entry of the same or a higher priority, so
 * equal priorities keep their order of registration. Appending, the common
 * case, takes constant time.
 *
 * @internal
 */
export function insertEntry(list: ListenerList, entry: ListenerEntry): void {
	const entries = writableEntries(list);

	let index = entries.length;

	while (index > 0 && entries[ index - 1 ]!.priority < entry.priority) {
		index--;
	}

	if (index === entries.length) {
		entries.push(entry);
	} else {
		entries.splice(index, 0, entry);
	}
}

/**
 * Counts an entry of `list` as removed (its `active` flag is already
 * `false`) and compacts the array once removed entries are the majority, so
 * removing stays constant time on average.
 *
 * @returns `true` when the list is now empty and can be dropped.
 *
 * @internal
 */
export function forgetEntry(list: ListenerList): boolean {
	list.removed++;

	if (list.removed === list.entries.length) {
		return true;
	}

	if (list.removed * 2 > list.entries.length) {
		// A new array: an emission walking the old one is not disturbed.
		list.entries = list.entries.filter((entry) => entry.active);
		list.walking = 0;
		list.removed = 0;
	}

	return false;
}

/**
 * The array of `list` that may be changed in place. While an emission walks
 * the current array, this is a copy, so the emission is not disturbed:
 * listeners added meanwhile wait for the next one.
 *
 * @internal
 */
function writableEntries(list: ListenerList): ListenerEntry[] {
	if (list.walking > 0) {
		list.entries = list.entries.slice();
		list.walking = 0;
	}

	return list.entries;
}
