/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

// Measures the built package (dist/) against Node.js EventEmitter and
// EventTarget, and prints Markdown tables. Run with `pnpm bench` (it builds
// first). Each case runs in a fresh Node.js process, so one case's compiled
// code cannot speed up or slow down another's.

import { spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(import.meta.url);

const sink = {
	value: 0,
};

/**
 * Nanoseconds per call of `run`: the best of seven rounds, after a warm-up.
 */
function measure(run, iterations) {
	for (let index = 0; index < Math.min(iterations, 200_000); index++) {
		run(index);
	}

	let best = Infinity;

	for (let round = 0; round < 7; round++) {
		const start = process.hrtime.bigint();

		for (let index = 0; index < iterations; index++) {
			run(index);
		}

		const elapsed = Number(process.hrtime.bigint() - start);

		best = Math.min(best, elapsed / iterations);
	}

	return best;
}

/**
 * Bytes of heap each value made by `make` keeps alive.
 */
function retained(make) {
	const count = 100_000;
	const kept = [];

	globalThis.gc();
	globalThis.gc();

	const before = process.memoryUsage().heapUsed;

	for (let index = 0; index < count; index++) {
		kept.push(make());
	}

	globalThis.gc();
	globalThis.gc();

	const after = process.memoryUsage().heapUsed;

	sink.kept = kept;

	return (after - before) / count;
}

function listener(payload) {
	sink.value += payload;
}

/** Distinct functions: EventTarget ignores a repeated (type, callback). */
function listeners(count) {
	return Array.from({ length: count }, () => (payload) => {
		sink.value += payload;
	});
}

function domListeners(count) {
	return Array.from({ length: count }, () => (event) => {
		sink.value += event.detail;
	});
}

async function speedCases() {
	const { Lifecycle } = await import("../dist/index.js");

	const emitWith = (count) => {
		const lifecycle = new Lifecycle();

		for (const each of listeners(count)) {
			lifecycle.on("save", each);
		}

		return () => lifecycle.emit("save", 1);
	};

	const emitterWith = (count) => {
		const emitter = new EventEmitter();

		emitter.setMaxListeners(0);

		for (const each of listeners(count)) {
			emitter.on("save", each);
		}

		return () => emitter.emit("save", 1);
	};

	const targetWith = (count) => {
		const target = new EventTarget();

		for (const each of domListeners(count)) {
			target.addEventListener("save", each);
		}

		return () => target.dispatchEvent(new CustomEvent("save", { detail: 1 }));
	};

	const cases = {};

	for (const count of [ 0, 1, 10, 100 ]) {
		const iterations = count === 100 ? 300_000 : 2_000_000;

		cases[ `emit-${count}-lifecycle` ] = [ emitWith(count), iterations ];
		cases[ `emit-${count}-emitter` ] = [ emitterWith(count), iterations ];
		cases[ `emit-${count}-target` ] = [ targetWith(count), iterations / 4 ];
	}

	cases[ "pattern-lifecycle" ] = (() => {
		const lifecycle = new Lifecycle();

		for (const each of listeners(3)) {
			lifecycle.on("before:save", each);
		}

		lifecycle.on("before:*", listener);

		return [ () => lifecycle.emit("before:save", 1), 2_000_000 ];
	})();

	cases[ "cancel-lifecycle" ] = (() => {
		const lifecycle = new Lifecycle();

		lifecycle.on("save", (_payload, event) => {
			event.cancel();
		}, { priority: 1 });

		for (const each of listeners(9)) {
			lifecycle.on("save", each);
		}

		return [ () => lifecycle.emit("save", 1), 2_000_000 ];
	})();

	cases[ "subscribe-lifecycle" ] = (() => {
		const lifecycle = new Lifecycle();

		return [ () => lifecycle.on("save", listener)(), 2_000_000 ];
	})();

	cases[ "subscribe-emitter" ] = (() => {
		const emitter = new EventEmitter();

		return [ () => emitter.on("save", listener).off("save", listener), 2_000_000 ];
	})();

	cases[ "subscribe-target" ] = (() => {
		const target = new EventTarget();

		return [
			() => {
				target.addEventListener("save", listener);
				target.removeEventListener("save", listener);
			},
			1_000_000,
		];
	})();

	cases[ "lifetime-empty" ] = [ () => new Lifecycle().destroy(), 2_000_000 ];

	cases[ "lifetime-five" ] = [
		() => {
			const lifecycle = new Lifecycle();

			for (let index = 0; index < 5; index++) {
				lifecycle.defer(() => {
					sink.value++;
				});
			}

			lifecycle.destroy();
		},
		1_000_000,
	];

	cases[ "lifetime-child" ] = (() => {
		const root = new Lifecycle();

		return [ () => root.child().destroy(), 1_000_000 ];
	})();

	return cases;
}

async function memoryCases() {
	const { Lifecycle } = await import("../dist/index.js");

	return {
		"memory-empty-lifecycle": () => new Lifecycle(),
		"memory-empty-emitter": () => new EventEmitter(),
		"memory-empty-target": () => new EventTarget(),
		"memory-listener-lifecycle": () => {
			const lifecycle = new Lifecycle();

			lifecycle.on("save", listener);

			return lifecycle;
		},
		"memory-listener-emitter": () => new EventEmitter().on("save", listener),
		"memory-listener-target": () => {
			const target = new EventTarget();

			target.addEventListener("save", listener);

			return target;
		},
	};
}

/** Runs one case in this process and prints its number. */
async function runCase(name) {
	if (name.startsWith("memory-")) {
		const make = (await memoryCases())[ name ];

		console.log(retained(make));

		return;
	}

	const [ run, iterations ] = (await speedCases())[ name ];

	console.log(measure(run, iterations));
}

/** Runs `name` in a fresh process. */
function inFreshProcess(name) {
	const result = spawnSync(process.execPath, [
		"--expose-gc",
		script,
		name,
	], {
		encoding: "utf8",
	});

	if (result.status !== 0) {
		throw new Error(`${name} failed:\n${result.stderr}`);
	}

	return Number(result.stdout.trim());
}

const time = (nanoseconds) => nanoseconds < 1000
	? `${nanoseconds.toFixed(0)} ns`
	: `${(nanoseconds / 1000).toFixed(2)} µs`;

const bytes = (count) => `${Math.round(count)} B`;

function table(title, header, rows) {
	console.log(`\n${title}\n`);
	console.log(`| ${header.join(" | ")} |`);
	console.log(`| ${header.map((_, index) => index === 0 ? ":--" : "--:").join(" | ")} |`);

	for (const row of rows) {
		console.log(`| ${row.join(" | ")} |`);
	}
}

async function report() {
	console.log(`Node.js ${process.version}, ${process.platform} ${process.arch}`);

	const emits = [ 0, 1, 10, 100 ].map((count) => [
		`${count} listener${count === 1 ? "" : "s"}`,
		time(inFreshProcess(`emit-${count}-lifecycle`)),
		time(inFreshProcess(`emit-${count}-emitter`)),
		time(inFreshProcess(`emit-${count}-target`)),
	]);

	table(
		"One emit",
		[ "Listeners", "lifecycle", "EventEmitter", "EventTarget" ],
		emits,
	);

	table(
		"Subscribing and unsubscribing",
		[ "Case", "lifecycle", "EventEmitter", "EventTarget" ],
		[
			[
				"Add a listener, then remove it",
				time(inFreshProcess("subscribe-lifecycle")),
				time(inFreshProcess("subscribe-emitter")),
				time(inFreshProcess("subscribe-target")),
			],
		],
	);

	table(
		"Only in lifecycle",
		[ "Case", "Time" ],
		[
			[ "3 listeners and 1 matching pattern (`before:*`)", time(inFreshProcess("pattern-lifecycle")) ],
			[ "10 listeners, the first cancels", time(inFreshProcess("cancel-lifecycle")) ],
			[ "Create and destroy a lifecycle", time(inFreshProcess("lifetime-empty")) ],
			[ "Create, defer 5 cleanups, destroy", time(inFreshProcess("lifetime-five")) ],
			[ "Create a child, destroy it", time(inFreshProcess("lifetime-child")) ],
		],
	);

	table(
		"Memory kept per object",
		[ "Object", "lifecycle", "EventEmitter", "EventTarget" ],
		[
			[
				"Empty",
				bytes(inFreshProcess("memory-empty-lifecycle")),
				bytes(inFreshProcess("memory-empty-emitter")),
				bytes(inFreshProcess("memory-empty-target")),
			],
			[
				"With 1 listener",
				bytes(inFreshProcess("memory-listener-lifecycle")),
				bytes(inFreshProcess("memory-listener-emitter")),
				bytes(inFreshProcess("memory-listener-target")),
			],
		],
	);
}

const name = process.argv[ 2 ];

if (name) {
	await runCase(name);
} else {
	await report();
}
