// Interactive parts of the Mission T.E.A.D.A. page.

/* =========================================================
   1. Solar conjunction simulator
   ========================================================= */
(function () {
	const canvas = document.getElementById('orbit-canvas');
	const dayInput = document.getElementById('orbit-day');
	const dayOut = document.getElementById('orbit-day-out');
	const offsetInput = document.getElementById('orbit-offset');
	const offsetOut = document.getElementById('orbit-offset-out');
	const playButton = document.getElementById('orbit-play');
	const jumpButton = document.getElementById('orbit-jump');

	// Orbit sizes in AU and periods in days (circular orbits for simplicity).
	const EARTH = { r: 1.0, period: 365.25, start: 0 };
	const MARS = { r: 1.524, period: 687, start: 217 }; // starts ~80 days before a conjunction
	const HORMUZ_R = 1.497; // ~2.24e8 km average radius from our report
	const SUN_BLOCK = 0.035; // a link passing this close to the Sun (AU) counts as blocked (~2°)
	const MISSION_DAYS = 1826; // 5-year design life

	let day = 0;
	let playing = true;
	let lastTime = null;

	// Fixed random stars for the background.
	const stars = [];
	for (let i = 0; i < 120; i++) {
		stars.push({ x: Math.random(), y: Math.random(), s: Math.random() * 1.2 + 0.2 });
	}

	function position(radius, period, startDeg, t) {
		const angle = (startDeg + (360 * t) / period) * Math.PI / 180;
		return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
	}

	function bodiesAt(t, lagDeg) {
		const earth = position(EARTH.r, EARTH.period, EARTH.start, t);
		const mars = position(MARS.r, MARS.period, MARS.start, t);
		const hormuz = position(HORMUZ_R, MARS.period, MARS.start - lagDeg, t);
		return { earth: earth, mars: mars, hormuz: hormuz };
	}

	// Does the straight line from a to b pass too close to the Sun (at 0,0)?
	function blockedBySun(a, b) {
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const t = -(a.x * dx + a.y * dy) / (dx * dx + dy * dy);
		if (t <= 0 || t >= 1) return false; // the Sun is not between them
		const px = a.x + t * dx;
		const py = a.y + t * dy;
		return Math.sqrt(px * px + py * py) < SUN_BLOCK;
	}

	function linkState(t, lagDeg) {
		const b = bodiesAt(t, lagDeg);
		const direct = !blockedBySun(b.earth, b.mars);
		const leg1 = !blockedBySun(b.earth, b.hormuz);
		const leg2 = !blockedBySun(b.hormuz, b.mars);
		return { bodies: b, direct: direct, leg1: leg1, leg2: leg2, relay: leg1 && leg2 };
	}

	// Count blackout days over the whole mission for the current Hormuz lag.
	function countBlackouts(lagDeg) {
		let directDays = 0;
		let combinedDays = 0;
		for (let t = 0; t <= MISSION_DAYS; t += 0.25) {
			const s = linkState(t, lagDeg);
			if (!s.direct) directDays += 0.25;
			if (!s.direct && !s.relay) combinedDays += 0.25;
		}
		document.getElementById('days-direct').textContent = Math.round(directDays) + ' days';
		const relayCell = document.getElementById('days-relay');
		relayCell.textContent = Math.round(combinedDays) + ' days';
		relayCell.className = combinedDays === 0 ? 'pass' : 'fail';
	}

	function setStatus(el, ok) {
		el.textContent = ok ? 'Open' : 'Blocked by Sun';
		el.classList.toggle('is-bad', !ok);
	}

	function draw() {
		const lag = parseFloat(offsetInput.value);
		const view = setupCanvas(canvas, 0.78);
		const ctx = view.ctx;
		const w = view.width;
		const h = view.height;
		const cx = w / 2;
		const cy = h / 2;
		const scale = Math.min(w, h) / 2 / 1.72;
		const state = linkState(day, lag);
		const b = state.bodies;

		function toScreen(p) {
			return { x: cx + p.x * scale, y: cy - p.y * scale };
		}

		ctx.fillStyle = '#0d1413';
		ctx.fillRect(0, 0, w, h);
		stars.forEach(function (s) {
			ctx.fillStyle = 'rgba(255,255,255,0.55)';
			ctx.fillRect(s.x * w, s.y * h, s.s, s.s);
		});

		// Orbits
		[[EARTH.r, '#3c6e9e'], [MARS.r, '#9e4a3c'], [HORMUZ_R, '#3f8a5a']].forEach(function (o) {
			ctx.beginPath();
			ctx.setLineDash(o[0] === HORMUZ_R ? [3, 5] : []);
			ctx.strokeStyle = o[1];
			ctx.lineWidth = 1;
			ctx.arc(cx, cy, o[0] * scale, 0, Math.PI * 2);
			ctx.stroke();
		});
		ctx.setLineDash([]);

		// Sun with a soft glow, plus the blocking zone
		const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 34);
		glow.addColorStop(0, 'rgba(255,214,102,0.9)');
		glow.addColorStop(1, 'rgba(255,214,102,0)');
		ctx.fillStyle = glow;
		ctx.beginPath();
		ctx.arc(cx, cy, 34, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = '#ffd666';
		ctx.beginPath();
		ctx.arc(cx, cy, 8, 0, Math.PI * 2);
		ctx.fill();

		const E = toScreen(b.earth);
		const M = toScreen(b.mars);
		const H = toScreen(b.hormuz);

		function link(a, c, ok, color) {
			ctx.beginPath();
			ctx.moveTo(a.x, a.y);
			ctx.lineTo(c.x, c.y);
			ctx.strokeStyle = ok ? color : '#e0583f';
			ctx.lineWidth = ok ? 2 : 2;
			ctx.setLineDash(ok ? [] : [6, 6]);
			ctx.stroke();
			ctx.setLineDash([]);
		}
		link(E, M, state.direct, 'rgba(234,203,106,0.95)');
		link(E, H, state.leg1, 'rgba(120,200,150,0.85)');
		link(H, M, state.leg2, 'rgba(120,200,150,0.85)');

		function body(p, radius, color, label) {
			ctx.fillStyle = color;
			ctx.beginPath();
			ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = '#e8eee9';
			ctx.font = 'bold 12px Arial, sans-serif';
			ctx.fillText(label, p.x + radius + 5, p.y - radius - 2);
		}
		body(E, 7, '#4f8fd0', 'Earth');
		body(M, 6, '#d0654f', 'Mars + St. James');

		// Hormuz as a small diamond
		ctx.fillStyle = '#7fd19b';
		ctx.beginPath();
		ctx.moveTo(H.x, H.y - 6);
		ctx.lineTo(H.x + 6, H.y);
		ctx.lineTo(H.x, H.y + 6);
		ctx.lineTo(H.x - 6, H.y);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = '#e8eee9';
		ctx.fillText('Hormuz relay', H.x + 10, H.y + 4);

		// Legend
		ctx.font = '11px Arial, sans-serif';
		ctx.fillStyle = 'rgba(234,203,106,0.95)';
		ctx.fillRect(12, h - 44, 18, 3);
		ctx.fillStyle = '#e8eee9';
		ctx.fillText('Direct link', 36, h - 40);
		ctx.fillStyle = 'rgba(120,200,150,0.85)';
		ctx.fillRect(12, h - 26, 18, 3);
		ctx.fillStyle = '#e8eee9';
		ctx.fillText('Relay via Hormuz', 36, h - 22);
		ctx.fillText('Day ' + Math.floor(day), w - 70, 20);

		// Readouts
		dayInput.value = Math.floor(day);
		dayOut.textContent = Math.floor(day);
		setStatus(document.getElementById('direct-status'), state.direct);
		setStatus(document.getElementById('relay-status'), state.relay);
		const toSun = { x: -b.earth.x, y: -b.earth.y };
		const toMars = { x: b.mars.x - b.earth.x, y: b.mars.y - b.earth.y };
		const cosAngle = (toSun.x * toMars.x + toSun.y * toMars.y) /
			(Math.hypot(toSun.x, toSun.y) * Math.hypot(toMars.x, toMars.y));
		document.getElementById('sep-angle').textContent =
			(Math.acos(Math.max(-1, Math.min(1, cosAngle))) * 180 / Math.PI).toFixed(1) + '°';
	}

	function animate(now) {
		if (playing) {
			if (lastTime !== null) {
				day += (now - lastTime) / 1000 * 40; // 40 mission days per second
				if (day > MISSION_DAYS) day = 0;
			}
			lastTime = now;
			draw();
		}
		requestAnimationFrame(animate);
	}

	playButton.addEventListener('click', function () {
		playing = !playing;
		lastTime = null;
		playButton.textContent = playing ? 'Pause' : 'Play';
		playButton.classList.toggle('is-active', playing);
	});

	dayInput.addEventListener('input', function () {
		day = parseFloat(dayInput.value);
		draw();
	});

	offsetInput.addEventListener('input', function () {
		offsetOut.textContent = offsetInput.value + '°';
		countBlackouts(parseFloat(offsetInput.value));
		draw();
	});

	// Jump to just before the next time the direct link is blocked.
	jumpButton.addEventListener('click', function () {
		const lag = parseFloat(offsetInput.value);
		let t = day + 1;
		while (t < day + 800) {
			if (!linkState(t, lag).direct) break;
			t += 0.5;
		}
		day = (t - 6) % MISSION_DAYS;
		playing = false;
		playButton.textContent = 'Play';
		playButton.classList.remove('is-active');
		draw();
	});

	window.addEventListener('resize', draw);
	countBlackouts(90);
	draw();
	requestAnimationFrame(animate);
})();

