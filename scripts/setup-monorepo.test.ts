import { describe, expect, test } from "bun:test";
import { CI_WORKFLOW_CONTENT, LEFTHOOK_CONTENT, mergeArrayField, mergeWorkspaces, ROOT_SCRIPTS } from "./setup-monorepo";

describe("setup-monorepo merging", () => {
	test("adds unique values without replacing existing ones", () => {
		expect(
			mergeArrayField(["packages/*", "apps/*"], ["tools", "packages/*"]),
		).toEqual(["packages/*", "apps/*", "tools"]);
	});

	test("preserves object-form workspace configuration", () => {
		expect(
			mergeWorkspaces({ packages: ["apps/*"] }, ["packages/*", "tools"]),
		).toEqual({
			packages: ["apps/*", "packages/*", "tools"],
		});
	});
});

describe("setup-monorepo type-check wiring", () => {
	test("exposes the typecheck scripts the other R5N repositories use", () => {
		expect(Object.keys(ROOT_SCRIPTS)).toContain("typecheck");
		expect(Object.keys(ROOT_SCRIPTS)).toContain("typecheck:ci");
		expect(Object.keys(ROOT_SCRIPTS).filter((name) => name.includes("type-check"))).toEqual([]);
		expect(ROOT_SCRIPTS["typecheck:ci"]).toContain("--filter '*' typecheck");
	});

	test("runs the generated scripts from CI and the pre-commit hook without the old name", () => {
		for (const content of [CI_WORKFLOW_CONTENT, LEFTHOOK_CONTENT]) {
			expect(content).toContain("bun typecheck:ci");
			expect(content).not.toContain("type-check");
		}
	});
});
