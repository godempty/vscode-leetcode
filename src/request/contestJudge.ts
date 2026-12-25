import type { JudgeCheckResponse, JudgeResult, LeetCodeAdvanced } from '@leetnotion/leetcode-api';
import { setTimeout as delay } from 'node:timers/promises';
import { Contest, ContestError, loadContest, verifyLiveProblem } from './contest';

interface Attempt {
	slug: string;
	lang: string;
	questionId: number;
	code: string;
	input?: string;
}

type ContestReply = Omit<Partial<JudgeCheckResponse>, 'submission_id'> & {
	submission_id?: string | number;
	interpret_id?: string;
	interpret_expected_id?: string;
};
type Request = (path: string, referer: string, body?: object) => Promise<ContestReply>;

export async function judgeContest(
	api: LeetCodeAdvanced,
	event: Contest,
	attempt: Attempt,
	request: Request,
): Promise<JudgeResult[]> {
	const { slug, questionId, lang, code, input } = attempt;
	const test = input !== undefined;
	const action = test ? 'interpret_solution' : 'submit';
	const referer = `/contest/${event.slug}/problems/${slug}/`;
	verifyLiveProblem(event, slug, questionId);
	// Recheck registration, timing and question ownership immediately before sending.
	const current = await loadContest(api, event.slug);
	verifyLiveProblem(current, slug, questionId);

	const path = `/contest/api/${event.slug}/problems/${slug}/${action}/`;
	let response: ContestReply;
	try {
		response = await request(path, referer, {
			lang,
			question_id: questionId,
			typed_code: code,
			...(test ? { data_input: input } : {}),
		});
	} catch {
		throw new ContestError(
			test
				? 'The contest run failed. Check your connection and registration.'
				: 'Contest submission status unknown. Check LeetCode before resubmitting. No retry was sent.',
		);
	}

	const id = test ? response?.interpret_id : response?.submission_id;
	if (!id)
		throw new ContestError(
			test
				? 'LeetCode did not return a run ID.'
				: 'No contest submission ID returned. Verify your entry before trying again.',
		);
	const ids = [id];
	if (test && response.interpret_expected_id) ids.push(response.interpret_expected_id);
	return Promise.all(
		ids.map(async (id) => {
			if (test ? !/^[\w-][\w.-]*$/.test(String(id)) : !/^[1-9]\d*$/.test(String(id)))
				throw new ContestError('Unexpected contest judge ID.');
			const deadline = Date.now() + 60000;
			while (Date.now() < deadline) {
				const result = await request(`/submissions/detail/${id}/check/`, referer).catch(
					() => undefined,
				);
				if (result?.state === 'SUCCESS' && result.status_msg)
					return verdict(result, test, String(id), lang);
				if (result?.state !== 'PENDING' && result?.state !== 'STARTED') break;
				await delay(1000);
			}
			throw new ContestError(
				`Could not confirm contest result ${id}. Check LeetCode before trying again.`,
			);
		}),
	);
}

function verdict(raw: ContestReply, test: boolean, id: string, lang: string): JudgeResult {
	const error = [raw.compile_error, raw.runtime_error, raw.syntax_error].filter(
		(s): s is string => !!s,
	);
	const passed = raw.total_correct ?? 0;
	const total = raw.total_testcases ?? 0;
	const output = test ? raw.code_output : raw.std_output;
	return {
		ok:
			raw.status_msg === 'Accepted' &&
			raw.run_success !== false &&
			passed === total &&
			!error.length,
		state: raw.status_msg || 'Error',
		lang: raw.lang || lang,
		runtime: raw.status_runtime || '',
		runtime_percentile: raw.runtime_percentile ?? '',
		memory: raw.status_memory || '',
		memory_percentile: raw.memory_percentile ?? '',
		testcase: raw.input || raw.last_testcase || '',
		passed,
		total,
		error,
		stdout: Array.isArray(output) ? output.join('\n') : output || '',
		answer: (test ? raw.code_answer : raw.code_output) ?? '',
		expected_answer: (test ? raw.expected_code_answer : raw.expected_output) ?? '',
		submission_id: test ? '' : id,
	};
}
