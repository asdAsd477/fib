class Sunflower {
	constructor() {
		this.mx = this.my = 0;

		this.canvas = document.querySelector('.sunflower');

		this.width = this.canvas.width;
		this.height = this.canvas.height;

		this.context = this.canvas.getContext('2d');
		if (!this.context) return;
		this.section = this.canvas.closest('.section');
		const style = getComputedStyle(document.documentElement);
		this.color = style.getPropertyValue('--accent').trim();
		this.duration = parseFloat(style.getPropertyValue('--sunflower-ms'));
		this.hoverTime = parseFloat(style.getPropertyValue('--hover-ms'));
		this.points = Array.from({ length: this.width }, (_, index) => {
			index += .5;

			const angle = index * Math.PI * (3 - Math.sqrt(5));
			const radius = (this.width/2 - 10) * Math.sqrt(index / this.width);
			return { x: this.width/2 + radius * Math.cos(angle), y: this.height/2 + radius * Math.sin(angle), hover: 0 };
		});
		document.addEventListener('resume:slide-change', event => this.update(event.detail));
		window.addEventListener('pointermove', event => this.move(event));
		document.documentElement.addEventListener('pointerleave', () => { this.hovered = null; this.schedule(); });
		document.addEventListener('visibilitychange', () => this.schedule());
	}
	smooth(value) { const t = Math.max(0, Math.min(1, value)); return t * t * t * (t * (6 * t - 15) + 10); }
	
	smoothstep(value) {
		const t = Math.max(0, Math.min(1, value));
		return t * t * (3 - 2 * t);
	}
	

	update(state) {
		const active = !state.spiral || (!state.moving && state.card === this.section);
		if (active && !this.active && state.spiral && state.motion) {
			this.started = performance.now();
			this.hovered = null;
			this.points.forEach(point => { point.hover = 0; });
		}
		if (!state.spiral || !state.motion) this.started = -Infinity;
		this.active = active;
		if (active) this.schedule();
		else { cancelAnimationFrame(this.frame); this.frame = 0; this.last = 0; }
	}
	move(event) {
		if (!this.active || event.pointerType === 'touch') return;
		const rect = this.canvas.getBoundingClientRect();
		const x = (event.clientX - rect.left) * this.canvas.width / rect.width;
		const y = (event.clientY - rect.top) * this.canvas.height / rect.height;

		this.mx = x;
		this.my = y;

		this.schedule();

		/* let distance = 7;
		let nearest = null;
		this.points.forEach(point => { const d = Math.hypot(point.x - x, point.y - y); if (d < distance) { distance = d; nearest = point; } });
		if (this.hovered !== nearest) { this.hovered = nearest; this.schedule(); } */
	}
	schedule() { if (this.active && !this.frame && !document.hidden) this.frame = requestAnimationFrame(now => this.draw(now)); }
	draw(now) {
		this.frame = 0;
		const ctx = this.context;
		const duration = this.duration;
		const delta = this.last ? Math.min(now - this.last, 40) : 16;
		this.last = now;
		ctx.clearRect(0, 0, this.width, this.height);
		ctx.fillStyle = this.color;
		let moving = false;
		this.points.forEach((point, index) => {
			const growth = duration ? this.smooth((now - this.started - duration * .7 * index / this.points.length) / (duration * .3)) : 1;
			const hot = point === this.hovered;
			point.hover = Math.max(0, Math.min(1, point.hover + (hot ? 1 : -1) * delta / (this.hoverTime || 1)));
			
			let hover = this.smooth(point.hover);
			hover = 1 - this.smoothstep(Math.hypot(point.x - this.mx, point.y - this.my) / 150);

			// moving = moving || growth < 1 || point.hover !== Number(hot);
			moving = true;

			ctx.globalAlpha = growth * (.27 + .35 * hover);
			ctx.beginPath();
			ctx.arc(point.x, point.y, growth * 6 * (1 + .3 * hover), 0, Math.PI * 2);
			ctx.fill();
		});
		ctx.globalAlpha = 1;
		if (moving) this.schedule(); else this.last = 0;
	}
}
new Sunflower();
