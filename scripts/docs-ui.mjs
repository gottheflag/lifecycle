/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Copies the @gottheflag/ui styles the API reference links into docs/ui, so
 * the page works offline, from the published package and on GitHub Pages.
 *
 * The list comes from docs/index.html itself: every
 * `<link rel="stylesheet" href="./ui/<name>.css">` is a ui entry
 * (`index` is the root entry, any other name a component). Files in docs/ui
 * that the page no longer links are removed.
 *
 *   node scripts/docs-ui.mjs          copy
 *   node scripts/docs-ui.mjs --check  fail when docs/ui differs from the
 *                                     installed @gottheflag/ui
 */

import {
	mkdir,
	readdir,
	readFile,
	rm,
	writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
);
const docs = path.join(root, "docs");
const target = path.join(docs, "ui");
const check = process.argv.includes("--check");

const require = createRequire(path.join(root, "package.json"));

let manifest;

try {
	manifest = require.resolve("@gottheflag/ui/package.json");
} catch {
	fail("@gottheflag/ui is not installed. Run pnpm install.");
}

const ui = path.dirname(manifest);
const { version } = JSON.parse(await readFile(manifest, "utf8"));
const wanted = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"))
	.devDependencies?.[ "@gottheflag/ui" ];

if (wanted !== version) {
	fail(`package.json asks for @gottheflag/ui ${wanted}, but ${version} is installed. Run pnpm install.`);
}

const page = await readFile(path.join(docs, "index.html"), "utf8");
const names = [
	...page.matchAll(/<link\s+rel="stylesheet"\s+href="\.\/ui\/([a-z-]+)\.css">/g),
].map((match) => match[ 1 ]);

if (!names.length) {
	fail("docs/index.html links no ./ui/*.css file.");
}

const header = `/* @gottheflag/ui ${version} — copied by scripts/docs-ui.mjs; do not edit. */\n`;
const expected = new Map();

for (const name of new Set(names)) {
	const source = name === "index"
		? path.join(ui, "dist", "index.css")
		: path.join(ui, "dist", name, "index.css");

	let css;

	try {
		css = await readFile(source, "utf8");
	} catch {
		fail(`@gottheflag/ui ${version} has no "${name}" styles (${path.relative(root, source)}).`);
	}

	if (!css.trim()) {
		fail(`@gottheflag/ui ${version} ships an empty ${path.relative(ui, source)}.`);
	}

	expected.set(`${name}.css`, header + css);
}

const present = await readdir(target).catch(() => []);

if (check) {
	const problems = [];

	for (const [ file, css ] of expected) {
		const current = await readFile(path.join(target, file), "utf8").catch(() => undefined);

		// Git may check text out with CRLF line ends (Windows): compare the text, not the bytes.
		if (current?.replaceAll("\r\n", "\n") !== css.replaceAll("\r\n", "\n")) {
			problems.push(current === undefined ? `missing docs/ui/${file}` : `stale docs/ui/${file}`);
		}
	}

	for (const file of present) {
		if (!expected.has(file)) {
			problems.push(`docs/ui/${file} is not linked by docs/index.html`);
		}
	}

	if (problems.length) {
		fail(`${problems.join("\n")}\nRun pnpm docs:ui and commit docs/ui.`);
	}

	console.log(`docs/ui matches @gottheflag/ui ${version} (${expected.size} files).`);
} else {
	await mkdir(target, { recursive: true });

	for (const file of present) {
		if (!expected.has(file)) {
			await rm(path.join(target, file));
		}
	}

	for (const [ file, css ] of expected) {
		await writeFile(path.join(target, file), css);
	}

	console.log(`Copied ${expected.size} @gottheflag/ui ${version} files into docs/ui.`);
}

function fail(message) {
	console.error(message);
	process.exit(1);
}
