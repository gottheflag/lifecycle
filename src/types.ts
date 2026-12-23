/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Work that ends something synchronously. Returned by `defer()` and `on()`,
 * where calling it early runs it once and later calls do nothing.
 */
export type Cleanup = () => void;

/**
 * Work that ends something and may finish later.
 */
export type AsyncCleanup = () => void | PromiseLike<void>;

/**
 * A resource a `Lifecycle` can own: `destroy()` ends it synchronously.
 */
export interface Destroyable {
	destroy(): void;
}

/**
 * A resource an `AsyncLifecycle` can own: `destroy()` may finish later.
 */
export interface AsyncDestroyable {
	destroy(): void | PromiseLike<void>;
}

/**
 * The event map of a lifecycle that has no events.
 */
export type NoEvents = Record<never, never>;

/**
 * Resolves to `never` when a function returns a promise, so synchronous
 * APIs reject async callbacks at compile time.
 *
 * @internal
 */
export type RejectPromiseReturn<TFunction extends (...args: never[]) => unknown> =
	Extract<ReturnType<TFunction>, PromiseLike<unknown>> extends never
	? unknown
	: never;

/**
 * Resolves to `never` when a resource's `destroy()` returns a promise.
 *
 * @internal
 */
export type SyncDestroyable<TResource extends Destroyable> =
	Extract<ReturnType<TResource[ "destroy" ]>, PromiseLike<unknown>> extends never
	? TResource
	: never;