/* =========================================================
   2. Link budget explorer
   ========================================================= */
(function () {
	const canvas = document.getElementById('link-canvas');
	const powerInput = document.getElementById('hormuz-power');
	const powerOut = document.getElementById('hormuz-power-out');

	// Values from our link budget report (nominal range).
	// hormuzTx marks links where Hormuz is the transmitter (50 W baseline).
	const links = [
		{ link: 1, dir: 'Uplink', path: 'Earth GS → Jome', band: 'Ku', freq: '14.0 GHz', range: '40,590 km', rate: '5 Mbps', eirp: 56.5, gt: 10.8, ebno: 20.3, margin: 11.8 },
		{ link: 1, dir: 'Downlink', path: 'Jome → Earth GS', band: 'Ku', freq: '11.7 GHz', range: '40,590 km', rate: '5 Mbps', eirp: 45.9, gt: 24.5, ebno: 25.1, margin: 16.6 },
		{ link: 2, dir: 'Uplink', path: 'Jome → St. James', band: 'Ka', freq: '34 GHz', range: '274 million km', rate: '1 kbps', eirp: 77.9, gt: 34.0, ebno: 17.6, margin: 9.1 },
		{ link: 2, dir: 'Downlink', path: 'St. James → Jome', band: 'Ka', freq: '32 GHz', range: '274 million km', rate: '5 kbps', eirp: 75.9, gt: 40.9, ebno: 16.0, margin: 7.5 },
		{ link: 3, dir: 'Uplink', path: 'Jome → Hormuz', band: 'Ka', freq: '34 GHz', range: '272.3 million km', rate: '1 kbps', eirp: 77.9, gt: 34.0, ebno: 17.6, margin: 9.1 },
		{ link: 3, dir: 'Downlink', path: 'Hormuz → Jome', band: 'Ka', freq: '32 GHz', range: '272.3 million km', rate: '5 kbps', eirp: 72.9, gt: 40.9, ebno: 13.1, margin: 4.6, hormuzTx: true },
		{ link: 4, dir: 'Uplink', path: 'St. James → Hormuz', band: 'Ka', freq: '34 GHz', range: '321.9 million km', rate: '2 kbps', eirp: 76.5, gt: 34.0, ebno: 11.8, margin: 3.3 },
		{ link: 4, dir: 'Downlink', path: 'Hormuz → St. James', band: 'Ka', freq: '32 GHz', range: '321.9 million km', rate: '1 kbps', eirp: 72.9, gt: 32.4, ebno: 10.1, margin: 1.6, worst: 0.6, hormuzTx: true },
		{ link: 5, dir: 'Uplink', path: 'Mars crew → St. James', band: 'X', freq: '7.19 GHz', range: '19,822 km', rate: '5 Mbps', eirp: 45.0, gt: 8.5, ebno: 18.7, margin: 10.2 },
		{ link: 5, dir: 'Downlink', path: 'St. James → Mars crew', band: 'X', freq: '8.42 GHz', range: '19,822 km', rate: '5 Mbps', eirp: 46.4, gt: 13.9, ebno: 24.1, margin: 15.6 }
	];

	let selected = 7;
	let hover = -1;
	let bars = [];

	function powerBoost() {
		// Doubling power adds about 3 dB: 10 × log10(new / old)
		return 10 * Math.log10(parseFloat(powerInput.value) / 50);
	}

	function current(l) {
		const boost = l.hormuzTx ? powerBoost() : 0;
		return {
			margin: l.margin + boost,
			eirp: l.eirp + boost,
			ebno: l.ebno + boost,
			worst: l.worst !== undefined ? l.worst + boost : undefined
		};
	}

	function draw() {
		const view = setupCanvas(canvas, 0.62);
		const ctx = view.ctx;
		const w = view.width;
		const h = view.height;
		const left = 42;
		const right = 10;
		const top = 16;
		const bottom = 46;
		const yMin = -6;
		const yMax = 18;
		const plotH = h - top - bottom;
		function y(v) { return top + (yMax - v) / (yMax - yMin) * plotH; }

		ctx.clearRect(0, 0, w, h);
		ctx.font = '11px Arial, sans-serif';
		ctx.fillStyle = COLORS.muted;
		ctx.strokeStyle = COLORS.line;
		for (let v = yMin; v <= yMax; v += 3) {
			ctx.beginPath();
			ctx.moveTo(left, y(v));
			ctx.lineTo(w - right, y(v));
			ctx.lineWidth = v === 0 ? 2 : 1;
			ctx.strokeStyle = v === 0 ? COLORS.ink : COLORS.line;
			ctx.stroke();
			ctx.fillText((v > 0 ? '+' : '') + v, 6, y(v) + 4);
		}
		ctx.save();
		ctx.translate(12, top + plotH / 2 + 30);
		ctx.rotate(-Math.PI / 2);
		ctx.restore();

		const groupW = (w - left - right) / 5;
		const barW = Math.min(34, groupW / 3);
		bars = [];
		links.forEach(function (l, i) {
			const g = l.link - 1;
			const isUp = l.dir === 'Uplink';
			const x = left + g * groupW + groupW / 2 + (isUp ? -barW - 2 : 2);
			const c = current(l);
			const y0 = y(0);
			const y1 = y(c.margin);
			let color = isUp ? COLORS.green : COLORS.yellow;
			if (c.margin < 0) color = COLORS.red;
			ctx.fillStyle = color;
			ctx.globalAlpha = (i === selected || i === hover) ? 1 : 0.8;
			ctx.fillRect(x, Math.min(y0, y1), barW, Math.abs(y1 - y0));
			ctx.globalAlpha = 1;
			if (i === selected) {
				ctx.strokeStyle = COLORS.ink;
				ctx.lineWidth = 2;
				ctx.strokeRect(x - 1, Math.min(y0, y1) - 1, barW + 2, Math.abs(y1 - y0) + 2);
			}
			// Worst-case tick for Link 4 downlink
			if (c.worst !== undefined) {
				ctx.strokeStyle = COLORS.red;
				ctx.lineWidth = 2;
				ctx.setLineDash([3, 3]);
				ctx.beginPath();
				ctx.moveTo(x - 4, y(c.worst));
				ctx.lineTo(x + barW + 4, y(c.worst));
				ctx.stroke();
				ctx.setLineDash([]);
			}
			ctx.fillStyle = COLORS.ink;
			ctx.font = 'bold 10px Arial, sans-serif';
			const label = (c.margin >= 0 ? '+' : '') + c.margin.toFixed(1);
			ctx.fillText(label, x + barW / 2 - ctx.measureText(label).width / 2, c.margin >= 0 ? y1 - 4 : y1 + 12);
			bars.push({ x: x, y: Math.min(y(yMax), y(yMin)), w: barW, h: plotH, i: i });
		});

		ctx.fillStyle = COLORS.ink;
		ctx.font = 'bold 12px Arial, sans-serif';
		for (let g = 0; g < 5; g++) {
			const label = 'Link ' + (g + 1);
			ctx.fillText(label, left + g * groupW + groupW / 2 - ctx.measureText(label).width / 2, h - bottom + 18);
		}
		ctx.font = '11px Arial, sans-serif';
		ctx.fillStyle = COLORS.green;
		ctx.fillRect(left, h - 16, 12, 10);
		ctx.fillStyle = COLORS.ink;
		ctx.fillText('Uplink', left + 16, h - 7);
		ctx.fillStyle = COLORS.yellow;
		ctx.fillRect(left + 70, h - 16, 12, 10);
		ctx.fillStyle = COLORS.ink;
		ctx.fillText('Downlink', left + 86, h - 7);
		ctx.fillStyle = COLORS.muted;
		ctx.fillText('Margin above required Eb/N₀ (dB)', w - 210, h - 7);
	}

	function showDetails() {
		const l = links[selected];
		const c = current(l);
		document.getElementById('link-title').textContent = 'Link ' + l.link + ' · ' + l.path;
		const rows = [
			['Direction', l.dir],
			['Band', l.band + ', ' + l.freq],
			['Range', l.range],
			['Data rate', l.rate],
			['EIRP', c.eirp.toFixed(1) + ' dBW'],
			['G/T', l.gt.toFixed(1) + ' dB/K'],
			['Eb/N₀ received', c.ebno.toFixed(1) + ' dB'],
			['Margin', (c.margin >= 0 ? '+' : '') + c.margin.toFixed(1) + ' dB']
		];
		if (c.worst !== undefined) rows.push(['Worst case (337.5 Mkm)', (c.worst >= 0 ? '+' : '') + c.worst.toFixed(1) + ' dB']);
		document.getElementById('link-details').innerHTML = rows.map(function (r, i) {
			let cls = '';
			if (i >= 7) cls = parseFloat(r[1]) >= 3 ? 'pass' : (parseFloat(r[1]) >= 0 ? '' : 'fail');
			return '<li>' + r[0] + ' <strong class="' + cls + '">' + r[1] + '</strong></li>';
		}).join('');
	}

	function barAt(event) {
		const rect = canvas.getBoundingClientRect();
		const mx = event.clientX - rect.left;
		for (let k = 0; k < bars.length; k++) {
			if (mx >= bars[k].x - 4 && mx <= bars[k].x + bars[k].w + 4) return bars[k].i;
		}
		return -1;
	}

	canvas.addEventListener('click', function (event) {
		const i = barAt(event);
		if (i >= 0) {
			selected = i;
			showDetails();
			draw();
		}
	});
	canvas.addEventListener('mousemove', function (event) {
		const i = barAt(event);
		canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
		if (i !== hover) {
			hover = i;
			draw();
		}
	});
	powerInput.addEventListener('input', function () {
		powerOut.textContent = powerInput.value + ' W';
		showDetails();
		draw();
	});
	window.addEventListener('resize', draw);
	showDetails();
	draw();
})();

