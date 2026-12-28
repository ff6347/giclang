// ABOUTME: Verifies the blog loads public chart data without the feedback application.
// ABOUTME: Exercises the results module in an isolated directory containing only blog files.

import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

test("loads chart results with only the blog's aggregate snapshot available", async (t) => {
	const directory = mkdtempSync(join(tmpdir(), "gic-blog-feedback-"));
	t.after(() => rmSync(directory, { recursive: true, force: true }));
	writeFileSync(join(directory, "package.json"), '{"type":"module"}');
	const components = join(directory, "apps/blog/src/components/feedback");
	mkdirSync(components, { recursive: true });
	for (const name of ["results.ts", "model.ts"]) {
		cpSync(
			new URL(`../components/feedback/${name}`, import.meta.url),
			join(components, name),
		);
	}
	cpSync(
		new URL("../data", import.meta.url),
		join(directory, "apps/blog/src/data"),
		{ recursive: true },
	);

	const { responseCount, feedbackCharts } = await import(
		pathToFileURL(join(components, "results.ts")).href
	);
	assert.ok(Number.isInteger(responseCount) && responseCount >= 0);
	assert.equal(feedbackCharts.length, 13);
	assert.deepEqual(
		feedbackCharts.map((chart: { id: string }) => chart.id),
		[
			"experience",
			"prior-ai",
			"ai-attitude",
			"confidence",
			"language",
			"help-used",
			"main-help",
			"help-experience",
			"ai-use",
			"ai-speed",
			"pace",
			"workshop",
			"continue",
		],
	);
	assert.ok(
		feedbackCharts.every(
			(chart: { total: number }) => chart.total === responseCount,
		),
	);
});
