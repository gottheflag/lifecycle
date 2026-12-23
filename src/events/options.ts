/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Options of `on()` and `once()`.
 */
export interface ListenOptions {
	/**
	 * Listeners with a higher priority are called first; listeners with the
	 * same priority are called in the order they were added. A finite
	 * number, `0` by default.
	 */
	priority?: number;
}
