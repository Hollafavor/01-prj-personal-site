// Shared helpers for every project page:
// fade-in on scroll, counting numbers, image pop-ups, tabs, and crisp canvases.

// 1. Fade sections in as they scroll into view.
const revealItems = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver(function (entries) {
	entries.forEach(function (entry) {
		if (entry.isIntersecting) {
			entry.target.classList.add('is-visible');
			revealObserver.unobserve(entry.target);
		}
	});
}, { threshold: 0.12 });
revealItems.forEach(function (item) {
	revealObserver.observe(item);
});

// 2. Count numbers up from zero the first time they are seen.
//    Usage: <span class="stat-value" data-count="290" data-decimals="0" data-suffix=" ft/min">
const counters = document.querySelectorAll('[data-count]');
const counterObserver = new IntersectionObserver(function (entries) {
	entries.forEach(function (entry) {
		if (!entry.isIntersecting) return;
		const el = entry.target;
		const target = parseFloat(el.dataset.count);
		const decimals = parseInt(el.dataset.decimals || '0', 10);
		const prefix = el.dataset.prefix || '';
		const suffix = el.dataset.suffix || '';
		const start = performance.now();
		const duration = 1400;
		function tick(now) {
			const t = Math.min((now - start) / duration, 1);
			const eased = 1 - Math.pow(1 - t, 3);
			const value = (target * eased).toLocaleString('en-US', {
				minimumFractionDigits: decimals,
				maximumFractionDigits: decimals
			});
			el.textContent = prefix + value + suffix;
			if (t < 1) requestAnimationFrame(tick);
		}
		requestAnimationFrame(tick);
		counterObserver.unobserve(el);
	});
}, { threshold: 0.5 });
counters.forEach(function (counter) {
	counterObserver.observe(counter);
});

// 3. Click any image with the "zoomable" class to see it full size.
const lightbox = document.createElement('div');
lightbox.className = 'lightbox';
lightbox.setAttribute('role', 'dialog');
lightbox.setAttribute('aria-label', 'Enlarged image');
lightbox.innerHTML = '<img alt="">';
document.body.appendChild(lightbox);
const lightboxImage = lightbox.querySelector('img');

document.querySelectorAll('img.zoomable').forEach(function (img) {
	img.addEventListener('click', function () {
		lightboxImage.src = img.src;
		lightboxImage.alt = img.alt;
		lightbox.classList.add('is-open');
	});
});
lightbox.addEventListener('click', function () {
	lightbox.classList.remove('is-open');
});
document.addEventListener('keydown', function (event) {
	if (event.key === 'Escape') lightbox.classList.remove('is-open');
});

// 4. Tabs: buttons with data-tab="id" show the matching .tab-pane.
document.querySelectorAll('[data-tab-group]').forEach(function (group) {
	const buttons = group.querySelectorAll('[data-tab]');
	buttons.forEach(function (button) {
		button.addEventListener('click', function () {
			buttons.forEach(function (b) {
				b.classList.remove('is-active');
				b.setAttribute('aria-selected', 'false');
				document.getElementById(b.dataset.tab).classList.remove('is-active');
			});
			button.classList.add('is-active');
			button.setAttribute('aria-selected', 'true');
			document.getElementById(button.dataset.tab).classList.add('is-active');
			group.dispatchEvent(new CustomEvent('tabchange', { detail: button.dataset.tab }));
		});
	});
});

// 5. Make a canvas sharp on high-resolution screens.
//    Returns the drawing context plus the width and height in CSS pixels.
function setupCanvas(canvas, aspect) {
	const ratio = window.devicePixelRatio || 1;
	const width = canvas.clientWidth;
	const height = Math.round(width * aspect);
	canvas.style.height = height + 'px';
	canvas.width = Math.round(width * ratio);
	canvas.height = Math.round(height * ratio);
	const ctx = canvas.getContext('2d');
	ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
	return { ctx: ctx, width: width, height: height };
}

// Shared colors that match style.css
const COLORS = {
	ink: '#17201e',
	muted: '#61706b',
	green: '#1d5b50',
	yellow: '#eacb6a',
	line: '#d8d8ca',
	red: '#b0412e',
	blue: '#2f6fa3',
	gold: '#c79a1c'
};
