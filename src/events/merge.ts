/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
	ListenerEntry,
	ListenerList,
} from "./list.js";

/**
 * The active entries of several lists in one new array: highest priority
 * first, and equal priorities in order of registration across all of them.
 *
 * Each list is already in that order, so this merges them, taking the best
 * head each step, instead of sorting. The result is a copy, so the lists may
 * change while it is walked.
 *
 * @internal
 */
export function mergeLists(lists: readonly ListenerList[]): ListenerEntry[] {
	const heads = new Array<number>(lists.length).fill(0);
	const entries: ListenerEntry[] = [];

	for (;;) {
		let best = -1;
		let pick: ListenerEntry | undefined;

		for (let index = 0; index < lists.length; index++) {
			const list = lists[ index ]!.entries;

			let head = heads[ index ]!;

			while (head < list.length && !list[ head ]!.active) {
				head++;
			}

			heads[ index ] = head;

			const entry = list[ head ];

			if (entry && (!pick || comesBefore(entry, pick))) {
				pick = entry;
				best = index;
			}
		}

		if (!pick) {
			return entries;
		}

		entries.push(pick);
		heads[ best ]!++;
	}
}

/**
 * Whether `a` is called before `b`: a higher priority, or the same priority
 * and registered earlier.
 */
function comesBefore(a: ListenerEntry, b: ListenerEntry): boolean {
	return a.priority > b.priority || (a.priority === b.priority && a.order < b.order);
}
