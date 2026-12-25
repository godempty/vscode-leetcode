import type { JudgeResult, QuestionDetailQuestion } from '@leetnotion/leetcode-api';

export function exampleInputs(
	question: Pick<QuestionDetailQuestion, 'exampleTestcaseList' | 'metaData' | 'categoryTitle'>,
) {
	const examples = (question.exampleTestcaseList || []).map((value) =>
		value.replace(/\r\n?/g, '\n').trim(),
	);
	const input = examples.join('\n');
	let names: string[] = [];
	if (question.categoryTitle !== 'Algorithms') {
		return { input, names };
	}
	try {
		const meta = JSON.parse(question.metaData);
		if (meta?.systemdesign) {
			names = ['operations', 'arguments'];
		} else if (Array.isArray(meta?.params)) {
			names = meta.params.map(
				(param: { name: string }, i: number) => param?.name || `Input ${i + 1}`,
			);
		}
	} catch {
		// Some problems supply examples without parameter metadata.
	}

	// The driver can take extra arguments, e.g. "pos" in Linked List Cycle.
	const size = examples[0]?.split('\n').length;
	if (size && examples.some((value) => value.split('\n').length !== size)) {
		names = [];
	} else if (size && size !== names.length) {
		names = Array.from({ length: size }, (_, i) => `Input ${i + 1}`);
	}
	return { input, names };
}

export function testResult([judge, reference]: JudgeResult[]) {
	if (!judge) {
		throw new Error('LeetCode returned no result. Try running again.');
	}
	// interpret_expected_id, when present, is a reference run, not the next case.
	const expected = judge.expected_answer?.length ? judge.expected_answer : reference?.answer || '';
	// LeetCode can return "Accepted" for a completed run with wrong answers.
	let state = judge.state;
	if (!state || state === 'Accepted') {
		state = judge.ok ? 'Accepted' : 'Wrong Answer';
		if (judge.error?.length) state = 'Error';
	}
	return { ...judge, state, expected_answer: expected };
}
