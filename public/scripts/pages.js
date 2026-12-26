function element(tag, className, text) {
	const el = document.createElement(tag);
	if (className) el.className = className;
	if (text != null) el.textContent = text;
	return el;
}

function action(text, handler, className = '') {
	const el = element('button', className, text);
	el.type = 'button';
	el.onclick = handler;
	return el;
}

function picker(label, choices, current) {
	const select = element('select');
	select.setAttribute('aria-label', label);
	for (const { name, id } of choices) select.add(new Option(name, id, false, id === current));
	return select;
}

function authorLine({ author, avatar }, stats) {
	const name = author?.trim() || 'Anonymous';
	const line = element('small', stats ? 'solution-author' : 'solution-author byline');
	const icon = element('span', 'author-avatar');
	icon.setAttribute('aria-hidden', 'true');
	const initial = Array.from(name)[0].toUpperCase();
	if (avatar) {
		const image = element('img');
		image.alt = '';
		image.loading = 'lazy';
		image.decoding = 'async';
		image.referrerPolicy = 'no-referrer';
		image.onerror = () => image.replaceWith(initial);
		image.src = avatar;
		icon.append(image);
	} else {
		icon.textContent = initial;
	}
	const label = element('span', 'author-name', name);
	label.title = name;
	line.append(icon, label);
	if (stats) line.append(element('span', 'solution-counts', ' · ' + stats));
	return line;
}

function localTime(timestamp) {
	return new Date(Number(timestamp) * 1000).toLocaleString(undefined, {
		dateStyle: 'medium',
		timeStyle: 'short',
	});
}

