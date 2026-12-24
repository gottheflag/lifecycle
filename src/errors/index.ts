/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Error reporting shared by teardown and event delivery: every callback
 * runs, then their failures are thrown together. See README.md.
 *
 * @internal
 */

export { throwCollectedErrors } from "./collect.js";
