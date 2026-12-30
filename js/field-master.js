// Interactive parts of the Field Master page.

/* =========================================================
   1. V-n diagram
   ========================================================= */
(function () {
	const canvas = document.getElementById('vn-canvas');
	const speedInput = document.getElementById('vn-speed');

	// Values from our V-n diagram (design weight 18,115 lb)
	const VS = 65; // stall speed, kt
	const VA = 111.8; // maneuvering speed
	const VC = 131.1; // cruise speed
	const VD = 163.9; // dive speed
	const N_POS = 2.95;
	const N_NEG = -1.18;
	const VS_NEG = VC / Math.sqrt(-N_NEG); // negative stall curve reaches its limit at cruise speed

	let speed = 100;

	function posLimit(v) {
		return Math.min(Math.pow(v / VS, 2), N_POS);
	}

	function negLimit(v) {
		return Math.max(-Math.pow(v / VS_NEG, 2), N_NEG);
	}

	function draw() {
		const view = setupCanvas(canvas, 0.62);
		const ctx = view.ctx;
		const w = view.width;
		const h = view.height;
		const left = 44;
		const right = 14;
		const top = 14;
		const bottom = 40;
		const vMax = 175;
		const nMax = 3.5;
		const nMin = -1.6;
		function X(v) { return left + v / vMax * (w - left - right); }
		function Y(n) { return top + (nMax - n) / (nMax - nMin) * (h - top - bottom); }

		ctx.clearRect(0, 0, w, h);
		ctx.font = '11px Arial, sans-serif';

		// Grid
		for (let n = -1; n <= 3; n++) {
			ctx.strokeStyle = n === 0 ? COLORS.ink : COLORS.line;
			ctx.lineWidth = n === 0 ? 1.5 : 1;
			ctx.beginPath();
			ctx.moveTo(left, Y(n));
			ctx.lineTo(w - right, Y(n));
			ctx.stroke();
			ctx.fillStyle = COLORS.muted;
			ctx.fillText(n, left - 18, Y(n) + 4);
		}
		for (let v = 0; v <= 175; v += 25) {
			ctx.fillStyle = COLORS.muted;
			ctx.fillText(v, X(v) - 8, h - bottom + 16);
		}
		ctx.fillText('Equivalent airspeed (kt)', w / 2 - 60, h - 6);
		ctx.save();
		ctx.translate(12, h / 2 + 30);
		ctx.rotate(-Math.PI / 2);
		ctx.fillText('Load factor n', 0, 0);
		ctx.restore();

		// Safe flight envelope (shaded)
		ctx.beginPath();
		ctx.moveTo(X(0), Y(0));
		for (let v = 0; v <= VD; v += 0.5) ctx.lineTo(X(v), Y(posLimit(v)));
		ctx.lineTo(X(VD), Y(N_POS));
		ctx.lineTo(X(VD), Y(N_NEG));
		for (let v = VD; v >= 0; v -= 0.5) ctx.lineTo(X(v), Y(negLimit(v)));
		ctx.closePath();
		ctx.fillStyle = 'rgba(29, 91, 80, 0.14)';
		ctx.fill();

		// Stall curves
		ctx.lineWidth = 2.5;
		ctx.strokeStyle = COLORS.red;
		ctx.beginPath();
		for (let v = 0; v <= VA; v += 0.5) ctx.lineTo(X(v), Y(Math.pow(v / VS, 2)));
		ctx.stroke();
		ctx.strokeStyle = COLORS.blue;
		ctx.beginPath();
		for (let v = 0; v <= VC; v += 0.5) ctx.lineTo(X(v), Y(-Math.pow(v / VS_NEG, 2)));
		ctx.stroke();

		// Structural limits and dive speed
		ctx.strokeStyle = COLORS.ink;
		ctx.beginPath();
		ctx.moveTo(X(VA), Y(N_POS));
		ctx.lineTo(X(VD), Y(N_POS));
		ctx.lineTo(X(VD), Y(N_NEG));
		ctx.lineTo(X(VC), Y(N_NEG));
		ctx.stroke();

		// Key speeds
		[[VS, 'Vs'], [VA, 'Va'], [VC, 'Vc'], [VD, 'Vd']].forEach(function (s) {
			ctx.strokeStyle = 'rgba(23,32,30,0.35)';
			ctx.setLineDash([3, 4]);
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(X(s[0]), Y(nMax));
			ctx.lineTo(X(s[0]), Y(nMin));
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.fillStyle = COLORS.ink;
			ctx.font = 'bold 11px Arial, sans-serif';
			ctx.fillText(s[1], X(s[0]) + 3, Y(nMax) + 12);
		});

		// Current speed marker
		const p = speed <= VD ? posLimit(speed) : 0;
		const q = speed <= VD ? negLimit(speed) : 0;
		ctx.strokeStyle = COLORS.gold;
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.moveTo(X(speed), Y(q));
		ctx.lineTo(X(speed), Y(p));
		ctx.stroke();
		[p, q].forEach(function (n) {
			ctx.fillStyle = COLORS.gold;
			ctx.beginPath();
			ctx.arc(X(speed), Y(n), 5, 0, Math.PI * 2);
			ctx.fill();
		});
		ctx.fillStyle = COLORS.ink;
		ctx.font = 'bold 12px Arial, sans-serif';
		ctx.fillText('+' + p.toFixed(2), X(speed) + 8, Y(p) - 6);
		ctx.fillText(q.toFixed(2), X(speed) + 8, Y(q) + 16);

		// Readouts
		document.getElementById('vn-speed-out').textContent = speed + ' kt';
		document.getElementById('vn-pos').textContent = '+' + p.toFixed(2);
		document.getElementById('vn-neg').textContent = q.toFixed(2);
		let limit;
		if (speed < VS) limit = 'Below stall speed in level flight';
		else if (speed < VA) limit = 'Wing stall (aerodynamic)';
		else limit = 'Structure (n = +2.95)';
		document.getElementById('vn-limit').textContent = limit;
		const bank = p > 1 ? Math.acos(1 / p) * 180 / Math.PI : 0;
		document.getElementById('vn-bank').textContent = p > 1 ? bank.toFixed(0) + '° bank' : 'Cannot hold level flight';

		canvas._toSpeed = function (px) { return (px - left) / (w - left - right) * vMax; };
	}

	function setSpeed(v) {
		speed = Math.round(Math.max(0, Math.min(VD, v)));
		speedInput.value = speed;
		draw();
	}

	speedInput.addEventListener('input', function () { setSpeed(parseFloat(speedInput.value)); });
	canvas.addEventListener('pointermove', function (event) {
		const rect = canvas.getBoundingClientRect();
		setSpeed(canvas._toSpeed(event.clientX - rect.left));
	});
	window.addEventListener('resize', draw);
	draw();
})();

