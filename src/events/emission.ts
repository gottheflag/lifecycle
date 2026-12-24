/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Emission } from "./types.js";

/**
 * The emission the store hands to the listeners of one `emit()` call.
 *
 * Listeners can cancel it while the delivery runs. The store closes it with
 * {@link Delivery.end} when the delivery is over, so a listener that keeps
 * it and calls `cancel()` later changes nothing.
 *
 * @internal
 */
export class Delivery implements Emission {
	readonly type: PropertyKey;

	#canceled = false;
	#open = true;

	constructor(type: PropertyKey) {
		this.type = type;
	}

	get canceled(): boolean {
		return this.#canceled;
	}

	cancel(): void {
		if (!this.#open) {
			return;
		}

		this.#canceled = true;
	}

	/**
	 * Closes the emission: later calls to `cancel()` do nothing.
	 */
	end(): void {
		this.#open = false;
	}
}
