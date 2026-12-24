import {
	describe,
	expect,
	it,
} from "vitest";

import {
	AsyncLifecycle,
	Lifecycle,
} from "../src/index.js";

type Events = {
	"before:session:format": { lines: number };
	"after:session:format": { lines: number };
	"before:session:input": string;
	"before:editor:focus": void;
	"after:editor:focus": void;
	ready: void;
};

describe("listening to a pattern", () => {
	it("hears every event whose name starts with the pattern", () => {
		const lifecycle = new Lifecycle<Events>();
		const heard: string[] = [];

		lifecycle.on("before:*", (_payload, event) => {
			heard.push(String(event.type));
		});

		lifecycle.emit("before:session:format", { lines: 3 });
		lifecycle.emit("after:session:format", { lines: 3 });
		lifecycle.emit("before:session:input", "a");
		lifecycle.emit("before:editor:focus");
		lifecycle.emit("ready");

		expect(heard).toEqual([
			"before:session:format",
			"before:session:input",
			"before:editor:focus",
		]);
	});

	it("matches at every colon, and * matches everything", () => {
		const lifecycle = new Lifecycle<Events>();
		const heard: string[] = [];

		lifecycle.on("before:session:*", (_payload, event) => {
			heard.push(`session ${String(event.type)}`);
		});

		lifecycle.on("*", (_payload, event) => {
			heard.push(`all ${String(event.type)}`);
		});

		lifecycle.emit("before:session:input", "a");
		lifecycle.emit("before:editor:focus");
		lifecycle.emit("ready");

		expect(heard).toEqual([
			"session before:session:input",
			"all before:session:input",
			"all before:editor:focus",
			"all ready",
		]);
	});

	it("always passes a payload, undefined for void events", () => {
		const lifecycle = new Lifecycle<Events>();
		const payloads: unknown[] = [];

		lifecycle.on("before:*", (payload) => {
			payloads.push(payload);
		});

		lifecycle.emit("before:session:input", "typed");
		lifecycle.emit("before:editor:focus");

		expect(payloads).toEqual([
			"typed",
			undefined,
		]);
	});

	it("orders event and pattern listeners together by priority, then registration", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		lifecycle.on("before:session:format", () => {
			calls.push("own, 0");
		});

		lifecycle.on("before:*", () => {
			calls.push("before, 0");
		});

		lifecycle.on("*", () => {
			calls.push("all, 5");
		}, { priority: 5 });

		lifecycle.on("before:session:format", () => {
			calls.push("own, 5");
		}, { priority: 5 });

		lifecycle.on("before:session:*", () => {
			calls.push("session, -1");
		}, { priority: -1 });

		lifecycle.emit("before:session:format", { lines: 1 });

		expect(calls).toEqual([
			"all, 5",
			"own, 5",
			"own, 0",
			"before, 0",
			"session, -1",
		]);
	});

	it("lets a pattern's listener cancel the event", () => {
		const lifecycle = new Lifecycle<Events>();
		let formatted = false;

		lifecycle.on("before:*", (_payload, event) => {
			event.cancel();
		}, { priority: 1 });

		lifecycle.on("before:session:format", () => {
			formatted = true;
		});

		expect(lifecycle.emit("before:session:format", { lines: 1 })).toBe(false);
		expect(formatted).toBe(false);
		expect(lifecycle.emit("after:session:format", { lines: 1 })).toBe(true);
	});

	it("tells listeners of one event which event it is", () => {
		const lifecycle = new Lifecycle<Events>();
		let type: PropertyKey | undefined;

		lifecycle.on("ready", (event) => {
			type = event.type;
		});

		lifecycle.emit("ready");

		expect(type).toBe("ready");
	});

	it("removes a pattern's listener with its cleanup, with once, and with clear", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		const off = lifecycle.on("before:*", () => {
			calls.push("on");
		});

		lifecycle.once("before:*", () => {
			calls.push("once");
		});

		lifecycle.on("*", () => {
			calls.push("all");
		});

		lifecycle.emit("before:editor:focus");
		off();
		lifecycle.emit("before:editor:focus");
		lifecycle.clear("*");
		lifecycle.emit("before:editor:focus");

		expect(calls).toEqual([
			"on",
			"once",
			"all",
			"all",
		]);
	});

	it("keeps the listeners of matched events when a pattern is cleared", () => {
		const lifecycle = new Lifecycle<Events>();
		let own = 0;

		lifecycle.on("before:session:input", () => {
			own++;
		});

		lifecycle.on("before:*", () => { });
		lifecycle.clear("before:*");
		lifecycle.emit("before:session:input", "a");

		expect(own).toBe(1);
	});

	it("waits until the next emission for a pattern's listener added meanwhile", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		lifecycle.on("before:session:input", () => {
			calls.push("own");

			lifecycle.on("before:*", () => {
				calls.push("pattern");
			});
		});

		lifecycle.emit("before:session:input", "a");
		lifecycle.emit("before:session:input", "b");

		expect(calls.slice(0, 3)).toEqual([
			"own",
			"own",
			"pattern",
		]);
	});

	it("skips a listener removed by an earlier one in a merged emission", () => {
		const lifecycle = new Lifecycle<Events>();
		const calls: string[] = [];

		lifecycle.on("before:*", () => {
			calls.push("pattern");
			offOwn();
		}, { priority: 1 });

		const offOwn = lifecycle.on("before:session:input", () => {
			calls.push("own");
		});

		lifecycle.emit("before:session:input", "a");

		expect(calls).toEqual([
			"pattern",
		]);
	});

	it("stops hearing anything once the lifecycle is destroyed", () => {
		const lifecycle = new Lifecycle<Events>();
		let calls = 0;

		lifecycle.on("*", () => {
			calls++;
		});

		lifecycle.destroy();

		expect(lifecycle.emit("ready")).toBe(false);
		expect(calls).toBe(0);
	});

	it("works the same on AsyncLifecycle", async () => {
		const lifecycle = new AsyncLifecycle<Events>();
		const heard: PropertyKey[] = [];

		lifecycle.on("before:*", (_payload, event) => {
			heard.push(event.type);
		});

		lifecycle.emit("before:editor:focus");
		lifecycle.emit("after:editor:focus");

		await lifecycle.destroy();

		expect(heard).toEqual([
			"before:editor:focus",
		]);
	});

	it("matches a plain model through random listeners, patterns and emissions", () => {
		const names = [
			"before:session:format",
			"after:session:format",
			"before:session:input",
			"before:editor:focus",
			"after:editor:focus",
			"ready",
		] as const;
		const patterns = [
			"*",
			"before:*",
			"after:*",
			"before:session:*",
			"after:editor:*",
		] as const;

		for (const seed of [ 3, 11, 2026 ]) {
			let state = seed;

			const random = (limit: number): number => {
				state = (state * 1103515245 + 12345) % 2147483648;

				return state % limit;
			};

			type Model = {
				id: number;
				type: string;
				priority: number;
				off: () => void;
			};

			const lifecycle = new Lifecycle<Events>();
			let model: Model[] = [];
			let next = 0;
			let calls: number[] = [];

			const matches = (type: string, name: string): boolean => type === name
				|| type === "*"
				|| (type.endsWith(":*") && name.startsWith(type.slice(0, -1)));

			for (let step = 0; step < 300; step++) {
				const choice = random(4);

				if (choice <= 1) {
					const id = next++;
					const type = choice === 0
						? names[ random(names.length) ]!
						: patterns[ random(patterns.length) ]!;
					const priority = random(3) - 1;
					const listener = (): void => {
						calls.push(id);
					};

					const off = (lifecycle.on as (type: string, listener: () => void, options: { priority: number }) => () => void)(
						type,
						listener,
						{ priority },
					);

					model.push({ id, type, priority, off });
				} else if (choice === 2 && model.length) {
					const target = model[ random(model.length) ]!;

					target.off();
					model = model.filter((entry) => entry !== target);
				} else {
					const name = names[ random(names.length) ]!;
					const expected = model
						.filter((entry) => matches(entry.type, name))
						.sort((a, b) => b.priority - a.priority || a.id - b.id)
						.map((entry) => entry.id);

					calls = [];
					(lifecycle.emit as (type: string, payload?: unknown) => boolean)(name, {});

					expect(calls, `seed ${seed}, step ${step}, ${name}`).toEqual(expected);
				}
			}
		}
	});
});

describe("the pattern cache", () => {
	it("keeps delivering when far more names are emitted than it keeps", () => {
		const lifecycle = new Lifecycle<Record<string, number>>();
		let total = 0;

		lifecycle.on("*", (payload) => {
			total += payload;
		});

		lifecycle.on("file:*", (payload) => {
			total += payload;
		});

		for (let index = 0; index < 5000; index++) {
			lifecycle.emit(`file:${index}`, 1);
		}

		lifecycle.emit("file:0", 1);

		expect(total).toBe(10002);
	});
});
