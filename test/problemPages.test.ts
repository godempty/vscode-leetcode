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
		detail: { ...item, ...detail, distribution: [] },
	});
	assert.deepEqual(variables, [
		{ slug: 'two-sum', offset: 0, lastKey: null },
		{ slug: 'two-sum', offset: 1, lastKey: 'next' },
		{ id: 54 },
	]);
	await assert.rejects(pages.load(api, request), /Could not load submission history/);
});

const runtimeDetails = {
	question: { questionId: '4212', titleSlug: 'toggle-light-bulbs' },
	runtimeDistribution: JSON.stringify({
		lang: 'cpp',
		distribution: [
			['3', 22.6739],
			['0', 4.0917],
			['1', 0.004],
			['-1', 5],
			['', 10],
			['1', 2],
			['bad', 4],
			['5', 0],
			['6', 102],
			null,
		],
	}),
};
const distribution = [
	{ runtime: 0, percent: 4.0917 },
	{ runtime: 1, percent: 0.004 },
	{ runtime: 3, percent: 22.6739 },
];

test('runtime samples use the internal question ID, server language and exact displayed runtime', async () => {
	const pages = new ProblemPages('toggle-light-bulbs');
	const item = { id: '49', lang: 'cpp', statusDisplay: 'Accepted', runtime: '3 ms' };
	const sample = { code: 'if (x < y) return x;', hasNext: true };
	const { api, variables } = stub(
		{ submissionList: { submissions: [item], hasNext: false } },
		{ submissionDetails: { ...runtimeDetails, code: 'my original submission' } },
		{ codeWithRuntime: sample },
		{ codeWithRuntime: null },
	);
	const request = {
		page: 'runtimeSample' as const,
		requestId: 3,
		id: '49',
		runtime: 0,
		language: 'java',
		source: 'cn' as const,
	};
	await pages.load(api, { page: 'submissions', requestId: 1 });
	await assert.rejects(pages.load(api, request), /Unknown runtime sample/);
	assert.deepEqual(await pages.load(api, { page: 'submission', id: '49', requestId: 2 }), {
		detail: { ...item, code: 'my original submission', distribution },
	});
	for (const invalid of [
		{ id: '51' },
		{ runtime: 2 },
		{ runtime: undefined },
		{ runtime: 0.5 },
		{ offset: 1 },
		{ offset: -1 },
		{ offset: 0.5 },
		{ offset: 2 ** 31 },
	]) {
		await assert.rejects(pages.load(api, { ...request, ...invalid }), /Unknown runtime sample/);
	}
	assert.deepEqual(await pages.load(api, request), { detail: { lang: 'cpp', ...sample } });
	assert.deepEqual(await pages.load(api, { ...request, offset: 1 }), {
		detail: { lang: 'cpp', code: '', hasNext: false },
	});
	assert.deepEqual(variables.slice(1), [
		{ id: 49 },
		{ questionId: 4212, lang: 'cpp', runtime: 0, skip: 0 },
		{ questionId: 4212, lang: 'cpp', runtime: 0, skip: 1 },
	]);
});

test('only the current accepted submission can fetch a chart without loading history', async () => {
	const pages = new ProblemPages('toggle-light-bulbs');
	const { api, variables } = stub(
		{ submissionDetails: runtimeDetails },
		{ codeWithRuntime: { code: 'sample', hasNext: false } },
	);
	const latest = { ok: true, submission_id: '92', lang: 'cpp' } as JudgeResult;
	const request = { page: 'runtime' as const, requestId: 1, id: '92' };
	await assert.rejects(pages.load(api, request), /Unknown submission/);
	await assert.rejects(pages.load(api, request, { ...latest, ok: false }), /Unknown submission/);
	await assert.rejects(pages.load(api, { ...request, id: '91' }, latest), /Unknown submission/);
	assert.deepEqual(await pages.load(api, request, latest), { distribution });
	assert.deepEqual(
		await pages.load(api, { ...request, page: 'runtimeSample', runtime: 3, offset: 0 }),
		{
			detail: { lang: 'cpp', code: 'sample', hasNext: false },
		},
	);
	assert.deepEqual(variables, [{ id: 92 }, { questionId: 4212, lang: 'cpp', runtime: 3, skip: 0 }]);
});

test('failed, missing, malformed or unrelated charts preserve the submission and block samples', async () => {
	const pages = new ProblemPages('toggle-light-bulbs');
	const cases = [
		{ statusDisplay: 'Wrong Answer', ...runtimeDetails },
		{ statusDisplay: 'Accepted', ...runtimeDetails, runtimeDistribution: null },
		{ statusDisplay: 'Accepted', ...runtimeDetails, runtimeDistribution: 'invalid' },
		{
			statusDisplay: 'Accepted',
			...runtimeDetails,
			question: { titleSlug: 'other', questionId: '5' },
		},
	];
	for (const { statusDisplay, ...details } of cases) {
		const item = { id: '19', lang: 'cpp', statusDisplay };
		const { api } = stub(
			{ submissionList: { submissions: [item] } },
			{ submissionDetails: { ...details, code: 'snapshot' } },
		);
		await pages.load(api, { page: 'submissions', requestId: 1 });
		assert.deepEqual(await pages.load(api, { page: 'submission', id: '19', requestId: 2 }), {
			detail: { ...item, code: 'snapshot', distribution: [] },
		});
		await assert.rejects(
			pages.load(api, { page: 'runtimeSample', runtime: 0, id: '19', requestId: 3 }),
			/Unknown runtime sample/,
		);
	}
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

test('Chinese statements use the anonymous site, preserve code and sanitize translated markup', async () => {
	const question = {
		titleSlug: 'two-sum',
		translatedTitle: '两数之和',
		translatedContent: [
			'<p>给定数组 <code>nums</code> 与 <code>"数组"</code>。</p>',
			'<p><strong class="example">示例 1：</strong></p>',
			'<div class="example-block"><p>输出：$x &lt; y$</p></div>',
			'<a href="command:bad">bad</a><script>bad()</script>',
			'<img src="https://assets.leetcode.cn/chart.png" onerror="bad()">',
			'<button data-command="submit">bad</button>',
		].join(''),
	};
	const cn = stub({ question });
	const global = stub();
	const pages = new ProblemPages('two-sum', cn.api);
	const { translation } = await pages.load(global.api, {
		page: 'translation',
		requestId: 1,
		source: 'global',
		id: 'other',
	});
	assert.equal(translation?.title, '兩數之和');
	assert.match(translation!.html, /陣列 <code>nums<\/code>/);
	assert.match(translation!.html, /<code>"数组"<\/code>/);
	assert.match(translation!.html, /class="example">範例 1：/);
	assert.match(translation!.html, /class="example-block".*輸出：\$x &lt; y\$/);
	assert.match(translation!.html, /https:\/\/assets\.leetcode\.cn\/chart.png/);
	assert.doesNotMatch(translation!.html, /onerror|<script|command:|<button|data-command/);
	assert.deepEqual(cn.variables, [{ slug: 'two-sum' }]);
	assert.equal(global.variables.length, 0);
});

test('missing, empty and mismatched translations never replace the original problem', async () => {
	const global = stub();
	const cn = stub(
		{ question: null },
		{ question: { titleSlug: 'two-sum', translatedContent: '  ' } },
		{ question: { titleSlug: 'other', translatedContent: '<p>Other problem</p>' } },
	);
	const pages = new ProblemPages('two-sum', cn.api);
	for (let requestId = 1; requestId <= 3; requestId++) {
		assert.deepEqual(await pages.load(global.api, { page: 'translation', requestId }), {
			translation: null,
		});
	}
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