export function setupPages(
	main,
	config,
	send,
	request,
	setReading,
	{ state, save, prepareStatement },
) {
	const description = document.getElementById('description');
	const reader = document.getElementById('reader');
	const tabs = document.querySelectorAll('header [data-page]');
	const languageName = (id) => config.languages.find((lang) => lang.id === id)?.name || id;
	const views = new Map([['description', description]]);
	const scroll = new Map();
	let current = 'description';
	let requestId = 0;
	const pending = new Map();

	function requestPage(query, receive) {
		const id = ++requestId;
		pending.set(id, receive);
		request({ ...query, requestId: id });
	}

	function load(query, target, render) {
		const loading = element('div', 'page-note', 'Loading…');
		loading.setAttribute('role', 'status');
		target.replaceChildren(loading);
		requestPage(query, (data) => {
			if (!loading.parentNode) return;
			if (data.error) {
				loading.textContent = data.error;
				loading.append(action('Retry', () => load(query, target, render), 'text-action'));
				return;
			}
			loading.remove();
			render(data);
		});
	}

	const languageButton = document.getElementById('statement-language');
	function setupLanguage() {
		const title = document.getElementById('problem-title');
		const notice = document.getElementById('statement-notice');
		const english = { title: title.textContent, statement: document.getElementById('statement') };
		const switchToChinese = languageButton.title;
		let chinese;
		function display(entry, remember) {
			const translated = entry === chinese;
			title.textContent = entry.title || english.title;
			title.lang = entry.statement.lang;
			document.getElementById('statement').replaceWith(entry.statement);
			languageButton.querySelector('span').textContent = translated ? 'EN' : '繁中';
			languageButton.title = translated ? 'Switch to English' : switchToChinese;
			languageButton.setAttribute('aria-label', languageButton.title);
			if (remember) send('statementLanguage', entry.statement.lang);
		}
		function toggle(remember) {
			if (chinese) {
				display(chinese.statement.parentNode ? english : chinese, remember);
				return;
			}
			languageButton.disabled = true;
			languageButton.setAttribute('aria-busy', 'true');
			notice.textContent = '正在載入繁體中文題目…';
			requestPage({ page: 'translation' }, ({ translation, error }) => {
				languageButton.disabled = false;
				languageButton.removeAttribute('aria-busy');
				if (!translation) {
					notice.textContent = error
						? '暫時無法載入中文題目，請再試一次。'
						: '這題尚未提供中文題面，已保留英文原文。';
					if (config.statementLanguage === 'zh-TW') {
						notice.append(
							action('預設改用英文', () => {
								config.statementLanguage = 'en';
								send('statementLanguage', 'en');
								notice.replaceChildren();
							}),
						);
					}
					return;
				}
				notice.textContent = '';
				const statement = element('div');
				statement.id = 'statement';
				statement.lang = 'zh-TW';
				// The extension sanitizes the translated HTML before sending it here.
				statement.innerHTML = translation.html;
				prepareStatement(statement);
				window.renderMath(statement);
				chinese = { title: translation.title, statement };
				display(chinese, remember);
			});
		}
		languageButton.setAttribute('aria-label', switchToChinese);
		languageButton.onclick = () => toggle(true);
		if (config.statementLanguage === 'zh-TW') toggle(false);
	}

	function open(page) {
		if (config.live && page !== 'description' && !(page === 'submission' && views.has(page)))
			return;
		if (
			!['description', 'editorial', 'solutions', 'submissions', 'solution', 'submission'].includes(
				page,
			)
		)
			return;
		const section = config.live
			? page
			: page === 'solution'
				? 'solutions'
				: page === 'submission'
					? 'submissions'
					: page;
		scroll.set(current, main.scrollTop);
		current = page;
		for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.page === section));
		if (description.hidden !== (page !== 'description')) setReading(page !== 'description');
		description.hidden = page !== 'description';
		reader.hidden = !description.hidden;
		if (page === 'description' && languageButton && !languageButton.onclick) setupLanguage();
		if (page !== 'description') {
			if (!views.has(page)) {
				const view = element('div', 'reader-page');
				views.set(page, view);
				if (page === 'editorial') load({ page }, view, (data) => article(view, data.article, true));
				else list(view, page);
			}
			reader.replaceChildren(views.get(page));
			updateCodeStyle();
		}
		main.scrollTop = scroll.get(page) || 0;
	}

	function detail(page, id, submitted, source) {
		const parent = config.live ? 'description' : page === 'solution' ? 'solutions' : 'submissions';
		const view = element('div', 'reader-page');
		const nav = element('div', 'reader-nav');
		nav.append(
			action(
				config.live
					? '← Description'
					: parent === 'solutions'
						? '← All solutions'
						: '← All submissions',
				() => open(parent),
				'back',
			),
		);
		if (submitted && !config.live)
			nav.append(action('Full report', () => send('submissionReport'), 'text-action'));
		const body = element('div');
		view.append(nav, body);
		views.set(page, view);
		scroll.delete(page);
		open(page);
		if (submitted) submission(body, submitted, true);
		else
			load({ page, id: String(id), source }, body, (data) =>
				page === 'solution'
					? article(body, data.article, false)
					: submission(body, data.detail, false),
			);
	}

	function list(view, page) {
		const community = page === 'solutions';
		const head = element('div', 'page-head');
		const title = element('h2', null, community ? 'Solutions' : 'Submissions');
		const rows = element('div', 'entries');
		const more = element('div', 'more');
		const filters = element('form', 'filters');
		const language = picker(
			'Language',
			[{ id: '', name: 'All languages' }, ...config.languages],
			config.language,
		);
		const source = picker(
			'Solutions source',
			[
				{ id: 'cn', name: '力扣中國站' },
				{ id: 'global', name: 'LeetCode.com' },
			],
			'cn',
		);
		const sort = picker('Sort solutions', [
			{ id: 'votes', name: 'Recommended' },
			{ id: 'recent', name: 'Newest' },
		]);
		const search = element('input');
		search.type = 'search';
		search.placeholder = 'Search solutions';
		search.setAttribute('aria-label', search.placeholder);
		const reload = () => {
			rows.replaceChildren();
			next();
		};
		function next() {
			const offset = rows.childElementCount;
			const query = { page, offset };
			if (community)
				Object.assign(query, {
					source: source.value,
					language: language.value,
					recent: sort.value === 'recent',
					search: search.value.trim(),
				});
			load(query, more, ({ items, hasNext }) => {
				if (!offset && !items.length) {
					const empty = element(
						'div',
						'page-note',
						community ? 'No solutions found.' : 'No submissions for this problem yet.',
					);
					if (community && (language.value || search.value))
						empty.append(
							action(
								'Show all languages',
								() => {
									language.value = '';
									search.value = '';
									reload();
								},
								'text-action',
							),
						);
					more.append(empty);
				}
				for (const item of items) {
					const row = action(
						'',
						() => detail(community ? 'solution' : 'submission', item.id, undefined, query.source),
						'entry',
					);
					if (community) {
						row.append(element('strong', null, item.title));
						const tags = element('div', 'chips');
						for (const tag of item.tags.slice(0, 5)) tags.append(element('span', null, tag));
						if (tags.childElementCount) row.append(tags);
						const votes = item.votes + (item.votes === 1 ? ' vote' : ' votes');
						const views = item.views + (item.views === 1 ? ' view' : ' views');
						row.append(authorLine(item, votes + ' · ' + views));
					} else {
						const status = element(
							'strong',
							item.statusDisplay === 'Accepted' ? 'passed' : 'failed',
							item.statusDisplay,
						);
						row.append(status, element('small', null, localTime(item.timestamp)));
						row.append(
							element(
								'span',
								'metrics',
								[languageName(item.lang), item.runtime, item.memory]
									.filter((value) => value && value !== 'N/A')
									.join('  ·  '),
							),
						);
					}
					rows.append(row);
				}
				if (hasNext) more.append(action('Load more', next, 'text-action'));
			});
		}
		head.append(title);
		if (community) {
			source.onchange = () => {
				search.value = '';
				sort.options[0].text = source.value === 'cn' ? 'Recommended' : 'Most votes';
				reload();
			};
			head.append(source);
		}
		head.append(action('↻ Refresh', reload));
		view.append(head);
		if (community) {
			filters.append(search, language, sort);
			filters.onsubmit = (event) => {
				event.preventDefault();
				reload();
			};
			language.onchange = sort.onchange = reload;
			search.onsearch = () => {
				if (!search.value) reload();
			};
			view.append(filters);
		}
		view.append(rows, more);
		reload();
	}

	// Use one row per source line so a wrapped continuation keeps its indent.
	// Keep newlines and whitespace in the DOM so Copy gets the exact source.
	function prepareCode(pre) {
		const code = pre.querySelector('code');
		if (!code || code.classList.contains('lined')) return;
		const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
		const rows = document.createDocumentFragment();
		let content;
		let count = 0;
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const parts = node.data.split('\n');
			for (let i = 0; i < parts.length; i++) {
				if (i) {
					rows.append('\n');
					content = null;
				}
				if (!content && (parts[i] || i < parts.length - 1)) {
					const row = element('span', 'source-line');
					row.dataset.line = ++count;
					content = element('span', 'line-text');
					row.append(content);
					rows.append(row);
					const indent = parts[i].match(/^[ \t]+/)?.[0];
					if (indent) {
						content.style.setProperty('--indent', indent.replace(/\t/g, '    ').length);
						content.append(element('span', 'indent', indent));
						parts[i] = parts[i].slice(indent.length);
					}
				}
				if (!parts[i]) continue;
				// Prefer breaking at argument boundaries before splitting an identifier.
				let token = document.createDocumentFragment();
				for (const part of parts[i].split(/(?<=[,(])/)) {
					token.append(part);
					if (/[,(]$/.test(part)) token.append(element('wbr'));
				}
				// A highlight token (such as a block comment) may span several rows.
				for (let owner = node.parentElement; owner !== code; owner = owner.parentElement) {
					const span = owner.cloneNode(false);
					span.append(token);
					token = span;
				}
				content.append(token);
			}
		}
		code.classList.add('lined');
		if (count > 10) code.classList.add('numbered');
		code.replaceChildren(rows);
	}

	const narrow = window.matchMedia('(max-width: 480px)');
	narrow.addEventListener('change', updateCodeStyle);
	const wraps = () => state.codeWrap ?? narrow.matches;
	function codeFont() {
		const editorSize =
			parseFloat(getComputedStyle(reader).getPropertyValue('--vscode-editor-font-size')) || 16;
		const article =
			current === 'solution' ||
			current === 'editorial' ||
			reader.querySelector('.sample-code:not([hidden])');
		const key = article ? 'articleCodeSize' : 'codeSize';
		const base = article ? Math.max(16, Math.min(editorSize, 18)) : 18;
		return { key, size: state[key] ?? base };
	}

	function updateCodeStyle() {
		const { size } = codeFont();
		reader.style.setProperty('--code-size', size + 'px');
		reader.classList.toggle('wrap-code', wraps());
		for (const bar of reader.querySelectorAll('.code-bar')) {
			bar.querySelector('.size-down').disabled = size <= 12;
			bar.querySelector('.size-up').disabled = size >= 32;
			bar.querySelector('.size-reset').textContent = size;
			bar.querySelector('.wrap').setAttribute('aria-pressed', wraps());
		}
	}

	function addCodeTools(blocks, switches) {
		const wrap = element('div', 'snippet');
		const bar = element('div', 'code-bar');
		const adjust = (step) => {
			const { key, size } = codeFont();
			state[key] = step ? size + step : undefined;
			updateCodeStyle();
			save();
		};
		const control = (label, tooltip, handler, cls) => {
			const button = action(label, handler, cls);
			button.title = tooltip;
			button.setAttribute('aria-label', tooltip);
			return button;
		};
		const size = element('div', 'code-size');
		size.append(
			control('−', 'Decrease code font size', () => adjust(-1), 'size-down'),
			control('', 'Reset code font size', () => adjust(0), 'size-reset'),
			control('+', 'Increase code font size', () => adjust(1), 'size-up'),
		);
		const toggle = control(
			'',
			'Wrap lines',
			() => {
				state.codeWrap = !wraps();
				updateCodeStyle();
				save();
			},
			'wrap',
		);
		const copy = control(
			'',
			'Copy code',
			() => {
				send('copy', blocks.find((block) => !block.hidden).textContent);
				copy.classList.add('copied');
				copy.lastElementChild.textContent = 'Copied';
				setTimeout(() => {
					copy.classList.remove('copied');
					copy.lastElementChild.textContent = 'Copy';
				}, 1400);
			},
			'copy',
		);
		const icon = (path) =>
			`<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
		toggle.innerHTML = icon('M3 5h18M3 11h14a4 4 0 0 1 0 8h-4m3-3-3 3 3 3M3 17h4');
		copy.innerHTML = icon('M9 9h12v12H9zM15 6V3H3v12h3') + '<span>Copy</span>';
		for (const pre of blocks) pre.tabIndex = 0;
		if (blocks.length === 1) prepareCode(blocks[0]);
		bar.append(switches, size, toggle, copy);
		blocks[0].before(wrap);
		wrap.append(bar, ...blocks);
	}

	function article(body, doc, official) {
		if (!doc?.html) {
			body.append(
				element(
					'div',
					'page-note',
					doc?.locked
						? 'This article is restricted for your LeetCode account.'
						: 'No written article available.',
				),
			);
			if (official)
				body.append(action('Browse community solutions', () => open('solutions'), 'text-action'));
			return;
		}
		body.append(element('h1', null, doc.title || 'Editorial'));
		if (!official || doc.author) body.append(authorLine(doc));
		const text = element('div', 'article-text');
		// Only insert HTML produced by our Markdown renderer with raw HTML disabled.
		text.innerHTML = doc.html;
		body.append(text);
		for (const math of text.querySelectorAll('.tex')) {
			window.katex.render(math.textContent, math, {
				displayMode: math.tagName === 'DIV',
				throwOnError: false,
				maxSize: 20,
			});
		}
		const langOf = (pre) =>
			pre?.querySelector('code')?.className.match(/language-([^ ]+)/)?.[1] || '';
		for (const pre of text.querySelectorAll('pre')) {
			if (pre.closest('.snippet')) continue;
			const blocks = [pre];
			const langs = [langOf(pre)];
			let next = pre.nextElementSibling;
			while (langs[0] && next?.tagName === 'PRE' && langOf(next) && !langs.includes(langOf(next))) {
				blocks.push(next);
				langs.push(langOf(next));
				next = next.nextElementSibling;
			}
			const labels = langs.map((lang) => {
				const id = lang.toLowerCase();
				if (id === 'py') return 'Python3';
				if (id === 'c++') return 'C++';
				if (id === 'go') return 'Go';
				return languageName(id) || 'Code';
			});
			if (blocks.length === 1) {
				addCodeTools(blocks, element('span', null, labels[0]));
				continue;
			}
			const preferred = languageName(config.language)?.toLowerCase();
			const selected = Math.max(
				0,
				labels.findIndex((label) => label.toLowerCase() === preferred),
			);
			const select = picker(
				'Code language',
				labels.map((name, i) => ({ id: String(i), name })),
				String(selected),
			);
			addCodeTools(blocks, select);
			select.onchange = () =>
				blocks.forEach((block, i) => {
					block.hidden = i !== select.selectedIndex;
					if (!block.hidden) prepareCode(block);
				});
			select.onchange();
		}
		updateCodeStyle();
	}

	function sourceCode(target, item) {
		const pre = element('pre');
		const code = element('code');
		if (item.highlighted) code.innerHTML = item.highlighted;
		else code.textContent = item.code;
		pre.append(code);
		target.append(pre);
		addCodeTools([pre], element('span', null, languageName(item.lang) || 'Code'));
		updateCodeStyle();
	}

	function runtimeChart(target, item, bins, ownCode) {
		if (!bins?.length) {
			target.append(element('small', null, 'No runtime distribution for this submission.'));
			return;
		}
		const chart = element('section', 'runtime-chart');
		const title = element('div', 'runtime-title');
		title.append(element('strong', null, 'Runtime distribution (ms)'));
		const own = Number.parseInt(String(item.runtime).replaceAll(',', ''), 10);
		const ownIndex = bins.findIndex((bin) => bin.runtime === own);
		if (ownIndex >= 0) title.append(element('span', 'runtime-you', 'You · ' + own + ' ms'));
		const plot = element('div', 'runtime-plot');
		plot.setAttribute('role', 'group');
		plot.setAttribute(
			'aria-label',
			'Runtime in milliseconds. Use arrow keys to move and Enter to view sample code.',
		);
		const hint = 'Select a bar to view sample code';
		const caption = element('small', 'runtime-caption', hint);
		const tools = element('div', 'sample-tools');
		const sample = element('div', 'sample-code');
		const mine = action('My code', () => showSample(false));
		const other = action('', () => showSample(true));
		const pages = element('div', 'sample-pages');
		const index = element('span');
		index.setAttribute('aria-live', 'polite');
		const prev = action('‹', () => fetchSample(offset - 1));
		const next = action('›', () => fetchSample(offset + 1));
		prev.title = 'Previous sample';
		next.title = 'Next sample';
		prev.setAttribute('aria-label', prev.title);
		next.setAttribute('aria-label', next.title);
		pages.append(prev, index, next);
		mine.hidden = !ownCode.hasChildNodes();
		tools.append(mine, other, pages);
		tools.hidden = sample.hidden = true;
		let selected;
		let offset;

		function showSample(visible) {
			mine.setAttribute('aria-pressed', !visible);
			other.setAttribute('aria-pressed', visible);
			ownCode.hidden = visible;
			sample.hidden = !visible;
			pages.hidden = !visible || (prev.disabled && next.disabled);
			selected.setAttribute('aria-pressed', visible);
			caption.textContent = visible ? selected.dataset.info : hint;
			updateCodeStyle();
		}

		function fetchSample(position) {
			offset = position;
			const runtime = Number(selected.dataset.runtime);
			index.textContent = String(offset + 1);
			// An empty or failed next page must still let us return to the last sample.
			prev.disabled = !offset;
			next.disabled = true;
			showSample(true);
			load(
				{ page: 'runtimeSample', id: String(item.id), runtime, offset },
				sample,
				({ detail }) => {
					next.disabled = !detail.code || !detail.hasNext;
					pages.hidden = sample.hidden || (prev.disabled && next.disabled);
					if (detail.code) sourceCode(sample, detail);
					else
						sample.append(
							element(
								'div',
								'page-note',
								offset
									? 'No more samples for this runtime.'
									: 'LeetCode has no sample for ' + runtime + ' ms. Try another bar.',
							),
						);
				},
			);
		}

		const peak = Math.max(...bins.map((bin) => bin.percent));
		for (const [i, { runtime, percent }] of bins.entries()) {
			const time = runtime + ' ms';
			const share = percent < 0.01 ? '<0.01%' : percent.toFixed(2) + '%';
			const info =
				time + ' · ' + share + ' of ' + (languageName(item.lang) || 'all') + ' submissions';
			const bar = action(
				'',
				() => {
					if (selected !== bar || sample.querySelector('.page-note:not([role]),.text-action')) {
						selected?.setAttribute('aria-pressed', false);
						selected = bar;
						tools.hidden = false;
						other.textContent = 'Sample · ' + time;
						fetchSample(0);
					} else showSample(true);
					if (tools.getBoundingClientRect().bottom > main.getBoundingClientRect().bottom - 170)
						chart.scrollIntoView({ block: 'start' });
				},
				'runtime-bar',
			);
			bar.dataset.runtime = runtime;
			bar.dataset.info = info;
			bar.setAttribute(
				'aria-label',
				info + (runtime === own ? ' · Your runtime' : '') + ' · View sample code',
			);
			bar.setAttribute('aria-pressed', false);
			bar.tabIndex = i === Math.max(0, ownIndex) ? 0 : -1;
			const fill = element('span', 'runtime-fill');
			fill.style.height = (100 * percent) / peak + '%';
			if (runtime === own) fill.classList.add('own-runtime');
			bar.append(fill);
			const tick = element('span', 'runtime-tick', String(runtime));
			if (i && i !== bins.length - 1 && (i % 5 || bins.length - 1 - i < 5))
				tick.classList.add('minor');
			bar.append(tick);
			bar.onmouseenter = bar.onfocus = () => {
				caption.textContent = info + ' · View code';
			};
			bar.onmouseleave = bar.onblur = () => {
				caption.textContent = sample.hidden ? hint : selected.dataset.info;
			};
			bar.onkeydown = (event) => {
				const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: bins.length - 1 }[
					event.key
				];
				if (to === undefined) return;
				event.preventDefault();
				plot.children[to]?.focus();
			};
			plot.append(bar);
		}
		plot.addEventListener('focusin', ({ target }) => {
			plot.querySelector('[tabindex="0"]').tabIndex = -1;
			target.tabIndex = 0;
		});
		const viewport = element('div', 'runtime-viewport');
		viewport.append(plot);
		chart.append(title, viewport, caption);
		target.append(chart, tools, sample);
		const marker = plot.children[ownIndex];
		if (marker)
			viewport.scrollLeft = marker.offsetLeft + (marker.offsetWidth - viewport.clientWidth) / 2;
	}

	function submission(body, item, latest) {
		const passed = item.statusDisplay === 'Accepted';
		const heading = element('div', 'verdict');
		heading.append(element('h2', passed ? 'passed' : 'failed', item.statusDisplay));
		if (item.totalTestcases)
			heading.append(
				element('span', null, item.totalCorrect + ' / ' + item.totalTestcases + ' cases passed'),
			);
		body.append(
			heading,
			element(
				'small',
				'byline',
				[languageName(item.lang), localTime(item.timestamp)].join('  ·  '),
			),
		);
		const stats = element('div', 'performance');
		for (const [label, value, percent] of [
			['Runtime', item.runtime, item.runtimePercentile],
			['Memory', item.memory, item.memoryPercentile],
		]) {
			if (!value || value === 'N/A') continue;
			const stat = element('div');
			stat.append(element('small', null, label), element('strong', null, value));
			if (Number(percent) > 0)
				stat.append(element('small', null, 'Beats ' + Number(percent).toFixed(2) + '%'));
			stats.append(stat);
		}
		if (stats.children.length) body.append(stats);
		if (config.live)
			body.append(
				element(
					'small',
					'byline',
					'Contest submission #' + item.id + ' · Verify the official standings on LeetCode.',
				),
			);
		const fields = [
			['Compile error', item.compileError],
			['Runtime error', item.runtimeError],
			['Last input', item.lastTestcase],
			['Stdout', item.stdOutput],
			['Output', item.codeOutput],
			['Expected', item.expectedOutput],
		];
		for (const [label, value] of passed ? [] : fields) {
			const str = Array.isArray(value) ? value.join('\n') : value;
			if (str == null || str === '') continue;
			body.append(element('h3', null, label), element('pre', 'diagnostic', str));
		}
		const ownCode = element('div');
		body.append(ownCode);
		if (item.code != null) sourceCode(ownCode, item);
		if (passed && !config.live && item.id) {
			const chart = element('div');
			ownCode.before(chart);
			const draw = ({ distribution }) => runtimeChart(chart, item, distribution, ownCode);
			if (latest) load({ page: 'runtime', id: String(item.id) }, chart, draw);
			else draw(item);
		}
	}

	for (const tab of tabs) tab.onclick = () => open(tab.dataset.page);
	main.addEventListener('click', (event) => {
		const link = event.target.closest('a[href]');
		if (!link) return;
		if (config.live) return event.preventDefault();
		const href = link.getAttribute('href');
		if (!URL.canParse(href, 'https://leetcode.com/')) return event.preventDefault();
		const url = new URL(href, 'https://leetcode.com/');
		if (!['https:', 'http:'].includes(url.protocol)) return event.preventDefault();
		if (!/(^|\.)leetcode\.(com|cn)$/.test(url.hostname)) return;
		event.preventDefault();
		const match = url.pathname.match(
			/^\/problems\/([^/]+)(?:\/(editorial|solutions|submissions))?/,
		);
		if (match?.[1] === config.slug) open(match[2] || 'description');
		else if (match) send('question', match[1]);
		else if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView();
	});
	open(config.page || 'description');
	return {
		open,
		receive(data) {
			if (data.command === 'navigate') open(data.page);
			if (data.command === 'page') {
				const done = pending.get(data.requestId);
				pending.delete(data.requestId);
				done?.(data);
			}
			if (data.command === 'submitted') {
				if (config.live) document.querySelector('header [data-page="submission"]').hidden = false;
				views.delete('submissions');
				scroll.delete('submissions');
				detail('submission', data.detail.id, data.detail);
			}
		},
	};
}
