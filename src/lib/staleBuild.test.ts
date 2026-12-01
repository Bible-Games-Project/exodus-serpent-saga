import { test } from "node:test";
import assert from "node:assert/strict";
import { isStaleBuildError } from "./staleBuild";

test("recognises the browsers' errors for a missing code file of an older version", () => {
  assert.ok(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/shop-abc.js")));
  assert.ok(isStaleBuildError(new TypeError("Importing a module script failed.")));
  assert.ok(isStaleBuildError(new TypeError("error loading dynamically imported module: https://x/a.js")));
  assert.ok(isStaleBuildError(new Error("Unable to preload CSS for /assets/x.css")));
});

test("ordinary errors are not treated as a new version", () => {
  assert.equal(isStaleBuildError(new TypeError("Cannot read properties of undefined (reading 'x')")), false);
  assert.equal(isStaleBuildError(undefined), false);
});
