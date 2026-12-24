/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Cleanup } from "../types.js";
import type { LifecycleSignal } from "./types.js";

/**
 * Calls `onAbort` once when `signal` aborts.
 *
 * A signal that has already aborted never fires `"abort"` again, so
 * `onAbort` then runs at once and nothing is listened to. Otherwise the
 * returned cleanup stops listening: call it when the owner ends first, so
 * a long-lived signal does not keep the owner reachable.
 *
 * @returns The cleanup that stops listening, or `undefined` when the
 * signal had already aborted.
 *
 * @internal
 */
export function watchSignal(
	signal: LifecycleSignal,
	onAbort: () => void,
): Cleanup | undefined {
	if (signal.aborted) {
		onAbort();

		return undefined;
	}

	const listener = (): void => {
		onAbort();
	};

	signal.addEventListener(
		"abort",
		listener,
		{ once: true },
	);

	return () => {
		signal.removeEventListener(
			"abort",
			listener,
		);
	};
}
