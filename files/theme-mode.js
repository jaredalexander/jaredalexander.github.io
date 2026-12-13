(function () {
	var STORAGE_KEY = 'site-theme';
	var LEGACY_KEY = 'ma-theme';
	var mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

	function getSavedTheme() {
		try {
			return localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
		} catch (e) {
			return null;
		}
	}

	function applyTheme(theme) {
		document.documentElement.setAttribute('data-theme', theme);
		var btn = document.getElementById('site-theme-toggle');
		if (btn) {
			var isDark = theme === 'dark';
			btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
			btn.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
			btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
		}
	}

	// Set initial theme synchronously before first paint (respects system setting by default)
	var initial = getSavedTheme() || (mqDark && mqDark.matches ? 'dark' : 'light');
	applyTheme(initial);

	// Follow live OS preference changes when user has not manually overridden
	if (mqDark && mqDark.addEventListener) {
		mqDark.addEventListener('change', function (e) {
			if (!getSavedTheme()) {
				applyTheme(e.matches ? 'dark' : 'light');
			}
		});
	}

	function mountToggle() {
		if (document.getElementById('site-theme-toggle')) {
			applyTheme(document.documentElement.getAttribute('data-theme') || initial);
			return;
		}
		var container = document.querySelector('.birdseye-header .nav-wrap .container');
		if (!container) return;

		var btn = document.createElement('button');
		btn.type = 'button';
		btn.id = 'site-theme-toggle';
		btn.className = 'site-theme-toggle';
		btn.innerHTML =
			'<svg class="site-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>' +
			'<svg class="site-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

		btn.addEventListener('click', function () {
			var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
			try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
			applyTheme(next);
		});

		var cell = document.createElement('div');
		cell.className = 'site-theme-cell';
		cell.appendChild(btn);

		var hamburger = container.querySelector('.hamburger');
		if (hamburger) {
			container.insertBefore(cell, hamburger);
		} else {
			container.appendChild(cell);
		}
		applyTheme(document.documentElement.getAttribute('data-theme') || initial);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', mountToggle);
	} else {
		mountToggle();
	}
})();
