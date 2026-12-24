# Scripts

Node.js scripts used by `package.json`. They run as ES modules.

| Script | Run by | What it does |
| :-- | :-- | :-- |
| `write-cjs-package.mjs` | `pnpm build:types` | Writes `dist/cjs/package.json` with `"type": "commonjs"`. |
| `docs-ui.mjs` | `pnpm docs:ui`, `pnpm build` | Copies the `@gottheflag/ui` styles the API reference links into `docs/ui`. |
| `docs-ui.mjs --check` | `pnpm check:docs`, CI | Fails when `docs/ui` differs from the installed `@gottheflag/ui`. |
| `check-package.mjs` | `pnpm check:package`, CI | Packs the package, installs it in an ESM and a strict CommonJS project, typechecks and runs both. |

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

## References

- [Node.js: determining the module system](https://nodejs.org/api/packages.html#determining-module-system)
- [Node.js: conditional exports](https://nodejs.org/api/packages.html#conditional-exports)
- [TypeScript: modules reference](https://www.typescriptlang.org/docs/handbook/modules/reference.html)
