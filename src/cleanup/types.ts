/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One registered piece of cleanup work.
 *
 * `active` turns `false` the moment the entry is taken to run, or detached,
 * and never turns back. Every path that could run the work checks it first,
 * which is what makes each cleanup run at most once.
 *
 * @internal
 */
export interface CleanupEntry<TCleanup> {
	readonly cleanup: TCleanup;
	active: boolean;
	/**
	 * Whether the entry is still in the registry's array: `false` once
	 * `drain()` handed it to teardown, so taking it then does not count it as
	 * a removal from the array.
	 */
	listed: boolean;
}
