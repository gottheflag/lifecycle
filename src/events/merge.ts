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
 * Each list is already in that order, so this merges them two at a time,
 * instead of sorting. The result is a copy, so the lists may change while it
 * is walked.
 *
 * @internal
 */
export function mergeLists(lists: readonly ListenerList[]): ListenerEntry[] {
	let merged = mergeTwo(lists[ 0 ]!.entries, lists[ 1 ]!.entries);

	for (let index = 2; index < lists.length; index++) {
		merged = mergeTwo(merged, lists[ index ]!.entries);
	}

	return merged;
}

/**
 * Merges two lists in order with two cursors, leaving out inactive entries.
 * Usually one event and one pattern, or two patterns.
 */
function mergeTwo(
	a: readonly ListenerEntry[],
	b: readonly ListenerEntry[],
): ListenerEntry[] {
	const entries: ListenerEntry[] = [];

	let i = 0;
	let j = 0;

	while (i < a.length && j < b.length) {
		const left = a[ i ]!;
		const right = b[ j ]!;

		if (!left.active) {
			i++;
		} else if (!right.active) {
			j++;
		} else if (comesBefore(right, left)) {
			entries.push(right);
			j++;
		} else {
			entries.push(left);
			i++;
		}
	}

	// One side is used up: the rest of the other keeps its order.
	for (; i < a.length; i++) {
		if (a[ i ]!.active) {
			entries.push(a[ i ]!);
		}
	}

	for (; j < b.length; j++) {
		if (b[ j ]!.active) {
			entries.push(b[ j ]!);
		}
	}

	return entries;
}

/**
 * Whether `a` is called before `b`: a higher priority, or the same priority
 * and registered earlier.
 */
function comesBefore(a: ListenerEntry, b: ListenerEntry): boolean {
	return a.priority > b.priority || (a.priority === b.priority && a.order < b.order);
}
