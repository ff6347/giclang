// ABOUTME: Verifies chart aggregates and private-data exclusion using synthetic surveys.
// ABOUTME: Exercises the export command with real CSV files and publication snapshots.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { stringify } from "csv-stringify/sync";
import { summarizeSurvey } from "../chart-summary.ts";
import { questions } from "../questions.ts";

const columns = [
	"id",
	"submitted_on",
	"form_version",
	"consent",
	...questions.map((question) => question.id),
	"extra_private_field",
];
const survey = (rows: Record<string, string>[], fields = columns) =>
	stringify(rows, {
		header: true,
		columns: fields,
		record_delimiter: "windows",
	});
const unchecked = (group: "help" | "ai-use") =>
	Object.fromEntries(
		questions
			.filter(
				(question) => question.kind === "checkbox" && question.group === group,
			)
			.map((question) => [question.id, "0"]),
	);

const rows = [
	{
		id: "private-respondent-alpha",
		submitted_on: "private-submission-date",
		form_version: "private-version",
		consent: "1",
		a1_experience: "none",
		b1_variables: "4",
		...unchecked("help"),
		c1_tutor: "1",
		b3_simplicity_moment: 'private answer, with "quotes"\nand a line break',
		c4_ai_situation: "private AI story",
		d4_keep: "private suggestion to keep",
		d5_change: "private suggestion to change",
		extra_private_field: "private unknown field",
	},
	{
		id: "private-respondent-beta",
		a1_experience: "none",
		b1_variables: "0",
		...unchecked("help"),
		...unchecked("ai-use"),
		c5_hint: "1",
	},
	{ id: "private-respondent-gamma", consent: "1" },
];

test("counts coded options, opt-outs, and skips without counting empty records", () => {
	const result = summarizeSurvey(survey([...rows, {}, { id: "  " }]));
	assert.equal(result.responseCount, 3);
	assert.equal(result.feedbackCharts.length, 13);
	assert.ok(result.feedbackCharts.every((chart) => chart.total === 3));
	const chart = (id: string) =>
		result.feedbackCharts.find((chart) => chart.id === id)!;
	assert.deepEqual(chart("experience").items, [
		...["none", "little", "some", "regular"].map((column, index) => ({
			question: questions[0]!.label,
			label: questions[0]!.label,
			answer: questions[0]!.options[index]!.label,
			column,
			count: index === 0 ? 2 : 0,
		})),
		{
			question: questions[0]!.label,
			label: questions[0]!.label,
			answer: "Skipped",
			column: "skipped",
			count: 1,
		},
	]);
	assert.equal(chart("confidence").kind, "ratings");
	assert.deepEqual(
		chart("confidence")
			.items.filter((item) => item.label === "Variables")
			.map((item) => [item.column, item.count]),
		[
			["1", 0],
			["2", 0],
			["3", 0],
			["4", 1],
			["0", 1],
			["skipped", 1],
		],
	);
	assert.equal(chart("help-used").kind, "bars");
	assert.deepEqual(
		chart("help-used").items.map((item) => item.count),
		[1, 0, 0, 0, 0, 1],
	);
	assert.deepEqual(
		chart("ai-use").items.map((item) => item.count),
		[1, 0, 0, 0, 0, 0, 0, 2],
	);
});

test("exports only chart metadata and counts, never respondent fields or written answers", () => {
	const result = summarizeSurvey(survey(rows));
	assert.deepEqual(Object.keys(result).sort(), [
		"feedbackCharts",
		"responseCount",
	]);
	for (const chart of result.feedbackCharts) {
		assert.deepEqual(Object.keys(chart).sort(), [
			"description",
			"id",
			"items",
			"kind",
			"question",
			"title",
			"total",
		]);
		for (const item of chart.items) {
			assert.deepEqual(Object.keys(item).sort(), [
				"answer",
				"column",
				"count",
				"label",
				"question",
			]);
			assert.ok(Number.isInteger(item.count) && item.count >= 0);
		}
	}
	assert.doesNotMatch(JSON.stringify(result), /private-/u);
	assert.doesNotMatch(
		JSON.stringify(result),
		/private answer|private AI|private suggestion|private unknown/u,
	);
	const codedOnly = rows.map((row) =>
		Object.fromEntries(
			Object.entries(row).filter(
				([key]) =>
					key === "consent" ||
					questions.some(
						(question) => question.id === key && question.kind !== "text",
					),
			),
		),
	);
	assert.deepEqual(result, summarizeSurvey(survey(codedOnly)));
});

