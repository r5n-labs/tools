import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bunPackageBuilder, resolveEntrypoints } from "./index";

describe("resolveEntrypoints", () => {
	test("supports a direct export", () => {
		expect(resolveEntrypoints("./src/index.ts")).toEqual(["./src/index.ts"]);
	});

	test("prefers Bun, import, then default conditions", () => {
		expect(
			resolveEntrypoints({
				".": { default: "./src/fallback.ts", import: "./src/import.ts" },
				"./bun": { bun: "./src/bun.ts", import: "./src/other.ts" },
				"./plain": "./src/plain.ts",
			}),
		).toEqual(["./src/import.ts", "./src/bun.ts", "./src/plain.ts"]);
	});

	test("ignores unsupported conditions", () => {
		expect(resolveEntrypoints({ ".": { require: "./src/cjs.ts" } })).toEqual(
			[],
		);
	});
});

describe("bunPackageBuilder type-check gate", () => {
	let originalCwd: string;
	let fixture: string;

	beforeEach(() => {
		originalCwd = process.cwd();
		fixture = mkdtempSync(join(tmpdir(), "r5n-builder-"));
		writeFileSync(join(fixture, "package.json"), JSON.stringify({ name: "builder-fixture" }));
		writeFileSync(join(fixture, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, types: [] } }));
		writeFileSync(join(fixture, "input.ts"), 'console.log("built");\n');
		process.chdir(fixture);
	});

	afterEach(() => {
		process.chdir(originalCwd);
		rmSync(fixture, { force: true, recursive: true });
	});

	test("builds a package that type-checks", async () => {
		await expect(bunPackageBuilder({ entrypoints: ["./input.ts"] })).resolves.toBe(true);
		expect(await Bun.file(join(fixture, "dist/input.js")).text()).toContain("built");
	});

	test("fails the build on type errors", async () => {
		writeFileSync(join(fixture, "broken.ts"), 'export const count: number = "one";\n');
		await expect(bunPackageBuilder({ entrypoints: ["./input.ts"] })).rejects.toThrow(
			"Type check failed for builder-fixture",
		);
	});

	test("skips the type check without a tsconfig.json", async () => {
		rmSync(join(fixture, "tsconfig.json"));
		writeFileSync(join(fixture, "broken.ts"), 'export const count: number = "one";\n');
		await expect(bunPackageBuilder({ entrypoints: ["./input.ts"] })).resolves.toBe(true);
	});

	test("runs the built-in checker even when the package has a check script", async () => {
		writeFileSync(
			join(fixture, "package.json"),
			JSON.stringify({ name: "builder-fixture", scripts: { check: "exit 1" } }),
		);
		await expect(bunPackageBuilder({ entrypoints: ["./input.ts"] })).resolves.toBe(true);
	});
});
