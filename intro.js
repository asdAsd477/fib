class SpiralIntro {
	constructor() {
		this.svg = document.querySelector('.intro');
		this.path = this.svg.querySelector('.intro__path');
		this.sections = [];
		document.addEventListener('resume:intro', event => this.play(event.detail));
		document.addEventListener('resume:intro-stop', () => this.stop());
	}

	play({ sections, width, height, sides }) {
		// sides = [89, 55, 34, 21, 13, 8, 5, 3, 2, 1]

		this.sections = sections;
		const duration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--intro-ms'));
		const fade = Math.min(duration / 2, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--reveal-ms')));
		if (duration <= 0) return;
		const scaleX = width / (sides[0] + sides[1]);
		const scaleY = height / sides[0];
		const directions = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
		let x = 0, y = sides[0];
		const arcs = sides.map((side, index) => {
			const [dx, dy] = directions[index % directions.length];
			x += dx * side;
			y += dy * side;
			return `A${side * scaleX} ${side * scaleY} 0 0 1 ${x * scaleX} ${y * scaleY}`;
		});
		this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
		this.path.setAttribute('d', `M0 ${height} ${arcs.join(' ')}`);
		this.svg.classList.add('intro--playing');
		const length = this.path.getTotalLength();
		const headTime = duration - fade;
		const revealTimes = sections.map((section, index) => headTime * (.2 + .8 * index / Math.max(1, sections.length - 1)));
		this.path.style.strokeDasharray = `0 ${length * 2}`;
		this.path.style.strokeDashoffset = 0;
		sections.forEach(section => {
			section.style.transition = 'none';
			section.classList.add('section--preparing');
		});
		this.navigation = document.querySelector('.navigation');
		this.navigation.classList.remove('navigation--revealed');
		this.navigation.classList.add('navigation--preparing');
		this.navigation.inert = true;
		this.controls = Array.from(document.querySelectorAll('[data-motion]'));
		this.controls.forEach(button => { button.inert = true; button.classList.add('button--preparing'); });
		this.running = true;
		void this.svg.getBoundingClientRect();
		sections.forEach(section => { section.style.transition = `opacity ${fade}ms ease-out`; });
		document.dispatchEvent(new CustomEvent('preloader-start'));
		const start = performance.now();
		const draw = now => {
			const elapsed = now - start;
			const head = Math.min(length, elapsed / headTime * length);
			const tail = Math.max(0, ((elapsed - fade) / headTime * length));
			this.path.style.strokeDasharray = `${Math.max(0, head - tail)} ${length * 2}`;
			this.path.style.strokeDashoffset = -tail;
			sections.forEach((section, index) => {
				if (elapsed >= revealTimes[index]) section.classList.remove('section--preparing');
			});
			if (elapsed < duration) this.frame = requestAnimationFrame(draw);
			else this.stop();
		};
		this.frame = requestAnimationFrame(draw);
	}

	stop() {
		cancelAnimationFrame(this.frame);
		this.svg.classList.remove('intro--playing');
		this.sections.forEach(section => {
			section.classList.remove('section--preparing');
			section.style.removeProperty('transition');
		});
		if (this.running) {
			this.navigation.classList.add('navigation--revealed');
			this.navigation.classList.remove('navigation--preparing');
			this.navigation.inert = false;
			this.controls.forEach(button => { button.inert = false; button.classList.remove('button--preparing'); });
			this.running = false;
			document.dispatchEvent(new CustomEvent('preloader-finish'));
		}
	}
}

new SpiralIntro();
