/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The part of an `AbortSignal` a lifecycle needs. Any `AbortSignal` fits.
 */
export interface LifecycleSignal {
	readonly aborted: boolean;

	addEventListener(
		type: "abort",
		listener: () => void,
		options?: {
			once?: boolean;
		},
	): void;

	removeEventListener(
		type: "abort",
		listener: () => void,
	): void;
}

/**
 * Options of `new Lifecycle()`.
 */
export interface LifecycleOptions {
	/**
	 * Destroys the lifecycle when the signal aborts. A signal that has
	 * already aborted destroys it at once.
	 */
	signal?: LifecycleSignal;
}