/* =========================================================
   3. Payload trade study with adjustable weights
   ========================================================= */
(function () {
	const instruments = [
		{ name: 'Fluxgate magnetometer', measures: 'Vector magnetic field', scores: [5, 5, 4, 4] },
		{ name: 'Plasma analyzer', measures: 'Ion velocity and composition', scores: [5, 5, 3, 3] },
		{ name: 'Energetic particle detector', measures: 'Energetic particles', scores: [5, 4, 3, 3] },
		{ name: 'Langmuir probe', measures: 'Plasma density and temperature', scores: [4, 4, 5, 4] }
	];
	const ids = ['w-trl', 'w-perf', 'w-swap', 'w-cost'];
	const defaults = [35, 30, 20, 15];
	const inputs = ids.map(function (id) { return document.getElementById(id); });

	document.getElementById('trade-table').innerHTML = instruments.map(function (inst) {
		return '<tr><td>' + inst.name + '</td><td>' + inst.measures + '</td><td>' +
			inst.scores.join('</td><td>') + '</td></tr>';
	}).join('');

	function update() {
		const raw = inputs.map(function (input) { return parseFloat(input.value); });
		const total = raw.reduce(function (a, b) { return a + b; }, 0) || 1;
		const weights = raw.map(function (v) { return v / total; });
		ids.forEach(function (id, i) {
			document.getElementById(id + '-out').textContent = Math.round(weights[i] * 100) + '%';
		});
		const results = instruments.map(function (inst) {
			const score = inst.scores.reduce(function (sum, s, i) { return sum + s * weights[i]; }, 0);
			return { name: inst.name, score: score };
		}).sort(function (a, b) { return b.score - a.score; });
		document.getElementById('trade-bars').innerHTML = results.map(function (r, i) {
			return '<li class="' + (i === 0 ? 'is-best' : '') + '"><div class="bar-top"><span>' +
				(i + 1) + '. ' + r.name + '</span><strong>' + r.score.toFixed(2) + ' / 5</strong></div>' +
				'<div class="bar-track"><div class="bar-fill" style="width:' + (r.score / 5 * 100) + '%"></div></div></li>';
		}).join('');
	}

	inputs.forEach(function (input) { input.addEventListener('input', update); });
	document.getElementById('trade-reset').addEventListener('click', function () {
		inputs.forEach(function (input, i) { input.value = defaults[i]; });
		update();
	});
	update();
})();

