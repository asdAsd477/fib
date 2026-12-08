class MatrixRain {
	constructor() {
		this.canvas = document.querySelector('.matrix');
		this.context = this.canvas.getContext('2d');
		if (!this.context) return;
		this.section = this.canvas.closest('.section');
		this.columns = [];
		this.last = 0;
		const style = getComputedStyle(document.documentElement);
		this.font = `12px ${style.getPropertyValue('--font-mono')}`;
		this.color = style.getPropertyValue('--accent').trim();
		document.addEventListener('resume:slide-change', event => this.update(event.detail));
		document.addEventListener('visibilitychange', () => this.schedule());
	}
	update(state) {
		this.running = state.motion && (state.spiral ? state.card === this.section && !state.moving : !this.section.closest('[inert]'));
		if (!this.running) {
			cancelAnimationFrame(this.frame);
			this.frame = 0;
			this.last = 0;
			if (!state.motion) this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
			return;
		}
		const width = this.canvas.offsetWidth;
		const height = this.canvas.offsetHeight;
		if (width && height && (!this.columns.length || this.canvas.width !== width || this.canvas.height !== height)) {
			const oldHeight = this.canvas.height;
			this.canvas.width = width;
			this.canvas.height = height;
			this.columns = Array.from({ length: Math.min(40, Math.ceil(width / 24)) }, (_, index) => {
				const column = this.columns[index];
				return column ? { ...column, y: column.y * height / oldHeight } : { y: Math.random() * height, speed: .5 + Math.random(), bits: Math.random() * 128 | 0 };
			});
		}
		this.schedule();
	}
	schedule() { if (this.running && !this.frame && !document.hidden) this.frame = requestAnimationFrame(now => this.draw(now)); }
	draw(now) {
		this.frame = 0;
		if (this.last && now - this.last < 28) { this.schedule(); return; }
		const delta = this.last ? Math.min(now - this.last, 45) : 16;
		this.last = now;
		const ctx = this.context;
		ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
		ctx.font = this.font;
		ctx.fillStyle = this.color;
		this.columns.forEach((column, index) => {
			column.y += column.speed * delta / 30;
			if (column.y > this.canvas.height + 100) column.y = -Math.random() * 80;
			for (let row = 0; row < 7; row++) {
				const y = column.y - row * 14;
				ctx.globalAlpha = .3 * (1 - row / 8) * Math.max(0, 1 - y / this.canvas.height);
				ctx.fillText((column.bits >> row) & 1, index * this.canvas.width / this.columns.length + 8, y);
			}
		});
		ctx.globalAlpha = 1;
		this.schedule();
	}
}
new MatrixRain();
