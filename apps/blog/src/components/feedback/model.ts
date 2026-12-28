// ABOUTME: Describes aggregate workshop feedback for embeddable charts.
// ABOUTME: Keeps chart data independent of individual survey responses.

export interface FeedbackDatum {
	question: string;
	label: string;
	answer: string;
	column: string;
	count: number;
}

export interface FeedbackChart {
	id: string;
	title: string;
	question: string;
	description: string;
	kind: "bars" | "ratings";
	total: number;
	items: FeedbackDatum[];
}