/* =========================================================
   4. Mass budget and propellant choice
   ========================================================= */
(function () {
	const canvas = document.getElementById('mass-canvas');
	const subsystems = [
		{ name: 'Payload', kg: 423.5 },
		{ name: 'Power', kg: 402.62 },
		{ name: 'Structure', kg: 255.46 },
		{ name: 'Propulsion', kg: 120.78 },
		{ name: 'TT&C (comms)', kg: 77.75 },
		{ name: 'Thermal', kg: 40.26 },
		{ name: 'ADCS', kg: 40.26 },
		{ name: 'C&DH', kg: 27.77 }
	];
	const options = [
		{ name: 'Monopropellant (hydrazine)', isp: 230, low: 190.42, high: 197.43 },
		{ name: 'Bipropellant (NTO/MMH)', isp: 310, low: 138.91, high: 143.94 },
		{ name: 'Electric (ion)', isp: 1500, low: 26.63, high: 28.6 },
		{ name: 'Cold gas', isp: 80, low: 620, high: 646 }
	];
	const dry = subsystems.reduce(function (a, s) { return a + s.kg; }, 0);
	let choice = 1;
	let hover = -1;
	let rows = [];

	const chipRow = document.getElementById('prop-chips');
	options.forEach(function (o, i) {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'chip' + (i === choice ? ' is-active' : '');
		b.textContent = o.name;
		b.addEventListener('click', function () {
			choice = i;
			chipRow.querySelectorAll('.chip').forEach(function (c, k) { c.classList.toggle('is-active', k === i); });
			draw();
		});
		chipRow.appendChild(b);
	});

	function draw() {
		const o = options[choice];
		const items = subsystems.concat([{ name: 'Propellant', kg: o.high, prop: true }]);
		const view = setupCanvas(canvas, 0.6);
		const ctx = view.ctx;
		const w = view.width;
		const h = view.height;
		const labelW = Math.min(130, w * 0.32);
		const rowH = (h - 10) / items.length;
		const maxKg = 650;
		ctx.clearRect(0, 0, w, h);
		rows = [];
		items.forEach(function (it, i) {
			const y = 5 + i * rowH;
			const bw = (w - labelW - 70) * it.kg / maxKg;
			ctx.fillStyle = COLORS.ink;
			ctx.font = (i === hover ? 'bold ' : '') + '12px Arial, sans-serif';
			ctx.fillText(it.name, 4, y + rowH / 2 + 4);
			ctx.fillStyle = it.prop ? COLORS.gold : (i === hover ? COLORS.ink : COLORS.green);
			ctx.fillRect(labelW, y + 4, bw, rowH - 8);
			ctx.fillStyle = COLORS.muted;
			ctx.font = '11px Arial, sans-serif';
			const pct = it.prop ? '' : ' (' + (it.kg / dry * 100).toFixed(1) + '%)';
			ctx.fillText(Math.round(it.kg) + ' kg' + pct, labelW + bw + 6, y + rowH / 2 + 4);
			rows.push({ y: y, h: rowH, i: i });
		});

		const wetLow = dry + o.low;
		const wetHigh = dry + o.high;
		document.getElementById('mass-readout').innerHTML = [
			['Dry mass', Math.round(dry).toLocaleString() + ' kg'],
			['Specific impulse', o.isp + ' s'],
			['Propellant', Math.round(o.low) + '–' + Math.round(o.high) + ' kg'],
			['Wet mass', Math.round(wetLow).toLocaleString() + '–' + Math.round(wetHigh).toLocaleString() + ' kg'],
			['Propellant share of wet mass', (o.high / wetHigh * 100).toFixed(1) + '%']
		].map(function (r) { return '<li>' + r[0] + ' <strong>' + r[1] + '</strong></li>'; }).join('');
	}

	canvas.addEventListener('mousemove', function (event) {
		const rect = canvas.getBoundingClientRect();
		const my = event.clientY - rect.top;
		let found = -1;
		rows.forEach(function (r) { if (my >= r.y && my < r.y + r.h) found = r.i; });
		if (found !== hover) { hover = found; draw(); }
	});
	canvas.addEventListener('mouseleave', function () { hover = -1; draw(); });
	window.addEventListener('resize', draw);
	draw();
})();
