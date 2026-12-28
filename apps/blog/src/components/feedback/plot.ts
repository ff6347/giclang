// ABOUTME: Draws survey counts and shares with Observable Plot in the browser.
// ABOUTME: Shows rating distributions without treating opt-outs as numeric scores.

import * as Plot from "@observablehq/plot";
import type { FeedbackChart, FeedbackDatum } from "./model.ts";

export function renderChart(
	chart: FeedbackChart,
	width: number,
	percent: boolean,
) {
	const share = (datum: FeedbackDatum) =>
		chart.total ? (datum.count / chart.total) * 100 : 0;
	const value = (datum: FeedbackDatum) =>
		percent ? share(datum) : datum.count;
	const text = (datum: FeedbackDatum) =>
		percent ? `${share(datum).toFixed(0)}%` : String(datum.count);
	const title = (datum: FeedbackDatum) =>
		`${datum.question}\n${datum.answer}\n${datum.count} of ${chart.total} submissions (${share(datum).toFixed(1)}%)`;
	const common: Plot.PlotOptions = {
		width,
		style: {
			background: "transparent",
			fontFamily: "inherit",
			fontSize: "12px",
		},
		ariaLabel: chart.title,
		ariaDescription: `Counts from ${chart.total} submissions. Exact values and full question wording are available in the accompanying table.`,
	};
	const tip = { pathFilter: "none", fontSize: 12 };

	if (chart.kind === "ratings") {
		const rows = [...new Set(chart.items.map((datum) => datum.label))];
		const columns = [...new Set(chart.items.map((datum) => datum.column))];
		const labels = new Map(
			chart.items.map((datum) => [datum.column, datum.answer]),
		);
		const nonzero = chart.items.filter((datum) => datum.count > 0);
		return Plot.plot({
			...common,
			height: rows.length * 46 + 180,
			marginLeft: 168,
			marginRight: 90,
			marginTop: 150,
			marginBottom: 18,
			x: {
				type: "point",
				domain: columns,
				axis: "top",
				label: null,
				tickSize: 0,
				tickRotate: -45,
				tickFormat: (value) => labels.get(String(value)) ?? String(value),
			},
			y: { domain: rows, label: null, tickSize: 0 },
			r: {
				domain: [0, percent ? 100 : Math.max(1, chart.total)],
				range: [0, 19],
			},
			marks: [
				Plot.dot(chart.items, {
					x: "column",
					y: "label",
					r: 2,
					fill: "currentColor",
					fillOpacity: 0.15,
				}),
				Plot.dot(nonzero, {
					x: "column",
					y: "label",
					r: value,
					stroke: "currentColor",
					fill: "currentColor",
					fillOpacity: 0.08,
					title,
					tip,
				}),
				Plot.text(nonzero, { x: "column", y: "label", text, fontSize: 11 }),
			],
		});
	}

	const wrap = (label: string) =>
		label.replace(/(.{1,27})(?:\s+|$)/gu, "$1\n").trim();
	const rows = chart.items.map((datum) => datum.answer);
	const rowHeight =
		Math.max(...rows.map((row) => wrap(row).split("\n").length)) * 14 + 20;
	return Plot.plot({
		...common,
		height: rows.length * rowHeight + 70,
		marginLeft: 192,
		marginRight: 48,
		marginTop: 18,
		marginBottom: 48,
		x: {
			domain: [0, percent ? 100 : Math.max(1, chart.total)],
			label: percent ? "Share of all submissions (%)" : "Number of people",
			ticks: percent ? 5 : Math.max(1, chart.total),
			tickFormat: percent ? (value) => `${value}%` : "d",
			grid: true,
		},
		y: {
			domain: rows,
			label: null,
			tickSize: 0,
			tickFormat: (value) => wrap(String(value)),
		},
		marks: [
			Plot.barX(chart.items, {
				x: value,
				y: "answer",
				fill: "currentColor",
				fillOpacity: 0.7,
				insetTop: 8,
				insetBottom: 8,
				title,
				tip,
			}),
			Plot.ruleX([0]),
			Plot.text(chart.items, {
				x: value,
				y: "answer",
				text,
				textAnchor: "start",
				dx: 6,
			}),
		],
	});
}
