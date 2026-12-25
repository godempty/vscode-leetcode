import assert from 'node:assert/strict';
import { test } from 'node:test';
import { globalState } from '../src/globalState';
import { defaultHeaders } from '../src/shared';
import {
	buildCodeTemplate,
	extractCode,
	infoFromFileName,
	legacySolutionInfo,
	rememberSolution,
	removeLeetCodeMarkers,
	solutionInfo,
} from '../src/utils/problemUtils';

const code = 'class Solution {\npublic:\n    bool isPalindrome(int x) { return x == 0; }\n};';
const problem = {
	codeSnippets: [{ lang: 'C++', langSlug: 'cpp', code }],
	content: '<p>Test n &lt; 10<sup>3</sup>.</p>',
};
const legacy = [
	'// @lc app=leetcode id=9 lang=cpp',
	'//',
	'// [9] Palindrome Number',
	'',
	'// @lc code=start',
	code,
	'// @lc code=end',
	'',
].join('\n');

test('C++ source keeps its preamble and contains only the solution by default', () => {
	const file = defaultHeaders.cpp + buildCodeTemplate(problem, 'cpp', false);
	assert.equal(file, '#include <bits/stdc++.h>\nusing namespace std;\n\n' + code + '\n');
	assert.equal(extractCode(file, defaultHeaders.cpp).trimEnd(), code);
	assert.equal(buildCodeTemplate(problem, 'cpp', true), '// Test n < 10^3.\n\n' + code + '\n');
	assert.throws(() => buildCodeTemplate(problem, 'java', false), /No java template/);
});

test('cleaning is idempotent and preserves user code, comments, headers and line endings', () => {
	const prefix = defaultHeaders.cpp + '// Keep my notes\n';
	const suffix = 'int main() { return 0; }\n';
	const before = (prefix + legacy + suffix).replace(/\n/g, '\r\n');
	const after = (prefix + code + '\n' + suffix).replace(/\n/g, '\r\n');
	assert.deepEqual(legacySolutionInfo(before), { id: '9', lang: 'cpp' });
	assert.equal(removeLeetCodeMarkers(before), after);
	assert.equal(removeLeetCodeMarkers(after), after);
	assert.equal(extractCode(before), code);
	assert.equal(extractCode(after, prefix, suffix).trimEnd(), code);
	assert.equal(
		extractCode('const text = "@lc code=start";\n// @lc code=end'),
		'const text = "@lc code=start";\n// @lc code=end',
	);
});

test('filenames identify portable solutions, Python defaults to Python 3', () => {
	assert.deepEqual(infoFromFileName('9.palindrome-number.cpp'), { id: '9', lang: 'cpp' });
	assert.deepEqual(infoFromFileName('9.palindrome-number.py'), { id: '9', lang: 'python3' });
	assert.equal(infoFromFileName('9.notes.md'), undefined);
	assert.equal(infoFromFileName('unrelated.cpp'), undefined);
});

test('a saved association supports custom paths and respects a legacy header', async (t) => {
	const store = new Map();
	t.mock.method(globalState, 'get', (key: string) => store.get(key));
	t.mock.method(globalState, 'update', async (key: string, data: unknown) => {
		store.set(key, data);
	});
	const info = { id: '12', lang: 'python' };
	await rememberSolution('custom.py', info);
	assert.deepEqual(solutionInfo('custom.py', 'pass'), info);
	assert.deepEqual(solutionInfo('custom.py', '# @lc app=leetcode id=1 lang=python3'), {
		id: '1',
		lang: 'python3',
	});
	assert.equal(solutionInfo('other.py', 'pass'), undefined);
});
