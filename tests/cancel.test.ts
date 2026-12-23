import {
	describe,
	expect,
	it,
} from "vitest";

import {
	AsyncLifecycle,
	Lifecycle,
	type Emission,
} from "../src/index.js";

type Events = {
	ready: void;
	save: string;
	maybe: string | undefined;
};

describe("canceling an event", () => {
	it("returns true when nobody listens or nobody cancels", () => {
		const lifecycle = new Lifecycle<Events>();

		expect(lifecycle.emit("save", "a.md")).toBe(true);

		lifecycle.on("save", () => { });

		expect(lifecycle.emit("save", "a.md")).toBe(true);
	});

	it("returns false and stops delivery when a listener cancels", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		lifecycle.on("save", (name) => {
			calls.push(`check ${name}`);
		}, { priority: 2 });

		lifecycle.on("save", (name, event) => {
			calls.push(`cancel ${name}`);
			event.cancel();
		}, { priority: 1 });

		lifecycle.on("save", (name) => {
			calls.push(`write ${name}`);
		});

		expect(lifecycle.emit("save", "a.md")).toBe(false);
		expect(calls).toEqual([
			"check a.md",
			"cancel a.md",
		]);
	});

	it("hands the emission first to listeners of void events", () => {
		const lifecycle = new Lifecycle<Events>();
		let seen: Emission | undefined;

		lifecycle.on("ready", (event) => {
			seen = event;
			event.cancel();
		});

		expect(lifecycle.emit("ready")).toBe(false);
		expect(seen?.canceled).toBe(true);
	});

	it("hands the emission after a payload that is undefined", () => {
		const lifecycle = new Lifecycle<Events>();
		const payloads: unknown[] = [];

		lifecycle.on("maybe", (value, event) => {
			payloads.push(value);
			event.cancel();
		});

		expect(lifecycle.emit("maybe", undefined)).toBe(false);
		expect(payloads).toEqual([
			undefined,
		]);
	});

	it("starts every emission uncanceled", () => {
		const lifecycle = new Lifecycle<Events>();
		let cancel = true;

		lifecycle.on("ready", (event) => {
			expect(event.canceled).toBe(false);

			if (cancel) {
				event.cancel();
			}
		});

		expect(lifecycle.emit("ready")).toBe(false);

		cancel = false;

		expect(lifecycle.emit("ready")).toBe(true);
	});

	it("ignores a cancel that comes after the delivery ended", () => {
		const lifecycle = new Lifecycle<Events>();
		let kept: Emission | undefined;

		lifecycle.on("ready", (event) => {
			kept = event;
		});

		expect(lifecycle.emit("ready")).toBe(true);

		kept?.cancel();

		expect(kept?.canceled).toBe(false);
		expect(lifecycle.emit("ready")).toBe(true);
	});

	it("keeps nested emissions apart", () => {
		const lifecycle = new Lifecycle<Events>();
		const results: boolean[] = [];

		lifecycle.on("save", (name, event) => {
			if (name === "outer") {
				results.push(lifecycle.emit("save", "inner"));

				return;
			}

			event.cancel();
		});

		results.push(lifecycle.emit("save", "outer"));

		expect(results).toEqual([
			false,
			true,
		]);
	});

	it("still throws the errors of listeners before a cancel", () => {
		const lifecycle = new Lifecycle<Events>();
		const failure = new Error("listener failed");
		let after = false;

		lifecycle.on("ready", () => {
			throw failure;
		}, { priority: 1 });

		lifecycle.on("ready", (event) => {
			event.cancel();
		});

		lifecycle.on("ready", () => {
			after = true;
		}, { priority: -1 });

		let thrown: unknown;

		try {
			lifecycle.emit("ready");
		} catch (error) {
			thrown = error;
		}

		expect(thrown).toBeInstanceOf(AggregateError);
		expect((thrown as AggregateError).errors).toEqual([
			failure,
		]);
		expect(after).toBe(false);
	});

	it("stops delivery when a listener cancels and then throws", () => {
		const lifecycle = new Lifecycle<Events>();
		let after = false;

		lifecycle.on("ready", (event) => {
			event.cancel();

			throw new Error("after cancel");
		});

		lifecycle.on("ready", () => {
			after = true;
		});

		expect(() => lifecycle.emit("ready")).toThrow(AggregateError);
		expect(after).toBe(false);
	});

	it("removes a once listener that cancels", () => {
		const lifecycle = new Lifecycle<Events>();
		let calls = 0;

		lifecycle.once("ready", (event) => {
			calls++;
			event.cancel();
		});

		expect(lifecycle.emit("ready")).toBe(false);
		expect(lifecycle.emit("ready")).toBe(true);
		expect(calls).toBe(1);
	});

	it("returns false once the lifecycle is destroyed", () => {
		const lifecycle = new Lifecycle<Events>();
		let calls = 0;

		lifecycle.on("ready", () => {
			calls++;
		});

		lifecycle.destroy();

		expect(lifecycle.emit("ready")).toBe(false);
		expect(calls).toBe(0);
	});

	it("works the same on AsyncLifecycle", async () => {
		const lifecycle = new AsyncLifecycle<Events>();

		lifecycle.on("save", (name, event) => {
			if (name.endsWith(".lock")) {
				event.cancel();
			}
		});

		expect(lifecycle.emit("save", "a.md")).toBe(true);
		expect(lifecycle.emit("save", "a.lock")).toBe(false);

		await lifecycle.destroy();

		expect(lifecycle.emit("save", "a.md")).toBe(false);
	});
});
