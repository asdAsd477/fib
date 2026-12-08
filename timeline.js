class Timeline {
	constructor() {
		this.list = document.querySelector('.timeline');
		if (!this.list) return;
		this.items = Array.from(this.list.querySelectorAll('.timeline__item'));
		this.finished = false;
		document.addEventListener('resume:slide-change', event => this.update(event.detail));
	}

	update(state) {
		cancelAnimationFrame(this.frame);
		if (!this.items.length) return;
		const active = state.card.contains(this.list);
		const offsets = this.items.map(item => item.offsetTop + parseFloat(getComputedStyle(item, '::before').top));
		const start = offsets[0];
		const end = offsets[offsets.length - 1];
		this.list.style.setProperty('--timeline-top', start + 'px');
		this.list.style.setProperty('--timeline-bottom', (this.list.offsetHeight - end) + 'px');
		if (!state.spiral || !state.motion || this.finished || end === start) {
			this.list.classList.remove('timeline--waiting');
			this.list.style.setProperty('--timeline-progress', 1);
			return;
		}
		this.list.classList.add('timeline--waiting');
		this.list.style.setProperty('--timeline-progress', 0);
		this.items.forEach(item => item.classList.remove('timeline__item--lit'));
		if (!active || state.moving) return;
		const duration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--timeline-ms'));
		const segments = offsets.length - 1;
		this.items[0].classList.add('timeline__item--lit');
		const started = performance.now();
		const draw = now => {
			const progress = duration ? Math.min(1, (now - started) / duration) : 1;
			const segment = progress * segments;
			const index = Math.min(segments - 1, Math.floor(segment));
			const t = Math.max(0, (segment - index - .2) / .8);
			const eased = t * t * t * (t * (6 * t - 15) + 10);
			const point = offsets[index] + (offsets[index + 1] - offsets[index]) * eased;
			this.list.style.setProperty('--timeline-progress', (point - start) / (end - start));
			this.items.forEach((item, itemIndex) => item.classList.toggle('timeline__item--lit', itemIndex <= segment+.3));
			if (progress < 1) this.frame = requestAnimationFrame(draw);
			else { this.finished = true; this.list.classList.remove('timeline--waiting'); }
		};
		this.frame = requestAnimationFrame(draw);
	}
}

new Timeline();
