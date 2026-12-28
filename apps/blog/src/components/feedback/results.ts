// ABOUTME: Loads the public aggregate snapshot for workshop feedback charts.
// ABOUTME: Keeps chart rendering independent of private survey files and questionnaire source.

import snapshot from "../../data/workshop-feedback.json" with { type: "json" };
import type { FeedbackChart } from "./model.ts";

export const responseCount = snapshot.responseCount;
export const feedbackCharts: FeedbackChart[] = snapshot.feedbackCharts.map(
	(chart) => {
		if (chart.kind !== "bars" && chart.kind !== "ratings") {
			throw new Error(`Unknown feedback chart kind: ${chart.kind}`);
		}
		return { ...chart, kind: chart.kind };
	},
);

export type ChartId = (typeof feedbackCharts)[number]["id"];
