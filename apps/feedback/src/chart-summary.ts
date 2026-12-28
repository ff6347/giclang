// ABOUTME: Aggregates coded survey answers for public workshop charts.
// ABOUTME: Excludes respondent records, metadata, and written answers from the result.

import { csvParse } from "d3-dsv";
import { questions } from "./questions.ts";

const groups = [
	{
		id: "experience",
		title: "Programming experience before the workshop",
		ids: ["a1_experience"],
	},
	{
		id: "prior-ai",
		title: "AI coding experience before the workshop",
		ids: ["a2_vibecoding"],
	},
	{
		id: "ai-attitude",
		title: "Attitude towards AI for learning programming",
		ids: ["a3_ai_attitude"],
	},
	{
		id: "confidence",
		title: "Confidence in programming concepts",
		question:
			"Now, at the end of the workshop, how confident are you that you could use each of these in your own sketch without help?",
		ids: [
			"b1_variables",
			"b1_drawing",
			"b1_coordinates",
			"b1_arithmetic",
			"b1_conditionals",
			"b1_repeat",
			"b1_functions",
			"b1_random",
			"b1_debugging",
		],
		labels: [
			"Variables",
			"Drawing state",
			"Coordinates",
			"Arithmetic",
			"Conditionals",
			"Repetition",
			"Functions",
			"Randomness",
			"Debugging",
		],
	},
	{
		id: "language",
		title: "How GiC supported learning",
		question: "Think about the part of the workshop before AI was introduced.",
		ids: ["b2_focus", "b2_limits_blocked", "b2_code_image", "b2_errors"],
		labels: ["Focus", "Limits blocked ideas", "Code → image", "Error messages"],
	},
	{
		id: "help-used",
		title: "Sources of help used",
		question: "Which kinds of help did you use at all?",
		ids: ["c1_tutor", "c1_chat", "c1_agent", "c1_human", "c1_none"],
	},
	{
		id: "main-help",
		title: "Most-used source of help",
		ids: ["c2_main_help"],
	},
	{
		id: "help-experience",
		title: "Understanding and ownership when using help",
		question: "The following statements are about the help you chose in C2.",
		ids: [
			"c3_understand_why",
			"c3_own_thinking",
			"c3_accepted_unclear",
			"c3_explain_code",
			"c3_learned_more",
		],
		labels: [
			"Understood why",
			"Own thinking",
			"Accepted unclear advice",
			"Can explain code",
			"Learned more with AI",
		],
	},
	{
		id: "ai-use",
		title: "What people used AI for",
		question: "During this workshop, what did you use AI help for?",
		ids: [
			"c5_hint",
			"c5_understand",
			"c5_debug",
			"c5_generate",
			"c5_modify",
			"c5_explore",
			"c5_other",
		],
	},
	{
		id: "ai-speed",
		title: "Did AI help people progress faster?",
		ids: ["c6_ai_speed"],
		labels: ["Faster progress"],
	},
	{
		id: "pace",
		title: "Workshop pace",
		ids: ["d1_pace"],
	},
	{
		id: "workshop",
		title: "Workshop and tooling",
		ids: ["d2_explanations", "d2_practice_time", "d2_editor", "d2_docs"],
		labels: [
			"Clear explanations",
			"Enough practice time",
			"Editor reliability",
			"Docs and examples",
		],
	},
	{
		id: "continue",
		title: "Plans to continue programming",
		ids: ["d3_continue"],
	},
] satisfies {
	id: string;
	title: string;
	question?: string;
	ids: string[];
	labels?: string[];
}[];

export function summarizeSurvey(source: string) {
	const csv = csvParse(source);
	// Empty CSV records are not survey submissions.
	const responses = csv.filter((row) =>
		Object.values(row).some((value) => value?.trim()),
	);
	const responseCount = responses.length;
	const feedbackCharts = groups.map((group) => {
		const selected = group.ids.map((id) => {
			const question = questions.find((question) => question.id === id);
			if (!question || question.kind === "text")
				throw new Error(`Expected a coded survey question: ${id}`);
			if (!csv.columns.includes(id))
				throw new Error(`Survey export is missing column: ${id}`);
			const allowed = new Set([
				"",
				...question.options.map((option) => option.value),
			]);
			if (question.kind === "checkbox") allowed.add("0");
			if (responses.some((response) => !allowed.has(response[id] ?? "")))
				throw new Error(`Survey export has an unexpected answer for: ${id}`);
			return question;
		});
		const first = selected[0]!;
		const checkbox = first.kind === "checkbox";
		const ratings = first.kind === "rating";
		const items = selected.flatMap((question, index) => {
			const label = group.labels?.[index] ?? question.label;
			return [
				...question.options.map((option) => ({
					question: question.label,
					label,
					answer: option.label,
					column: option.value,
					count: responses.filter(
						(response) => response[question.id] === option.value,
					).length,
				})),
				...(checkbox
					? []
					: [
							{
								question: question.label,
								label,
								answer: "Skipped",
								column: "skipped",
								count: responses.filter((response) => !response[question.id])
									.length,
							},
						]),
			];
		});
		if (checkbox) {
			items.push({
				question: "No answer to this checkbox group",
				label: "Skipped group",
				answer: "Skipped group",
				column: "skipped",
				count: responses.filter((response) =>
					selected.every((question) => !response[question.id]),
				).length,
			});
		}
		return {
			id: group.id,
			title: group.title,
			question:
				group.question ?? selected.map((question) => question.label).join(" "),
			description: checkbox
				? "Multiple selections allowed: a person can appear in several bars. Unchecked boxes are not skipped answers."
				: "",
			kind: ratings ? ("ratings" as const) : ("bars" as const),
			total: responseCount,
			items,
		};
	});
	return { responseCount, feedbackCharts };
}
