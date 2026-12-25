import type { JudgeResult } from '@leetnotion/leetcode-api';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exampleInputs, testResult } from '../src/webview/testCases';

const question = {
	categoryTitle: 'Algorithms',
	metaData: JSON.stringify({ params: [{ name: 'nums' }, { name: 'target' }] }),
	exampleTestcaseList: ['[2,7,11,15]\r\n9\r\n', '[3,2,4]\n6'],
};

test('examples retain exact values and group one line per parameter', () => {
	assert.deepEqual(exampleInputs(question), {
		names: ['nums', 'target'],
		input: '[2,7,11,15]\n9\n[3,2,4]\n6',
	});
	assert.deepEqual(exampleInputs({ ...question, exampleTestcaseList: [] }), {
		names: ['nums', 'target'],
		input: '',
	});
});

test('design problems, hidden driver inputs and incomplete metadata are handled safely', () => {
	assert.deepEqual(exampleInputs({ ...question, metaData: '{"systemdesign":true}' }).names, [
		'operations',
		'arguments',
	]);
	for (const metaData of ['{"params":[{"name":"head"}]}', 'bad JSON']) {
		assert.deepEqual(exampleInputs({ ...question, metaData }).names, ['Input 1', 'Input 2']);
	}
	assert.deepEqual(exampleInputs({ ...question, exampleTestcaseList: ['1', '2\n3'] }), {
		names: [],
		input: '1\n2\n3',
	});
	assert.deepEqual(exampleInputs({ ...question, categoryTitle: 'Database' }).names, []);
});

test('the optional second response is the reference answer, not another case', () => {
	const actual = {
		state: 'Accepted',
		ok: false,
		answer: ['[1,2]'],
		expected_answer: [],
	} as JudgeResult;
	const reference = { answer: ['[0,1]'] } as JudgeResult;
	const result = testResult([actual, reference]);
	assert.equal(result.state, 'Wrong Answer');
	assert.deepEqual(result.expected_answer, reference.answer);
	assert.deepEqual(result.answer, actual.answer);
	assert.equal(testResult([{ ...actual, ok: true }]).state, 'Accepted');
	assert.equal(testResult([{ ...actual, error: ['bad input'] }]).state, 'Error');
	assert.equal(testResult([{ ...actual, state: 'Compile Error' }]).state, 'Compile Error');
	assert.throws(() => testResult([]), /no result/);
});
