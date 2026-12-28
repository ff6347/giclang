// ABOUTME: Exports public chart aggregates from a private survey CSV.
// ABOUTME: Writes only validated chart metadata, answer counts, and submission totals.

import { readFileSync, writeFileSync } from "node:fs";
import { summarizeSurvey } from "./chart-summary.ts";

const args = process.argv.slice(2);
if (args.length !== 2) {
	process.stderr.write(
		"Usage: pnpm --filter @giclang/feedback export:charts <responses.csv> <charts.json>\n",
	);
	process.exit(1);
}

const summary = summarizeSurvey(readFileSync(args[0]!, "utf8"));
writeFileSync(args[1]!, `${JSON.stringify(summary, null, "\t")}\n`);
