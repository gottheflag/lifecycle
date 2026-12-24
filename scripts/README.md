# Scripts

Node.js scripts used by `package.json`. They run as ES modules.

| Script | Run by | What it does |
| :-- | :-- | :-- |
| `write-cjs-package.mjs` | `pnpm build:types` | Writes `dist/cjs/package.json` with `"type": "commonjs"`. |
| `docs-ui.mjs` | `pnpm docs:ui`, `pnpm build` | Copies the `@gottheflag/ui` styles the API reference links into `docs/ui`. |
| `docs-ui.mjs --check` | `pnpm check:docs`, CI | Fails when `docs/ui` differs from the installed `@gottheflag/ui`. |
| `check-package.mjs` | `pnpm check:package`, CI | Packs the package, installs it in an ESM and a strict CommonJS project, typechecks and runs both. |
| `benchmark.mjs` | `pnpm bench` | Times the built package against Node.js `EventEmitter` and `EventTarget`, and prints the tables of the root README. |

## Why the CommonJS `package.json`

The package is `"type": "module"`, so Node.js and TypeScript treat every
`.d.ts` under it as an ES module. The CommonJS declarations live in
`dist/cjs/`, and the `package.json` there sets `"type": "commonjs"` for that
folder: Node.js uses the nearest `package.json` to decide how a file is
loaded, and TypeScript follows the same rule for declarations. Without it,
a CommonJS project would be told it imports an ES module.

```mermaid
flowchart LR
	esm["import (ESM)"] --> exports["package.json exports"]
	cjs["require (CommonJS)"] --> exports
	exports -- import --> js["dist/index.js + dist/index.d.ts"]
	exports -- require --> cj["dist/index.cjs + dist/cjs/index.d.ts"]
	cj --> marker["dist/cjs/package.json: type commonjs"]
```

## Why `check-package.mjs`

Tests run against `src/`. This script tests what users get: the packed
tarball, its `exports` map, both module formats, the declarations, the
`esnext.disposable` reference at the top of them, and the version in
`docs/index.html`.

## Why `benchmark.mjs` runs each case alone

V8 compiles hot functions using what it has seen so far. Cases measured one
after another in a single process change each other's results: the same
emit can read twice as slow after other cases ran. So the script starts a
fresh Node.js process per case, warms it up, and keeps the best of seven
rounds. Memory is the heap still used after forced garbage collection
(`--expose-gc`), divided by the number of objects kept alive.

The numbers depend on the machine and the Node.js version: compare rows of
one run, not runs of different machines.

## References

- [Node.js: determining the module system](https://nodejs.org/api/packages.html#determining-module-system)
- [Node.js: conditional exports](https://nodejs.org/api/packages.html#conditional-exports)
- [Node.js: `--expose-gc`](https://nodejs.org/api/cli.html#--expose-gc)
- [TypeScript: modules reference](https://www.typescriptlang.org/docs/handbook/modules/reference.html)
