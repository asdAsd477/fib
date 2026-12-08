class Tesseract {
	constructor() {
		this.canvas = document.querySelector('.tesseract__canvas');
		if (!this.canvas) return;
		this.context = this.canvas.getContext('2d');
		if (!this.context) return;
		this.color = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
		this.button = document.querySelector('.tesseract__button');
		this.vertices = [];
		this.edges = [];
		this.yaw = -.55;
		this.pitch = .34;
		this.phase = 0;
		this.last = 0;
		this.active = false;
		this.interactive = false;
		this.paused = false;
		this.pointer = null;
		this.createGeometry();
		this.draw();
		document.addEventListener('resume:slide-change', event => this.onState(event.detail));
		document.addEventListener('visibilitychange', () => this.update());
		this.button.addEventListener('click', () => this.togglePause());
		this.canvas.addEventListener('keydown', event => this.onKeyDown(event));
		this.canvas.addEventListener('pointerdown', event => this.onPointerDown(event));
		this.canvas.addEventListener('pointermove', event => this.onPointerMove(event));
		this.canvas.addEventListener('pointerup', () => { this.pointer = null; });
		this.canvas.addEventListener('pointercancel', () => { this.pointer = null; });
		this.canvas.addEventListener('lostpointercapture', () => { this.pointer = null; });
	}

	createGeometry() {
		for (let index = 0; index < 16; index++) {
			this.vertices.push([0, 1, 2, 3].map(axis => index & (1 << axis) ? 1 : -1));
			for (let axis = 0; axis < 4; axis++) {
				const end = index ^ (1 << axis);
				if (index < end) this.edges.push([index, end, axis]);
			}
		}
	}

	rotate(a, b, angle) {
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		return [a * cos - b * sin, a * sin + b * cos];
	}

	project(vertex, size, centerX, centerY) {
		const xw = this.rotate(vertex[0], vertex[3], this.phase + .17);
		const yw = this.rotate(vertex[1], xw[1], 0); // this.phase * .57 + .11
		const projection4d = 3.6 / (3.6 - yw[1]);
		const xz = this.rotate(xw[0] * projection4d, vertex[2] * projection4d, this.yaw);
		const yz = this.rotate(yw[0] * projection4d, xz[1], this.pitch);
		const projection3d = 6 / (6 - yz[1]);
		return [centerX + xz[0] * projection3d * size, centerY - yz[0] * projection3d * size];
	}

	draw() {
		const context = this.context;
		const width = this.canvas.width;
		const height = this.canvas.height;
		const points = this.vertices.map(vertex => this.project(vertex, 1, 0, 0));
		const extent = Math.max(...points.map(point => Math.max(Math.abs(point[0]), Math.abs(point[1]))));
		// Fit extreme projections too, with at least 5% padding on each side.
		// const size = Math.min(width, height) * Math.min(.26, .45 / extent);
		const size = 90;
		points.forEach(point => { point[0] = width / 2 + point[0] * size; point[1] = height / 2 + point[1] * size; });
		context.clearRect(0, 0, width, height);
		context.strokeStyle = this.color;
		context.lineWidth = 1.5;
		this.edges.forEach(([start, end, axis]) => {
			context.globalAlpha = axis === 3 ? .35 : .76;
			context.beginPath();
			context.moveTo(points[start][0], points[start][1]);
			context.lineTo(points[end][0], points[end][1]);
			context.stroke();
		});
		context.globalAlpha = 1;
	}

	onState(state) {
		const section = this.canvas.closest('.section');
		this.active = state.spiral && state.motion;
		this.interactive = !state.spiral || (!state.moving && state.card === section);
		const canInteract = this.interactive;
		this.canvas.tabIndex = canInteract ? 0 : -1;
		const available = this.active || (!state.spiral && state.motion);
		this.button.disabled = !available;
		this.running = this.active ? !this.paused : available && this.manualSpin;
		this.update();
	}

	update() {
		this.button.classList.toggle('tesseract__button--paused', !this.running);
		this.button.setAttribute('aria-label', this.running ? 'Остановить вращение' : 'Продолжить вращение');
		this.button.title = this.button.getAttribute('aria-label');
		if (this.running && !document.hidden) {
			if (!this.frame) this.frame = requestAnimationFrame(now => this.animate(now));
		} else {
			cancelAnimationFrame(this.frame);
			this.frame = 0;
			this.last = 0;
		}
	}

	animate(now) {
		if (this.last) this.phase += Math.min(40, now - this.last) * .00042;
		this.last = now;
		this.draw();
		this.frame = requestAnimationFrame(time => this.animate(time));
	}

	togglePause() {
		this.running = !this.running;
		if (this.active) this.paused = !this.running;
		else this.manualSpin = this.running;
		this.update();
	}

	onKeyDown(event) {
		const offset = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[event.key];
		if (!offset) return;
		event.preventDefault();
		this.yaw -= offset[0];
		this.pitch += offset[1];
		this.draw();
	}

	onPointerDown(event) {
		if (event.button !== 0 || !this.interactive) return;
		this.canvas.focus({ preventScroll: true });
		this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
		this.canvas.setPointerCapture(event.pointerId);
	}

	onPointerMove(event) {
		if (!this.pointer || this.pointer.id !== event.pointerId) return;
		this.yaw -= (event.clientX - this.pointer.x) * .012;
		this.pitch += (event.clientY - this.pointer.y) * .012;
		this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
		this.draw();
	}
}

new Tesseract();
