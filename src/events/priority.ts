/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ListenOptions } from "./options.js";

/**
 * The priority a listener is registered with: `options.priority`, or `0`.
 *
 * @throws RangeError - When it is not a finite number (`NaN`, `Infinity`):
 * such a value has no place in an order.
 *
 * @internal
 */
export function readPriority(options: ListenOptions): number {
	const priority = options.priority ?? 0;

	if (!Number.isFinite(priority)) {
		throw new RangeError(`A listener's priority must be a finite number, not ${String(priority)}.`);
	}

	return priority;
}
