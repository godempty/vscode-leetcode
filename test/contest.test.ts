import type { JudgeCheckResponse, LeetCodeAdvanced } from '@leetnotion/leetcode-api';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Contest, contestSchedule, liveQuestion, loadContest, phase } from '../src/request/contest';
import { judgeContest } from '../src/request/contestJudge';

const now = Math.floor(Date.now() / 1000);
const slot = { slug: 'example-problem', title: 'Example', questionId: '123', credit: 3 };
const event: Contest = {
	title: 'Weekly Contest 500',
	slug: 'weekly-contest-500',
	registered: true,
	startTime: now - 300,
	duration: 5400,
	live: true,
	questions: [slot],
};
const attempt = { slug: slot.slug, questionId: 123, lang: 'cpp', code: 'snapshot' };
const past = { ...event, startTime: now - 7200 };
const future = { ...event, startTime: now + 7200 };
function raw(c: Contest) {
	return {
		titleSlug: c.slug,
		title: c.title,
		startTime: c.startTime,
		duration: c.duration,
		userRegistered: c.registered,
		questions: c.questions.map((q) => ({ ...q, titleSlug: q.slug })),
	};
}
const api = (data: {
	contest?: Contest | null;
	allContests?: Contest[];
	contestQuestion?: unknown;
}) =>
	({
		graphql: async () => ({
			data: {
				...data,
				contest: data.contest && raw(data.contest),
				allContests: data.allContests?.map(raw),
			},
		}),
	}) as unknown as LeetCodeAdvanced;
const check: JudgeCheckResponse = {
	state: 'SUCCESS',
	status_msg: 'Accepted',
	run_success: true,
	total_correct: 3,
	total_testcases: 3,
};

test('contest windows include the start and exclude the end, including when restored from cache', async () => {
	assert.equal(phase(event, event.startTime - 1), 'Upcoming');
	assert.equal(phase(event, event.startTime), 'Live');
	assert.equal(phase(event, event.startTime + event.duration), 'Practice');
	const events = await contestSchedule(
		api({ allContests: [event, { ...event, slug: '../unsafe' }, past, future] }),
	);
	assert.deepEqual(
		events.map((e) => [e.slug, phase(e)]),
		[
			[event.slug, 'Live'],
			[past.slug, 'Practice'],
			[future.slug, 'Upcoming'],
		],
	);
	assert.equal((await loadContest(api({ contest: past }), event.slug)).live, false);
	await assert.rejects(loadContest(api({ contest: future }), event.slug), /has not started/);
	await assert.rejects(loadContest(api({ contest: event }), '..'), /Invalid contest/);
	await assert.rejects(
		loadContest(api({ contest: { ...event, questions: [] } }), event.slug),
		/not available/,
	);
});

test('live question must match the selected slot and be visible to the account', async () => {
	const q = { titleSlug: slot.slug, questionId: '123', content: '<p>Test</p>' };
	const session = api({ contestQuestion: { question: q } });
	assert.deepEqual(await liveQuestion(session, event, slot.slug, 123), q);
	await assert.rejects(liveQuestion(session, event, slot.slug, 124), /does not match/);
	await assert.rejects(
		liveQuestion(api({ contestQuestion: null }), event, slot.slug, 123),
		/did not release/,
	);
	await assert.rejects(
		liveQuestion(
			api({ contestQuestion: { question: { ...q, questionId: '124' } } }),
			event,
			slot.slug,
			123,
		),
		/did not release/,
	);
});

test('live attempts cannot use an unregistered, expired, upcoming or mismatched event', async () => {
	let posts = 0;
	for (const contest of [
		past,
		future,
		{ ...event, registered: false },
		{ ...event, slug: 'another' },
		{ ...event, questions: [{ ...slot, questionId: '124' }] },
		null,
	]) {
		await assert.rejects(
			judgeContest(api({ contest }), event, attempt, async () => {
				posts++;
				return check;
			}),
		);
	}
	assert.equal(posts, 0);
});

test('a live submit posts one snapshot to the contest and only polls its judge ID', async () => {
	const paths: string[] = [];
	const result = await judgeContest(
		api({ contest: event }),
		event,
		attempt,
		async (path, referer, body) => {
			paths.push(path);
			assert.equal(referer, '/contest/weekly-contest-500/problems/example-problem/');
			if (body) {
				assert.deepEqual(body, { lang: 'cpp', question_id: 123, typed_code: 'snapshot' });
				return { submission_id: 542 };
			}
			return { ...check, status_runtime: '3 ms', runtime_percentile: 25 };
		},
	);
	assert.deepEqual(paths, [
		'/contest/api/weekly-contest-500/problems/example-problem/submit/',
		'/submissions/detail/542/check/',
	]);
	assert.equal(result[0].ok, true);
	assert.equal(result[0].submission_id, '542');
	assert.equal(result[0].runtime, '3 ms');
});

test('contest run supports reference IDs and preserves all cases and compiler diagnostics', async () => {
	const ids = { interpret_id: 'runcode_1.23_X', interpret_expected_id: 'expected_1' } as const;
	const result = await judgeContest(
		api({ contest: event }),
		event,
		{ ...attempt, input: '6\n9' },
		async (path, _, body) => {
			if (body) {
				assert.match(path, /\/contest\/api\/.+\/interpret_solution\/$/);
				assert.deepEqual(body, {
					lang: 'cpp',
					question_id: 123,
					typed_code: 'snapshot',
					data_input: '6\n9',
				});
				return ids;
			}
			return path.includes('expected_1')
				? { ...check, code_answer: ['6', '9'] }
				: {
						...check,
						code_output: ['log'],
						status_msg: 'Compile Error',
						compile_error: 'Missing token',
					};
		},
	);
	assert.equal(result[0].ok, false);
	assert.deepEqual(result[0].error, ['Missing token']);
	assert.deepEqual(result[1].answer, ['6', '9']);
});

test('uncertain or malformed replies never retry a submission or switch to practice', async () => {
	for (const response of [
		undefined,
		{},
		{ submission_id: '../invalid' },
		{ submission_id: 'unexpected' },
	]) {
		let attempts = 0;
		await assert.rejects(
			judgeContest(api({ contest: event }), event, attempt, async () => {
				attempts++;
				if (!response) throw new Error('disconnect');
				return { state: 'PENDING', ...response };
			}),
		);
		assert.equal(attempts, 1);
	}
});

test('incomplete or interrupted judging never reports a verdict or repeats a live submission', async () => {
	for (const reply of [{ state: 'SUCCESS' }, undefined] as const) {
		let posts = 0;
		let checks = 0;
		await assert.rejects(
			judgeContest(api({ contest: event }), event, attempt, async (_path, _referer, body) => {
				if (body) {
					posts++;
					return { submission_id: 654 };
				}
				checks++;
				if (!reply) throw new Error('Offline');
				return reply;
			}),
			/Could not confirm contest result 654/,
		);
		assert.equal(posts, 1);
		assert.equal(checks, 1);
	}
});

test('a completed run with a wrong answer does not pass the testcase panel', async () => {
	const [result] = await judgeContest(
		api({ contest: event }),
		event,
		{ ...attempt, input: '1' },
		async (_path, _referer, body) =>
			body
				? { interpret_id: 'runcode_271' }
				: {
						...check,
						total_correct: 0,
						total_testcases: 1,
						code_answer: ['3'],
						expected_code_answer: ['2'],
					},
	);
	assert.equal(result.ok, false);
	assert.deepEqual(result.answer, ['3']);
	assert.deepEqual(result.expected_answer, ['2']);
});
