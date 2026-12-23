/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Emission } from "./types.js";

/**
 * The emission an `EventStore` hands its listeners. Only the store ends it.
 *
 * @internal
 */
export class Delivery implements Emission {
	#canceled = false;
	#open = true;

	get canceled(): boolean {
		return this.#canceled;
	}

	cancel(): void {
		if (!this.#open) {
			return;
		}

		this.#canceled = true;
	}

	end(): void {
		this.#open = false;
	}
}
