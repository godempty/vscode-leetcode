import type { JudgeResult, LeetCodeAdvanced } from '@leetnotion/leetcode-api';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProblemPages, submissionResult } from '../src/request/problemPages';

function stub(...responses: object[]) {
	const variables: Record<string, unknown>[] = [];
	const api = {
		graphql: async (input: { variables: Record<string, unknown> }) => {
			variables.push(input.variables);
			return { data: responses.shift() };
		},
	} as unknown as LeetCodeAdvanced;
	return { api, variables };
}

test('solution filters and article access are scoped to this problem', async () => {
	const pages = new ProblemPages('two-sum');
	const article = { title: 'A useful solution', content: 'Notes', canSee: true };
	const { api, variables } = stub(
		{
			ugcArticleSolutionArticles: {
				totalNum: 2,
				edges: [
					{
						node: {
							title: article.title,
							topicId: 14,
							hitCount: 30,
							author: { userName: 'Example' },
							tags: [{ name: 'C++' }],
							reactions: [{ reactionType: 'UPVOTE', count: 5 }],
						},
					},
				],
			},
		},
		{ ugcArticleSolutionArticle: article },
	);
	const request = { page: 'solution' as const, requestId: 1, id: '14' };
	await assert.rejects(pages.load(api, request), /Unknown solution/);
	const list = await pages.load(api, {
		page: 'solutions',
		requestId: 2,
		language: 'cpp',
		search: 'map',
		recent: true,
	});
	assert.deepEqual(variables[0], {
		slug: 'two-sum',
		tags: ['cpp'],
		search: 'map',
		order: 'MOST_RECENT',
		offset: 0,
	});
	assert.deepEqual(list, {
		items: [
			{ id: 14, title: article.title, author: 'Example', tags: ['C++'], votes: 5, views: 30 },
		],
		hasNext: true,
	});
	assert.deepEqual(await pages.load(api, request), { article });
	assert.deepEqual(variables[1], { id: '14' });
	await assert.rejects(new ProblemPages('another-problem').load(api, request), /Unknown solution/);
});

test('submission history keeps cursors and restricts details to listed IDs', async () => {
	const pages = new ProblemPages('two-sum');
	const item = {
		id: '54',
		lang: 'cpp',
		statusDisplay: 'Accepted',
		timestamp: 123,
		runtime: '4 ms',
		memory: '20 MB',
	};
	const detail = { code: 'class Solution {};', totalTestcases: 50, totalCorrect: 50 };
	const { api, variables } = stub(
		{ submissionList: { submissions: [item], hasNext: true, lastKey: 'next' } },
		{ submissionList: { submissions: [], hasNext: true } },
		{ submissionDetails: detail },
		{ submissionList: null },
	);
	const request = { page: 'submissions' as const, requestId: 1 };
	assert.deepEqual(await pages.load(api, request), { items: [item], hasNext: true });
	assert.deepEqual(await pages.load(api, { ...request, offset: 1 }), { items: [], hasNext: false });
	const lookup = { page: 'submission' as const, requestId: 2 };
	await assert.rejects(pages.load(api, { ...lookup, id: '55' }), /Unknown submission/);
	assert.deepEqual(await pages.load(api, { ...lookup, id: '54' }), {
		detail: { ...item, ...detail },
	});
	assert.deepEqual(variables, [
		{ slug: 'two-sum', offset: 0, lastKey: null },
		{ slug: 'two-sum', offset: 1, lastKey: 'next' },
		{ id: 54 },
	]);
	await assert.rejects(pages.load(api, request), /Could not load submission history/);
});

test('the latest submission keeps the exact submitted snapshot and runtime errors', () => {
	const result = {
		submission_id: '285',
		state: 'Runtime Error',
		ok: false,
		passed: 5,
		total: 12,
		error: ['overflow'],
		testcase: '[2,3]',
		answer: '',
		expected_answer: '5',
	} as JudgeResult;
	const detail = submissionResult(result, 'snapshot');
	assert.equal(detail.code, 'snapshot');
	assert.equal(detail.totalCorrect, 5);
	assert.equal(detail.totalTestcases, 12);
	assert.equal(detail.statusDisplay, 'Runtime Error');
	assert.equal(detail.compileError, undefined);
	assert.deepEqual(detail.runtimeError, ['overflow']);
	assert.equal(
		submissionResult({ ...result, state: 'Accepted', ok: false, error: [] }, '').statusDisplay,
		'Wrong Answer',
	);
	assert.equal(
		submissionResult({ ...result, state: 'Accepted', ok: true, error: [] }, '').statusDisplay,
		'Accepted',
	);
});