test("retains every chart and zero-count option for a header-only survey", () => {
	const result = summarizeSurvey(survey([]));
	assert.equal(result.responseCount, 0);
	assert.equal(result.feedbackCharts.length, 13);
	assert.ok(
		result.feedbackCharts.every(
			(chart) =>
				chart.total === 0 && chart.items.every((item) => item.count === 0),
		),
	);
});

test("counts every offered coded option without changing questionnaire wording", () => {
	for (const question of questions.filter(
		(question) => question.kind !== "text",
	)) {
		const result = summarizeSurvey(
			survey(
				question.options.map((option) => ({
					id: "synthetic",
					[question.id]: option.value,
				})),
			),
		);
		for (const option of question.options) {
			const item = result.feedbackCharts
				.flatMap((chart) => chart.items)
				.find(
					(item) =>
						item.question === question.label && item.column === option.value,
				);
			assert.ok(item, question.id);
			assert.equal(item.answer, option.label);
			assert.equal(item.count, 1);
		}
	}
});

test("rejects missing coded columns and unexpected codes without exposing answer values", () => {
	for (const question of questions.filter(
		(question) => question.kind !== "text",
	)) {
		assert.throws(
			() =>
				summarizeSurvey(
					survey(
						[],
						columns.filter((column) => column !== question.id),
					),
				),
			{ message: `Survey export is missing column: ${question.id}` },
		);
		assert.throws(
			() =>
				summarizeSurvey(survey([{ [question.id]: "private-invalid-answer" }])),
			{ message: `Survey export has an unexpected answer for: ${question.id}` },
		);
	}
});

test("export command writes a deterministic aggregate snapshot and preserves it on validation failure", (t) => {
	const directory = mkdtempSync(join(tmpdir(), "gic-chart-summary-"));
	t.after(() => rmSync(directory, { recursive: true, force: true }));
	const input = join(directory, "responses.csv");
	const output = join(directory, "charts.json");
	const run = (...args: string[]) =>
		spawnSync(
			process.execPath,
			[fileURLToPath(new URL("../export-charts.ts", import.meta.url)), ...args],
			{ encoding: "utf8" },
		);
	writeFileSync(input, survey(rows));
	const expected = `${JSON.stringify(summarizeSurvey(survey(rows)), null, "\t")}\n`;
	for (let attempt = 0; attempt < 2; attempt++) {
		const result = run(input, output);
		assert.equal(result.status, 0, result.stderr);
		assert.equal(result.stdout, "");
		assert.equal(result.stderr, "");
		assert.equal(readFileSync(output, "utf8"), expected);
	}
	writeFileSync(input, survey([{ a1_experience: "private-invalid-answer" }]));
	const invalid = run(input, output);
	assert.equal(invalid.status, 1);
	assert.equal(invalid.stdout, "");
	assert.match(
		invalid.stderr,
		/Survey export has an unexpected answer for: a1_experience/u,
	);
	assert.doesNotMatch(invalid.stderr, /private-invalid-answer/u);
	assert.equal(readFileSync(output, "utf8"), expected);
	const missingArgs = run();
	assert.equal(missingArgs.status, 1);
	assert.equal(missingArgs.stdout, "");
	assert.equal(
		missingArgs.stderr,
		"Usage: pnpm --filter @giclang/feedback export:charts <responses.csv> <charts.json>\n",
	);
});