/* =========================================================
   2. Animated hold pattern
   ========================================================= */
(function () {
	const canvas = document.getElementById('hold-canvas');
	const V = 133 * 0.5144; // 133 kt in m/s
	const RATE = 3 * Math.PI / 180; // 3 degrees per second
	const R = V / RATE; // turn radius, m
	const LEG = V * 60; // one-minute straight leg, m
	const LAP = 240; // seconds per full racetrack
	const trail = [];
	let start = null;

	// Where the aircraft is at time t (seconds) in the pattern.
	function stateAt(t) {
		t = t % LAP;
		if (t < 60) return { x: t * V, y: 0, hdg: 90, phase: 'Straight leg' };
		if (t < 120) {
			const a = (t - 60) * RATE;
			return { x: LEG + R * Math.sin(a), y: R - R * Math.cos(a), hdg: 90 - a * 180 / Math.PI, phase: 'Left turn, 180°' };
		}
		if (t < 180) return { x: LEG - (t - 120) * V, y: 2 * R, hdg: 270, phase: 'Straight leg' };
		const a = (t - 180) * RATE;
		return { x: -R * Math.sin(a), y: R + R * Math.cos(a), hdg: 270 - a * 180 / Math.PI, phase: 'Left turn, 180°' };
	}

	function frame(now) {
		if (!canvas.offsetParent) { requestAnimationFrame(frame); return; } // hidden tab
		if (start === null) start = now;
		const t = (now - start) / 1000 * 12; // 12x real time
		const view = setupCanvas(canvas, 0.55);
		const ctx = view.ctx;
		const w = view.width;
		const h = view.height;
		const pad = 30;
		const spanX = LEG + 2 * R;
		const spanY = 2 * R;
		const scale = Math.min((w - 2 * pad) / spanX, (h - 2 * pad) / spanY);
		const ox = (w - spanX * scale) / 2 + R * scale;
		const oy = (h + spanY * scale) / 2;
		function S(p) { return { x: ox + p.x * scale, y: oy - p.y * scale }; }

		ctx.clearRect(0, 0, w, h);
		// Planned path
		ctx.strokeStyle = COLORS.line;
		ctx.lineWidth = 8;
		ctx.beginPath();
		for (let k = 0; k <= LAP; k += 1) {
			const p = S(stateAt(k));
			if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
		}
		ctx.stroke();

		// Trail
		const s = stateAt(t);
		trail.push(S(s));
		if (trail.length > 90) trail.shift();
		ctx.strokeStyle = COLORS.green;
		ctx.lineWidth = 2.5;
		ctx.beginPath();
		trail.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
		ctx.stroke();

		// Aircraft arrow
		const p = S(s);
		const ang = (90 - s.hdg) * Math.PI / 180;
		ctx.save();
		ctx.translate(p.x, p.y);
		ctx.rotate(-ang);
		ctx.fillStyle = COLORS.ink;
		ctx.beginPath();
		ctx.moveTo(12, 0);
		ctx.lineTo(-8, -8);
		ctx.lineTo(-4, 0);
		ctx.lineTo(-8, 8);
		ctx.closePath();
		ctx.fill();
		ctx.restore();

		ctx.fillStyle = COLORS.muted;
		ctx.font = '11px Arial, sans-serif';
		ctx.fillText('Turn radius ≈ ' + (R / 1000).toFixed(2) + ' km · straight leg ≈ ' + (LEG / 1000).toFixed(1) + ' km · 12× speed', 10, h - 8);

		const tl = t % LAP;
		document.getElementById('hold-phase').textContent = s.phase;
		document.getElementById('hold-time').textContent = Math.floor(tl) + ' s of 240 s';
		document.getElementById('hold-heading').textContent = (((Math.round(s.hdg) % 360) + 360) % 360) + '°';
		requestAnimationFrame(frame);
	}
	requestAnimationFrame(frame);
})();

