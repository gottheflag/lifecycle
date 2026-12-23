/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { throwCollectedErrors } from "../errors.js";
import type { Cleanup } from "../types.js";
import { Delivery } from "./emission.js";
import type { ListenOptions } from "./options.js";
import type { EventListener } from "./types.js";

type Entry = {
	readonly call: (payload: unknown, event: Delivery) => void;
	readonly priority: number;
	active: boolean;
};

type List = {
	entries: Entry[];
	/** Emissions walking `entries` right now. */
	walking: number;
	/** Removed entries still in `entries`. */
	removed: number;
};

/**
 * Listeners of each event, highest priority first.
 *
 * An emission walks the array it started with. A change during an
 * emission first copies the array, so listeners added meanwhile wait for
 * the next emission; removed ones are skipped by their `active` flag.
 * Removal only marks an entry, and the array is compacted once removed
 * entries are the majority, so adding and removing stay constant time
 * however many listeners an event has, and emitting copies nothing.
 *
 * @internal
 */
export class EventStore<TEvents extends object> {
	readonly #lists = new Map<keyof TEvents, List>();

	on<TKey extends keyof TEvents>(
		type: TKey,
		listener: EventListener<TEvents[ TKey ]>,
		options: ListenOptions = {},
	): Cleanup {
		const priority = readPriority(options);

		const entry: Entry = {
			call: listener as unknown as Entry[ "call" ],
			priority,
			active: true,
		};

		this.#add(type, entry);

		return () => {
			this.#remove(type, entry);
		};
	}

	once<TKey extends keyof TEvents>(
		type: TKey,
		listener: EventListener<TEvents[ TKey ]>,
		options: ListenOptions = {},
	): Cleanup {
		const priority = readPriority(options);

		const entry: Entry = {
			call: (payload, event) => {
				this.#remove(type, entry);

				(listener as unknown as Entry[ "call" ])(payload, event);
			},
			priority,
			active: true,
		};

		this.#add(type, entry);

		return () => {
			this.#remove(type, entry);
		};
	}

	/**
	 * Calls the listeners of `type` and returns `false` when one of them
	 * canceled the delivery.
	 */
	emit<TKey extends keyof TEvents>(
		type: TKey,
		payload: TEvents[ TKey ],
		withPayload: boolean,
	): boolean {
		const list = this.#lists.get(type);

		if (!list) {
			return true;
		}

		const entries = list.entries;
		const event = new Delivery();
		const errors: unknown[] = [];

		list.walking++;

		try {
			for (const entry of entries) {
				if (!entry.active) {
					continue;
				}

				try {
					if (withPayload) {
						entry.call(payload, event);
					} else {
						(entry.call as unknown as (event: Delivery) => void)(event);
					}
				} catch (error) {
					errors.push(error);
				}

				if (event.canceled) {
					break;
				}
			}
		} finally {
			if (list.entries === entries) {
				list.walking--;
			}

			event.end();
		}

		throwCollectedErrors(
			errors,
			`Errors occurred while emitting "${String(type)}".`,
		);

		return !event.canceled;
	}

	clear(type?: keyof TEvents): void {
		if (type !== undefined) {
			this.#drop(type);

			return;
		}

		for (const key of [ ...this.#lists.keys() ]) {
			this.#drop(key);
		}
	}

	#add(type: keyof TEvents, entry: Entry): void {
		let list = this.#lists.get(type);

		if (!list) {
			list = {
				entries: [],
				walking: 0,
				removed: 0,
			};

			this.#lists.set(type, list);
		}

		const entries = this.#writable(list);

		// After every listener of the same or a higher priority.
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

	#remove(type: keyof TEvents, entry: Entry): void {
		if (!entry.active) {
			return;
		}

		entry.active = false;

		const list = this.#lists.get(type);

		if (!list) {
			return;
		}

		list.removed++;

		if (list.removed === list.entries.length) {
			this.#lists.delete(type);

			return;
		}

		if (list.removed * 2 > list.entries.length) {
			list.entries = list.entries.filter((other) => other.active);
			list.walking = 0;
			list.removed = 0;
		}
	}

	#drop(type: keyof TEvents): void {
		const list = this.#lists.get(type);

		if (!list) {
			return;
		}

		for (const entry of list.entries) {
			entry.active = false;
		}

		this.#lists.delete(type);
	}

	/**
	 * The array of `list` that may be changed in place: a copy when an
	 * emission is walking the current one.
	 */
	#writable(list: List): Entry[] {
		if (list.walking > 0) {
			list.entries = list.entries.slice();
			list.walking = 0;
		}

		return list.entries;
	}
}

function readPriority(options: ListenOptions): number {
	const priority = options.priority ?? 0;

	if (!Number.isFinite(priority)) {
		throw new RangeError(`A listener's priority must be a finite number, not ${String(priority)}.`);
	}

	return priority;
}
