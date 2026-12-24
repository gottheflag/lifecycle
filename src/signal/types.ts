/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The part of an `AbortSignal` a lifecycle needs: whether it already
 * aborted, and adding and removing an `"abort"` listener. Any
 * `AbortSignal` fits, from a browser, Node.js or another runtime, and so
 * does any object with these members.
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
