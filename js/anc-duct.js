// Live PID tuner for the active noise control duct.
// The plant is a second-order system: y'' + 2ζωn y' + ωn² y = ωn² (disturbance + control)

(function () {
	const plants = [
		{ wn: 1250, twoZetaWn: 455 }, // System 1: base
		{ wn: 883, twoZetaWn: 227.5 }, // System 2: double mass
		{ wn: 1250, twoZetaWn: 910 } // System 3: double damping
	];
	let plant = plants[0];

	const kpInput = document.getElementById('kp');
	const kiInput = document.getElementById('ki');
	const kdInput = document.getElementById('kd');
	const stepCanvas = document.getElementById('step-canvas');
	const bodeCanvas = document.getElementById('bode-canvas');

	const T_END = 0.03; // seconds shown
	const DT = 2e-6; // simulation time step

	// Simulate a unit step disturbance with the RK4 method.
	// Returns sampled pressure values for plotting.
	function simulate(kp, ki, kd, controlled) {
		const wn2 = plant.wn * plant.wn;
		const c = plant.twoZetaWn;
		let y = 0;
		let v = 0;
		let integral = 0;
		const out = [];
		const sampleEvery = 50;
		const steps = Math.round(T_END / DT);

		function deriv(s) {
			const u = controlled ? -(kp * s[0] + ki * s[2] + kd * s[1]) : 0;
			const acc = wn2 * (1 + u) - c * s[1] - wn2 * s[0];
			return [s[1], acc, s[0]];
		}

		for (let i = 0; i <= steps; i++) {
			if (i % sampleEvery === 0) out.push(y);
			const s = [y, v, integral];
			const k1 = deriv(s);
			const k2 = deriv(s.map(function (x, j) { return x + k1[j] * DT / 2; }));
			const k3 = deriv(s.map(function (x, j) { return x + k2[j] * DT / 2; }));
			const k4 = deriv(s.map(function (x, j) { return x + k3[j] * DT; }));
			y += DT / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
			v += DT / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
			integral += DT / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
			if (!isFinite(y) || Math.abs(y) > 1e6) break; // unstable
		}
		return out;
	}

	// Closed-loop stability from the characteristic equation
	// s³ + a2 s² + a1 s + a0 (Routh-Hurwitz test)
	function isStable(kp, ki, kd) {
		const wn2 = plant.wn * plant.wn;
		const a2 = plant.twoZetaWn + wn2 * kd;
		const a1 = wn2 * (1 + kp);
		const a0 = wn2 * ki;
		if (ki === 0) return a2 > 0 && a1 > 0;
		return a2 > 0 && a1 > 0 && a0 > 0 && a2 * a1 > a0;
	}

	function drawStep(open, closed) {
		const view = setupCanvas(stepCanvas, 0.48);
		const ctx = view.ctx;
		const w = view.width;
		const h = view.height;
		const left = 44;
		const right = 12;
		const top = 14;
		const bottom = 34;
		const all = open.concat(closed.filter(function (x) { return isFinite(x); }));
		let yMax = Math.min(Math.max.apply(null, all) * 1.1, 3);
		let yMin = Math.max(Math.min.apply(null, all.concat([0])) * 1.1, -3);
		if (yMax - yMin < 0.5) yMax = yMin + 0.5;
		function X(i, n) { return left + i / (n - 1) * (w - left - right); }
		function Y(v) { return top + (yMax - Math.max(yMin, Math.min(yMax, v))) / (yMax - yMin) * (h - top - bottom); }

		ctx.clearRect(0, 0, w, h);
		ctx.font = '11px Arial, sans-serif';
		ctx.strokeStyle = COLORS.line;
		ctx.fillStyle = COLORS.muted;
		const stepY = (yMax - yMin) > 2 ? 1 : 0.5;
		for (let v = Math.ceil(yMin / stepY) * stepY; v <= yMax; v += stepY) {
			ctx.strokeStyle = Math.abs(v) < 1e-9 ? COLORS.ink : COLORS.line;
			ctx.beginPath();
			ctx.moveTo(left, Y(v));
			ctx.lineTo(w - right, Y(v));
			ctx.stroke();
			ctx.fillText(v.toFixed(1), 8, Y(v) + 4);
		}
		for (let ms = 0; ms <= 30; ms += 5) {
			const label = ms + ' ms';
			const lx = left + ms / 30 * (w - left - right) - 12;
			ctx.fillText(label, Math.min(lx, w - right - ctx.measureText(label).width), h - bottom + 16);
		}
		ctx.fillText('Normalized pressure at the microphone', left + 6, top + 10);

		function line(data, color, width) {
			ctx.strokeStyle = color;
			ctx.lineWidth = width;
			ctx.beginPath();
			data.forEach(function (v, i) {
				if (i === 0) ctx.moveTo(X(i, data.length), Y(v)); else ctx.lineTo(X(i, data.length), Y(v));
			});
			ctx.stroke();
		}
		line(open, '#9aa49f', 2);
		line(closed, COLORS.gold, 3);

		ctx.fillStyle = '#9aa49f';
		ctx.fillRect(w - 170, top + 6, 12, 4);
		ctx.fillStyle = COLORS.ink;
		ctx.fillText('No control', w - 154, top + 11);
		ctx.fillStyle = COLORS.gold;
		ctx.fillRect(w - 88, top + 6, 12, 4);
		ctx.fillStyle = COLORS.ink;
		ctx.fillText('With PID', w - 72, top + 11);
	}

	// Magnitude of the disturbance-to-pressure response at frequency w (rad/s)
	function magnitude(w, kp, ki, kd, controlled) {
		const wn2 = plant.wn * plant.wn;
		// Gp = wn2 / (wn2 - w² + j c w)
		const dr = wn2 - w * w;
		const di = plant.twoZetaWn * w;
		const den2 = dr * dr + di * di;
		const gr = wn2 * dr / den2;
		const gi = -wn2 * di / den2;
		if (!controlled) return Math.hypot(gr, gi);
		// C = kp + j(kd w - ki / w)
		const cr = kp;
		const ci = kd * w - ki / w;
		// 1 + C·Gp
		const lr = 1 + cr * gr - ci * gi;
		const li = cr * gi + ci * gr;
		return Math.hypot(gr, gi) / Math.hypot(lr, li);
	}

	function drawBode(kp, ki, kd) {
		const view = setupCanvas(bodeCanvas, 0.42);
		const ctx = view.ctx;
		const w = view.width;
		const h = view.height;
		const left = 44;
		const right = 12;
		const top = 14;
		const bottom = 34;
		const logMin = 1;
		const logMax = 5;
		const dbMin = -80;
		const dbMax = 20;
		function X(lw) { return left + (lw - logMin) / (logMax - logMin) * (w - left - right); }
		function Y(db) { return top + (dbMax - Math.max(dbMin, Math.min(dbMax, db))) / (dbMax - dbMin) * (h - top - bottom); }

		ctx.clearRect(0, 0, w, h);
		ctx.font = '11px Arial, sans-serif';
		for (let db = dbMin; db <= dbMax; db += 20) {
			ctx.strokeStyle = db === 0 ? COLORS.ink : COLORS.line;
			ctx.beginPath();
			ctx.moveTo(left, Y(db));
			ctx.lineTo(w - right, Y(db));
			ctx.stroke();
			ctx.fillStyle = COLORS.muted;
			ctx.fillText(db + ' dB', 2, Y(db) + 4);
		}
		for (let p = logMin; p <= logMax; p++) {
			ctx.fillText('10' + ['⁰', '¹', '²', '³', '⁴', '⁵'][p], X(p) - 8, h - bottom + 16);
		}
		ctx.fillText('Frequency (rad/s)', w / 2 - 40, h - 4);
		ctx.fillText('Disturbance → pressure, magnitude', left + 6, top + 10);

		// Shade the cut-on limit
		ctx.fillStyle = 'rgba(176, 65, 46, 0.08)';
		ctx.fillRect(X(Math.log10(3430)), top, w - right - X(Math.log10(3430)), h - top - bottom);
		ctx.fillStyle = COLORS.red;
		ctx.fillText('beyond plane-wave limit', X(Math.log10(3430)) + 4, h - bottom - 6);

		[[false, '#9aa49f', 2], [true, COLORS.gold, 3]].forEach(function (cfg) {
			ctx.strokeStyle = cfg[1];
			ctx.lineWidth = cfg[2];
			ctx.beginPath();
			for (let k = 0; k <= 400; k++) {
				const lw = logMin + (logMax - logMin) * k / 400;
				const db = 20 * Math.log10(magnitude(Math.pow(10, lw), kp, ki, kd, cfg[0]));
				if (k === 0) ctx.moveTo(X(lw), Y(db)); else ctx.lineTo(X(lw), Y(db));
			}
			ctx.stroke();
		});
	}

	function update() {
		const kp = parseFloat(kpInput.value);
		const ki = parseFloat(kiInput.value);
		const kd = parseFloat(kdInput.value);
		document.getElementById('kp-out').textContent = kp.toFixed(1);
		document.getElementById('ki-out').textContent = ki.toLocaleString();
		document.getElementById('kd-out').textContent = kd.toFixed(4);

		const open = simulate(0, 0, 0, false);
		const closed = simulate(kp, ki, kd, true);
		const stable = isStable(kp, ki, kd);
		drawStep(open, closed);
		drawBode(kp, ki, kd);

		const stableEl = document.getElementById('r-stable');
		stableEl.textContent = stable ? 'Yes' : 'No, unstable';
		stableEl.className = stable ? 'pass' : 'fail';

		const openPeak = Math.max.apply(null, open.map(Math.abs));
		const closedPeak = Math.max.apply(null, closed.map(function (x) { return isFinite(x) ? Math.abs(x) : 1e9; }));
		const peakEl = document.getElementById('r-peak');
		peakEl.textContent = stable ? Math.round(closedPeak / openPeak * 100) + '%' : '–';

		// Settling: last time |y| was above 2% of the uncontrolled final value (1)
		let lastOut = 0;
		closed.forEach(function (v, i) { if (Math.abs(v) > 0.02) lastOut = i; });
		const settleMs = lastOut / (closed.length - 1) * T_END * 1000;
		const settleEl = document.getElementById('r-settle');
		if (!stable || lastOut >= closed.length - 1) {
			settleEl.textContent = '> 30 ms';
			settleEl.className = 'fail';
		} else {
			settleEl.textContent = settleMs.toFixed(1) + ' ms';
			settleEl.className = settleMs < 100 ? 'pass' : 'fail';
		}

		const final = closed[closed.length - 1];
		document.getElementById('r-ss').textContent = stable && isFinite(final) ? (Math.abs(final) * 100).toFixed(1) + '%' : '–';

		const amp = kp + 1250 * kd + ki / 1250;
		const ampEl = document.getElementById('r-amp');
		ampEl.textContent = amp.toFixed(0) + ' V/Pa';
		ampEl.className = amp <= 130 ? 'pass' : 'fail';
	}

	function setGains(kp, ki, kd) {
		kpInput.value = kp;
		kiInput.value = ki;
		kdInput.value = kd;
		update();
	}

	[kpInput, kiInput, kdInput].forEach(function (input) { input.addEventListener('input', update); });
	document.getElementById('gains-ours').addEventListener('click', function () { setGains(15, 20000, 0.0051); });
	document.getElementById('gains-p').addEventListener('click', function () { setGains(15, 0, 0); });
	document.getElementById('gains-wild').addEventListener('click', function () { setGains(40, 60000, 0.0003); });

	document.getElementById('plant-chips').addEventListener('click', function (event) {
		const chip = event.target.closest('[data-plant]');
		if (!chip) return;
		plant = plants[parseInt(chip.dataset.plant, 10)];
		this.querySelectorAll('.chip').forEach(function (c) { c.classList.toggle('is-active', c === chip); });
		update();
	});

	window.addEventListener('resize', update);
	update();
})();
