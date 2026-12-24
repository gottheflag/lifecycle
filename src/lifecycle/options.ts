/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { LifecycleSignal } from "../signal/types.js";

/**
 * Options of `new Lifecycle()`.
 */
export interface LifecycleOptions {
	/**
	 * Destroys the lifecycle when the signal aborts. A signal that has
	 * already aborted destroys it at once, inside the constructor.
	 */
	signal?: LifecycleSignal;
}
