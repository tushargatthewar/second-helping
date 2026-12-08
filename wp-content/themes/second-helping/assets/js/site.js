/* Second Helping — front-end behaviour. No dependencies. */
(function () {
	'use strict';

	var strings = window.shStrings || {};

	/* ---------- Header: mobile menu + search panel ---------- */

	var navToggle = document.querySelector('.nav-toggle');
	var nav = document.getElementById('site-nav');
	var searchToggle = document.querySelector('.search-toggle');
	var searchPanel = document.getElementById('header-search');

	function setNav(open) {
		if (!navToggle || !nav) return;
		navToggle.setAttribute('aria-expanded', String(open));
		nav.classList.toggle('is-open', open);
	}

	function setSearch(open) {
		if (!searchToggle || !searchPanel) return;
		searchToggle.setAttribute('aria-expanded', String(open));
		searchPanel.hidden = !open;
		if (open) {
			var field = searchPanel.querySelector('input[type="search"]');
			if (field) field.focus();
		}
	}

	if (navToggle) {
		navToggle.addEventListener('click', function () {
			var open = navToggle.getAttribute('aria-expanded') !== 'true';
			setNav(open);
			if (open) setSearch(false);
		});
	}

	if (searchToggle) {
		searchToggle.addEventListener('click', function () {
			var open = searchToggle.getAttribute('aria-expanded') !== 'true';
			setSearch(open);
			if (open) setNav(false);
		});
	}

	document.addEventListener('keydown', function (e) {
		if (e.key !== 'Escape') return;
		if (searchToggle && searchToggle.getAttribute('aria-expanded') === 'true') {
			setSearch(false);
			searchToggle.focus();
		}
		if (navToggle && navToggle.getAttribute('aria-expanded') === 'true') {
			setNav(false);
			navToggle.focus();
		}
	});

	/* ---------- Print: recipe only ---------- */

	document.querySelectorAll('.js-print').forEach(function (btn) {
		btn.addEventListener('click', function () {
			document.documentElement.classList.add('print-recipe');
			window.print();
		});
	});
	window.addEventListener('afterprint', function () {
		document.documentElement.classList.remove('print-recipe');
	});

	/* ---------- Recipe card ---------- */

	var recipe = document.querySelector('.recipe');
	if (recipe) initRecipe(recipe);

	function initRecipe(card) {
		var base = parseInt(card.getAttribute('data-servings'), 10) || 0;
		var current = base;
		var countEl = card.querySelector('.js-servings');
		var buttons = card.querySelectorAll('.scaler-btn');
		var qtys = card.querySelectorAll('.qty');
		var MIN = 1;
		var MAX = Math.max(base * 4, 12);

		function render() {
			var factor = base ? current / base : 1;
			if (countEl) countEl.textContent = String(current);
			qtys.forEach(function (q) {
				var b = parseFloat(q.getAttribute('data-base'));
				var m = q.getAttribute('data-max');
				if (!q.hasAttribute('data-original')) q.setAttribute('data-original', q.textContent);
				if (factor === 1) {
					q.textContent = q.getAttribute('data-original');
					q.classList.remove('is-scaled');
					return;
				}
				var text = formatQty(b * factor);
				if (m !== null) text += '–' + formatQty(parseFloat(m) * factor);
				q.textContent = text;
				q.classList.add('is-scaled');
			});
			buttons.forEach(function (btn) {
				var step = parseInt(btn.getAttribute('data-step'), 10);
				btn.disabled = (step < 0 && current <= MIN) || (step > 0 && current >= MAX);
			});
		}

		buttons.forEach(function (btn) {
			btn.addEventListener('click', function () {
				var step = parseInt(btn.getAttribute('data-step'), 10);
				current = Math.min(MAX, Math.max(MIN, current + step));
				render();
			});
		});
		if (base) render();

		/* Ingredient checklist, remembered per recipe on this device. */
		var key = 'sh-checks-' + card.getAttribute('data-post');
		var boxes = card.querySelectorAll('.ingredient input[type="checkbox"]');
		var reset = card.querySelector('.js-reset-checks');
		var saved = [];
		try { saved = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { saved = []; }

		function persist() {
			var ticked = [];
			boxes.forEach(function (b) { if (b.checked) ticked.push(b.getAttribute('data-index')); });
			try {
				if (ticked.length) localStorage.setItem(key, JSON.stringify(ticked));
				else localStorage.removeItem(key);
			} catch (e) { /* storage unavailable: checklist still works for this visit */ }
			if (reset) reset.hidden = ticked.length === 0;
		}

		boxes.forEach(function (b) {
			if (saved.indexOf(b.getAttribute('data-index')) !== -1) b.checked = true;
			b.addEventListener('change', persist);
		});
		if (reset) {
			reset.hidden = saved.length === 0;
			reset.addEventListener('click', function () {
				boxes.forEach(function (b) { b.checked = false; });
				persist();
			});
		}
	}

	/* Kitchen-friendly number formatting: fractions for small amounts, whole numbers for large. */
	function formatQty(n) {
		if (!isFinite(n) || n <= 0) return '0';
		if (n >= 100) return String(Math.round(n / 5) * 5);
		if (n >= 10) return String(Math.round(n));
		var whole = Math.floor(n);
		var frac = n - whole;
		var table = [
			[0, ''], [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'],
			[0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞'], [1, '']
		];
		var best = table[0];
		table.forEach(function (row) {
			if (Math.abs(frac - row[0]) < Math.abs(frac - best[0])) best = row;
		});
		if (best[0] === 1) { whole += 1; best = table[0]; }
		if (whole === 0 && best[1] === '') return '⅛';
		return (whole ? String(whole) : '') + best[1];
	}

	/* ---------- Browser-side search (static site) ---------- */

	var staticSearch = document.querySelector('[data-static-search]');
	if (staticSearch) {
		var query = (new URLSearchParams(window.location.search).get('s') || '').trim();
		var field = staticSearch.querySelector('input[name="s"]');
		var items = staticSearch.querySelectorAll('.search-item');
		var titleEl = staticSearch.querySelector('.js-search-title');
		var countEl = staticSearch.querySelector('.js-search-count');
		var emptyEl = staticSearch.querySelector('.js-search-empty');
		var terms = query.toLowerCase().split(/\s+/).filter(Boolean);
		var shown = 0;

		if (field) field.value = query;
		items.forEach(function (item) {
			var hay = item.getAttribute('data-search') || '';
			var match = terms.every(function (t) { return hay.indexOf(t) !== -1; });
			item.hidden = !match;
			if (match) shown++;
		});
		if (terms.length) {
			if (titleEl) titleEl.textContent = (strings.searchTitle || 'Recipes for “%s”').replace('%s', query);
			document.title = titleEl ? titleEl.textContent + ' – ' + document.title.split(' – ').pop() : document.title;
		}
		if (countEl) {
			countEl.textContent = shown === 1 ? (strings.searchCountOne || '1 recipe found') : (strings.searchCount || '%d recipes found').replace('%d', shown);
		}
		if (emptyEl) emptyEl.hidden = shown !== 0;
	}

	/* ---------- Newsletter (when no provider is connected yet) ---------- */

	document.querySelectorAll('.newsletter-form[data-unconfigured]').forEach(function (form) {
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			var status = form.querySelector('.newsletter-status');
			if (status) status.textContent = strings.newsletterUnconfigured || '';
		});
	});
})();
