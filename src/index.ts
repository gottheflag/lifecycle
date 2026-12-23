/// <reference lib="esnext.disposable" preserve="true" />

/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * lifecycle: lifetime, event, and resource management.
 *
 * A `Lifecycle` owns everything that exists for one lifetime (cleanup
 * work, resources, child lifecycles and typed events) and ends all of it
 * with one `destroy()`. `AsyncLifecycle` is the same with awaited teardown.
 *
 * @example
 * import { Lifecycle } from "@gottheflag/lifecycle";
 *
 * const panel = new Lifecycle<{ save: string }>();
 *
 * panel.on("save", (name, event) => {
 *   if (!name) event.cancel();
 * }, { priority: 10 });
 *
 * if (panel.emit("save", "notes.md")) {
 *   // nobody canceled: save the file
 * }
 *
 * panel.destroy(); // listeners, cleanups and children end together
 *
 * @module
 */

export { AsyncLifecycle } from "./async/index.js";
export { Lifecycle } from "./lifecycle/index.js";

export type {
	Emission,
	EventArguments,
	EventListener,
	ListenOptions,
} from "./events/index.js";
export type {
	LifecycleOptions,
	LifecycleSignal,
} from "./options.js";
export type {
	AsyncCleanup,
	AsyncDestroyable,
	Cleanup,
	Destroyable,
	NoEvents,
} from "./types.js";
