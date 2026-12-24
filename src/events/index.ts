/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Typed, synchronous events with priorities, canceling and patterns, shared
 * by both lifecycles. See README.md.
 */

export { Eventful } from "./eventful.js";
export type { ListenOptions } from "./options.js";
export type {
	Emission,
	EventArguments,
	EventListener,
	EventPattern,
	EventsMatching,
	PatternListener,
} from "./types.js";