/* =========================================================
   3. Spray system step-through
   ========================================================= */
(function () {
	const steps = [
		['Loading', 'Dry lock connection', 'The loading hose connects here. Its internal mechanism stops any drips when the hose comes off, and a manual on/off valve adds a second layer of protection against backflow and leaks.'],
		['Loading', 'Fill tube and hopper', 'From the dry lock, a tube routes the liquid up into the bottom of the main hopper. A full hopper is the volume that feeds the rest of the system in flight.'],
		['Pressure', 'Air-driven pump', 'Mounted outside the aircraft and spun entirely by the airflow. It draws fluid from the hopper, pressurizes it and sends it to the spray booms. It is the heart of the pressure side.'],
		['Control', 'Spray handle and suck-back valve', 'The pilot\'s spray handle moves a valve that opens and closes the booms. When closed, it redirects flow back toward the hopper, pulling a slight suction that stops dripping in turns.'],
		['Release', 'Boom caps and diaphragms', 'Each boom cap holds a small spring-loaded rubber diaphragm. Spray pressure lifts it so fluid can exit, and it reseats the instant pressure drops. This is the second anti-drip feature.'],
		['Accuracy', 'GPS flow control', 'Headwinds and tailwinds change ground speed between passes. The flow control unit reads GPS and adjusts output continuously, so the application rate the pilot set stays even across the whole field.'],
		['Aerodynamics', 'The cost of spraying', 'Booms, caps, hoses and the pump add parasite drag, and the pump takes a little thrust. As the hopper empties the center of gravity can shift, needing more trim on long runs. Shutting off flow in turns keeps the wing clean and avoids asymmetric disturbances.']
	];
	const nav = document.getElementById('spray-nav');
	let index = 0;

	steps.forEach(function (s, i) {
		const b = document.createElement('button');
		b.type = 'button';
		b.textContent = i + 1;
		b.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + s[1]);
		b.addEventListener('click', function () { show(i); });
		nav.appendChild(b);
	});

	function show(i) {
		index = (i + steps.length) % steps.length;
		document.getElementById('spray-kicker').textContent = 'Step ' + (index + 1) + ' of ' + steps.length + ' · ' + steps[index][0];
		document.getElementById('spray-title').textContent = steps[index][1];
		document.getElementById('spray-text').textContent = steps[index][2];
		nav.querySelectorAll('button').forEach(function (b, k) { b.classList.toggle('is-active', k === index); });
	}

	document.getElementById('spray-prev').addEventListener('click', function () { show(index - 1); });
	document.getElementById('spray-next').addEventListener('click', function () { show(index + 1); });
	show(0);
})();

