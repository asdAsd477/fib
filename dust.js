class Dust {
	constructor() {
		this.canvas = document.querySelector('.dust');
		this.context = this.canvas.getContext('2d');
		if (!this.context) return;
		this.color = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
		this.stage = document.querySelector('[data-resume]');
		this.sections = Array.from(this.stage.children);
		document.addEventListener('resume:slide-change', event => this.update(event.detail));
		document.addEventListener('resume:edge', event => {
			// if (event.detail.first && this.state.spiral) this.start(true);
		});
		window.addEventListener('pointermove', event => {
			if (!this.running || event.pointerType === 'touch') return;
			const rect = this.canvas.getBoundingClientRect();
			this.pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
		});
		document.documentElement.addEventListener('pointerleave', () => { this.pointer = null; });
		document.addEventListener('visibilitychange', () => this.schedule());
	}
	update(state) {
		this.state = state;
		if (state.spiral && state.motion && !state.moving && state.card === this.sections[this.sections.length - 1]) this.start(false);
		else this.stop();
	}
	start(first) {
		const stage = this.stage.getBoundingClientRect();
		const card = this.state.card.getBoundingClientRect();
		const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stage-gap'));
		const left = first ? stage.left : card.right + gap;
		const top = first ? 0 : stage.top;
		const width = Math.max(1, stage.right - left);
		const height = Math.max(1, first ? stage.top : stage.height);
		this.canvas.style.left = left + 'px';
		this.canvas.style.top = top + 'px';
		this.canvas.width = width;
		this.canvas.height = height;
		this.canvas.classList.add('dust--visible');
		this.points = Array.from({ length: 55 }, () => ({ x: Math.random() * width, y: Math.random() * height, dx: Math.random() - .5, dy: Math.random() - .5 }));
		this.until = first ? performance.now() + 2000 : Infinity;
		this.running = true;
		this.pointer = null;
		this.last = 0;
		this.schedule();
	}
	stop() { this.running = false; cancelAnimationFrame(this.frame); this.frame = 0; this.canvas.classList.remove('dust--visible'); }
	schedule() { if (this.running && !this.frame && !document.hidden) this.frame = requestAnimationFrame(now => this.draw(now)); }
	draw(now) {
		this.frame = 0;
		if (now > this.until) { this.stop(); return; }
		if (this.last && now - this.last < 28) { this.schedule(); return; }
		const delta = this.last ? Math.min(now - this.last, 45) : 30;
		this.last = now;
		const ctx = this.context;
		ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
		ctx.fillStyle = ctx.strokeStyle = this.color;
		this.points.forEach((point, index) => {
			point.x = (point.x + point.dx * delta / 28 + this.canvas.width) % this.canvas.width;
			point.y = (point.y + point.dy * delta / 28 + this.canvas.height) % this.canvas.height;
			ctx.globalAlpha = .48;
			ctx.beginPath();
			ctx.arc(point.x, point.y, 1.5, 0, Math.PI * 2);
			ctx.fill();
			for (let i = 0; i < index; i++) this.connect(point, this.points[i]);
			if (this.pointer) this.connect(point, this.pointer);
		});
		ctx.globalAlpha = 1;
		this.schedule();
	}

	connect(point, other) {
		const distance = Math.hypot(point.x - other.x, point.y - other.y);
		if (distance >= 75) return;
		const ctx = this.context;
		ctx.globalAlpha = .3 * (1 - distance / 75);
		ctx.beginPath();
		ctx.moveTo(point.x, point.y);
		ctx.lineTo(other.x, other.y);
		ctx.stroke();
	}
}
new Dust();
