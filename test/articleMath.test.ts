import MarkdownIt from 'markdown-it';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { articleMath } from '../src/webview/articleMath';

const md = new MarkdownIt({ typographer: true }).use(articleMath);
const render = (source: string) => md.render(source, { article: true });

test('an equals sign in a multiline equation is preserved instead of becoming a heading', () => {
	const source = [
		'A sum',
		'$$',
		'\\text{total}',
		'=',
		'\\sum_{i=1}^n a_i',
		'$$',
		'',
		'A real heading',
		'===',
		'',
		'After',
	].join('\n');
	const html = render(source);
	assert.match(html, /<p>A sum<\/p>/);
	assert.ok(html.includes('<div class="tex">\\text{total}\n=\n\\sum_{i=1}^n a_i</div>'));
	assert.deepEqual(html.match(/<h1>.*<\/h1>/g), ['<h1>A real heading</h1>']);
	assert.match(html, /<p>After<\/p>/);
});

test('math survives Markdown formatting, nesting and both sites’ delimiters', () => {
	const html = render(
		[
			'- 中文 $x_i * y_j * z$ 和 \\(n \\le m\\)。',
			'',
			'  \\[',
			'  \\frac{a}{b}',
			'  \\]',
			'',
			'$$$n^2$$$ and $$O(n)$$',
			'',
			'$$$$$$x+y$$$$$$',
		].join('\n'),
	);
	for (const expr of ['x_i * y_j * z', 'n \\le m', 'n^2', 'O(n)']) {
		assert.ok(html.includes('<span class="tex">' + expr + '</span>'), html);
	}
	for (const expr of ['\\frac{a}{b}', 'x+y'])
		assert.ok(html.includes('<div class="tex">' + expr + '</div>'), html);
	assert.doesNotMatch(html, /<em>/);
});

test('code, dollars outside formulas and untrusted input keep their literal meaning', () => {
	const input = [
		'`$x$`',
		'',
		'```cpp',
		'auto s = "$y$";',
		'```',
		'',
		'Prices: $5 and $10.',
		'',
		'\\$escaped\\$',
		'',
		'$x < y <script>alert(1)</script>$',
		'',
		'$$',
		'unclosed',
		'',
		'# Still a heading',
	].join('\n');
	const html = render(input);
	assert.match(html, /<code>\$x\$<\/code>/);
	assert.ok(html.includes('&quot;$y$&quot;'));
	assert.ok(html.includes('Prices: $5 and $10.'));
	assert.ok(html.includes('$escaped$'));
	assert.equal(html.match(/class="tex"/g)?.length, 1);
	assert.ok(html.includes('&lt;script&gt;'));
	assert.doesNotMatch(html, /<script>/);
	assert.match(html, /<h1>Still a heading<\/h1>/);
	assert.doesNotMatch(md.render('$$x^2$$'), /class="tex"/);
});

test('standalone and adjacent double dollar expressions do not absorb each other', () => {
	const html = render('$$x$$ 和 $$y$$\n\n$$x+y$$');
	assert.ok(html.includes('<p><span class="tex">x</span> 和 <span class="tex">y</span></p>'));
	assert.ok(html.includes('<div class="tex">x+y</div>'));
});