/* =========================================================
   4. Risk matrix
   ========================================================= */
(function () {
	// [phase, hazard, code, effect, mitigation] from our risk assessment table
	const hazards = [
		['Preflight', 'Improper preflight inspection', 'B2', 'Missed defects leading to malfunction or loss of control', 'Standardized checklists, double verification, control lock flags'],
		['Preflight', 'Chemical loading exposure', 'B3', 'Health hazards or cockpit contamination', 'PPE, proper loading tools, containment'],
		['Preflight', 'Fuel contamination', 'C2', 'Engine failure', 'Fuel draining procedure, filtered refuel equipment'],
		['Preflight', 'Overweight or aft CG', 'B1', 'Instability or inability to rotate, causing a crash', 'Weight and balance worksheet, strict hopper load limits'],
		['Preflight', 'Weather misjudgment', 'C3', 'Winds affecting low-altitude stability', 'Updated weather briefings, gust restrictions'],
		['Taxi and takeoff', 'Runway overrun', 'B2', 'Failure to lift off, runway departure', 'Performance calculations, runway margins'],
		['Taxi and takeoff', 'Loss of directional control', 'C3', 'Runway excursion or ground loop', 'Crosswind limits, surface inspections'],
		['Taxi and takeoff', 'Obstacle strike on departure', 'C2', 'Collision with trees or wires during climb', 'Marked departure paths, obstacle charting'],
		['Climb-out', 'Engine power loss on climb', 'C1', 'Forced landing shortly after liftoff', 'Engine trend monitoring, climb over open terrain'],
		['Climb-out', 'High density altitude', 'B3', 'Reduced climb rate and obstacle clearance', 'Temperature and wind limits, climb gradient procedures'],
		['Transit to field', 'Weather encounter', 'C3', 'Turbulence or shear causing instability', 'Updated forecasts, en-route adjustments'],
		['Transit to field', 'Bird strike', 'D2', 'Prop or windshield damage', 'Avoid bird corridors, reinforced windshield'],
		['Transit to field', 'Airspace incursion', 'D3', 'Conflict with nearby traffic', 'GPS boundaries, radio calls'],
		['Low-level spraying', 'Wire strike or obstacle collision', 'A1', 'Catastrophic loss of aircraft at low level', 'Obstacle mapping, GPS alerts'],
		['Low-level spraying', 'Controlled flight into rising terrain', 'B1', 'Terrain impact during a spray pass', 'Terrain awareness, minimum altitude floors'],
		['Low-level spraying', 'Pilot chemical exposure', 'C3', 'Health impacts reducing pilot performance', 'Sealed cockpit, PPE'],
		['Low-level spraying', 'Accelerated stall in turnarounds', 'B2', 'Loss of control in tight turns', 'Bank angle limits, stall warning systems'],
		['Descent and approach', 'Controlled flight into terrain on descent', 'B1', 'Terrain or obstacle impact entering the pattern', 'Predefined approach corridor, terrain awareness'],
		['Descent and approach', 'Midair collision in pattern', 'D2', 'Conflict with other aircraft', 'ADS-B, CTAF radio calls'],
		['Descent and approach', 'High sink-rate undershoot', 'C2', 'Impact below the runway threshold', 'Stabilized approach rules'],
		['Hopper dump', 'Uncommanded jettison', 'C2', 'Sudden CG shift causing instability', 'Guarded jettison switches'],
		['Hopper dump', 'Failed jettison mechanism', 'D3', 'Overweight landing', 'Redundant linkage checks'],
		['Refuel and reload', 'Cross-contamination', 'B2', 'Engine issues or chemical reactions', 'Segregated fueling and loading systems'],
		['Refuel and reload', 'Spray tank over-pressurization', 'C3', 'Rupture or injury', 'Relief valves, trained loaders'],
		['Ground movement', 'Prop strike', 'B1', 'Severe injury or fatality', 'Prop-clear zones, marshalling procedures'],
		['Ground movement', 'Slips and trips', 'C3', 'Minor injuries', 'Anti-slip mats, marked walkways'],
		['Maintenance', 'Electrical short during servicing', 'C2', 'Fire hazard', 'Lockout/tag-out, insulated tools'],
		['Maintenance', 'Incorrect part installation', 'B1', 'In-flight control or structural failure', 'Double inspection, torque marking'],
		['Ferry flight', 'Fuel exhaustion', 'D2', 'Engine-out during transit', 'Fuel reserve planning'],
		['Ferry flight', 'Navigation error', 'D3', 'Route deviation', 'GPS redundancy'],
		['Emergencies', 'Pilot spatial disorientation', 'C1', 'Loss of control in an emergency', 'Emergency and simulator training'],
		['Emergencies', 'Communication failure', 'D2', 'Unable to coordinate an emergency landing', 'Backup handheld radio'],
		['Environment', 'Spray drift into unintended areas', 'B3', 'Crop damage, regulatory issues', 'Drift-reduction nozzles, wind limits'],
		['Environment', 'Chemical leak in storage', 'C3', 'Environmental contamination', 'EPA-compliant storage, secondary containment']
	];
	const probs = [['A', 'Frequent'], ['B', 'Probable'], ['C', 'Occasional'], ['D', 'Remote'], ['E', 'Improbable']];
	const sevs = [['1', 'Catastrophic'], ['2', 'Critical'], ['3', 'Marginal'], ['4', 'Negligible']];
	const high = ['A1', 'A2', 'B1', 'B2', 'C1'];
	const medium = ['A3', 'B3', 'C2', 'C3', 'D1', 'D2', 'A4'];

	const grid = document.getElementById('risk-grid');
	const detail = document.getElementById('risk-detail');
	let html = '<div class="risk-row"><div class="risk-label">Probability ↓ / Severity →</div>' +
		sevs.map(function (s) { return '<div class="risk-label">' + s[0] + ' · ' + s[1] + '</div>'; }).join('') + '</div>';
	probs.forEach(function (p) {
		html += '<div class="risk-row"><div class="risk-label">' + p[0] + ' · ' + p[1] + '</div>';
		sevs.forEach(function (s) {
			const code = p[0] + s[0];
			const count = hazards.filter(function (hz) { return hz[2] === code; }).length;
			const level = high.indexOf(code) >= 0 ? 'risk-high' : (medium.indexOf(code) >= 0 ? 'risk-medium' : 'risk-low');
			html += '<button type="button" class="risk-cell ' + level + '" data-code="' + code + '"' + (count ? '' : ' disabled') +
				' aria-label="' + code + ': ' + count + ' hazards">' + code + '<span>' + (count || '·') + '</span></button>';
		});
		html += '</div>';
	});
	grid.innerHTML = html;

	function show(code) {
		grid.querySelectorAll('.risk-cell').forEach(function (c) { c.classList.toggle('is-active', c.dataset.code === code); });
		const list = hazards.filter(function (hz) { return hz[2] === code; });
		detail.innerHTML = '<h3>' + code + ': ' + list.length + ' hazard' + (list.length === 1 ? '' : 's') + '</h3>' +
			'<div class="table-wrap"><table><thead><tr><th>Phase</th><th>Hazard</th><th>Effect</th><th>Mitigation</th></tr></thead><tbody>' +
			list.map(function (hz) { return '<tr><td>' + hz[0] + '</td><td>' + hz[1] + '</td><td>' + hz[3] + '</td><td>' + hz[4] + '</td></tr>'; }).join('') +
			'</tbody></table></div>';
	}

	grid.addEventListener('click', function (event) {
		const cell = event.target.closest('.risk-cell');
		if (cell && !cell.disabled) show(cell.dataset.code);
	});
	show('B1');
})();
