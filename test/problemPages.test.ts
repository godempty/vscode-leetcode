import { CredentialCN, type JudgeResult, type LeetCodeAdvanced } from '@leetnotion/leetcode-api';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProblemPages, solutionAuthor, submissionResult } from '../src/request/problemPages';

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
	const avatar = 'https://assets.leetcode.com/users/example/avatar.png';
	const article = {
		title: 'A useful solution',
		content: 'Notes',
		canSee: true,
		author: { userName: 'Example', userAvatar: avatar },
	};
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
							author: article.author,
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
			{
				id: 14,
				title: article.title,
				author: 'Example',
				avatar,
				tags: ['C++'],
				votes: 5,
				views: 30,
			},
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

test('Chinese solutions use a separate anonymous client, translated tags and source-scoped IDs', async () => {
	const avatar = 'https://assets.leetcode.cn/users/demo/avatar.png';
	const node = {
		topicId: 'example-slug',
		title: '解題筆記',
		hitCount: 15,
		author: { userName: 'example', profile: { realName: '範例', userAvatar: avatar } },
		tags: [
			{ name: 'Array', nameTranslated: '数组' },
			{ name: 'C++', nameTranslated: '' },
		],
		reactions: [{ reactionType: 'UPVOTE', count: 7 }],
	};
	const article = { title: node.title, canSee: true, content: '公式 $a+b$', author: node.author };
	const cn = stub(
		{ ugcArticleSolutionArticles: { totalNum: 22, edges: [{ node }] } },
		{ ugcArticleSolutionArticle: article },
		{ ugcArticleSolutionArticles: { totalNum: 0, edges: [] } },
	);
	const global = stub(
		{ ugcArticleOfficialSolutionArticle: article },
		{ submissionList: { submissions: [], hasNext: false } },
	);
	const pages = new ProblemPages('two-sum', cn.api);
	const req = { page: 'solution' as const, source: 'cn' as const, id: node.topicId, requestId: 1 };
	await assert.rejects(pages.load(global.api, req), /Unknown solution/);
	assert.equal(cn.variables.length, 0);
	const result = await pages.load(global.api, {
		page: 'solutions',
		source: 'cn',
		requestId: 2,
		language: 'cpp',
		offset: 20,
		search: '前綴',
		recent: true,
	});
	assert.deepEqual(result, {
		items: [
			{
				id: node.topicId,
				title: node.title,
				author: '範例',
				avatar,
				views: 15,
				votes: 7,
				tags: ['数组', 'C++'],
			},
		],
		hasNext: true,
	});
	await assert.rejects(pages.load(global.api, { ...req, source: 'global' }), /Unknown solution/);
	assert.deepEqual(await pages.load(global.api, req), { article });
	assert.deepEqual(
		await pages.load(global.api, { page: 'solutions', source: 'cn', requestId: 3 }),
		{ items: [], hasNext: false },
	);
	assert.deepEqual(cn.variables, [
		{ slug: 'two-sum', offset: 20, tags: ['cpp'], search: '前綴', order: 'NEWEST_TO_OLDEST' },
		{ id: node.topicId },
		{ slug: 'two-sum', offset: 0, tags: [], search: '', order: undefined },
	]);
	assert.equal(global.variables.length, 0);
	await pages.load(global.api, { page: 'editorial', source: 'cn', requestId: 4 });
	await pages.load(global.api, { page: 'submissions', source: 'cn', requestId: 5 });
	assert.equal(global.variables.length, 2);
	assert.equal(cn.variables.length, 3);
});

test('unavailable Chinese solutions do not retry on the signed-in site', async () => {
	const cn = stub({ ugcArticleSolutionArticles: null });
	const global = stub();
	const pages = new ProblemPages('two-sum', cn.api);
	await assert.rejects(
		pages.load(global.api, { page: 'solutions', requestId: 1, source: 'cn' }),
		/Could not load solutions/,
	);
	assert.equal(global.variables.length, 0);
});

test('the reader can retry a failed anonymous connection to China', async (t) => {
	const init = t.mock.method(CredentialCN.prototype, 'init', async () => {
		throw new Error('Offline');
	});
	const global = stub();
	const pages = new ProblemPages('two-sum');
	const request = { page: 'solutions' as const, source: 'cn' as const, requestId: 1 };
	await assert.rejects(pages.load(global.api, request), /Offline/);
	await assert.rejects(pages.load(global.api, request), /Offline/);
	assert.equal(init.mock.callCount(), 2);
	assert.equal(global.variables.length, 0);
});

test('solution authors keep a readable name when their avatar is absent or untrusted', () => {
	for (const userAvatar of [
		null,
		'',
		'http://assets.leetcode.cn/icon.png',
		'https://assets.leetcode.com.example.org/icon.png',
		'data:text/plain,test',
	]) {
		assert.deepEqual(solutionAuthor({ userName: 'Example', userAvatar }), { author: 'Example' });
	}
	assert.deepEqual(
		solutionAuthor({ userName: 'example', profile: { realName: '範例', userAvatar: null } }),
		{ author: '範例' },
	);
	assert.deepEqual(solutionAuthor(null), { author: undefined });
});
