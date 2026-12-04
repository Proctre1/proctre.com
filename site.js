/* Proctre.com page behavior: theme switch, footer year and optional footer email. */
(function () {
	/* Theme switch. Dark is the default; choosing light is remembered in this browser only.
	   The early script in each page's <head> applies a saved choice before the page paints. */
	var KEY = 'proctre-theme', root = document.documentElement;
	var bar = document.querySelector('meta[name="theme-color"]');
	function apply(theme) {
		if (theme === 'light') root.dataset.theme = 'light';
		else delete root.dataset.theme;
		if (bar) bar.content = theme === 'light' ? '#f4efe4' : '#0c1a26';
		var next = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
		document.querySelectorAll('.theme-btn').forEach(function (b) {
			b.setAttribute('aria-label', next);
			b.title = next;
		});
	}
	apply(root.dataset.theme === 'light' ? 'light' : 'dark');
	document.querySelectorAll('.theme-btn').forEach(function (b) {
		b.addEventListener('click', function () {
			var theme = root.dataset.theme === 'light' ? 'dark' : 'light';
			apply(theme);
			try { localStorage.setItem(KEY, theme); } catch (e) { /* storage blocked: the switch still works for this page */ }
		});
	});

	/* Pinned header: show its bottom hairline only once the page has scrolled. */
	var top = document.querySelector('.top');
	if (top) {
		var mark = function () { top.classList.toggle('stuck', window.scrollY > 4); };
		window.addEventListener('scroll', mark, { passive: true });
		mark();
	}

	var year = document.getElementById('year');
	if (year) year.textContent = new Date().getFullYear();

	/* The email address is assembled here so crawlers can't read it from the page source. */
	document.querySelectorAll('.foot-email').forEach(function (a) {
		var u = a.dataset.user, d = a.dataset.domain;
		if (!u || !d) return;
		a.href = 'mailto:' + u + '@' + d;
		a.textContent = u + '@' + d;
		a.hidden = false;
	});
})();
