class Resume {
	constructor() {
		this.stage = document.querySelector('[data-resume]');
		this.sections = Array.from(this.stage.children).filter(element => element.matches('.section'));
		this.contents = this.sections.map(section => section.querySelector('.section__content'));
		this.navigation = document.querySelector('.navigation');
		this.links = this.navigation.querySelector('[data-links]');
		this.buttons = Array.from(this.navigation.querySelectorAll('[data-step]'));
		this.toggle = document.querySelector('[data-motion]');
		this.status = this.navigation.querySelector('[role="status"]');
		this.preference = window.matchMedia('(prefers-reduced-motion: reduce)');
		this.supportsSpiral = 'inert' in HTMLElement.prototype && !!window.PointerEvent;
		this.active = 0;
		this.frame = 0;
		this.lastWheel = 0;
		this.spiral = false;
		this.loading = false;
		this.disabled = this.readPreference();
		this.createSections();
		this.createTiles();
		this.bindEvents();
		if (location.hash && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
		window.scrollTo(0, 0);
		this.configure();
		if (this.spiral) this.emit('intro', { sections: this.sections, width: this.width, height: this.height, sides: this.sides });
		document.documentElement.classList.remove('page--booting');
	}

	readPreference() {
		try { return localStorage.getItem('resume-motion') === 'off'; } catch (error) { return false; }
	}

	value(name) {
		return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--' + name));
	}

	emit(name, detail = {}) {
		document.dispatchEvent(new CustomEvent('resume:' + name, { detail }));
	}

	createSections() {
		this.numbers = [];
		this.sections.forEach((section, index) => {
			const number = index < 2 ? index + 1 : this.numbers[index - 1] + this.numbers[index - 2];
			const label = section.querySelector('.section__header-label');
			const numberElement = section.querySelector('.section__header-number');
			const button = document.createElement('button');
			this.numbers.push(number);
			if (numberElement) numberElement.textContent = String(number).padStart(2, '0');
			button.type = 'button';
			button.className = 'navigation__link';
			button.textContent = label ? label.textContent : `Раздел ${index + 1}`;
			button.addEventListener('click', () => this.go(index, true));
			this.links.appendChild(button);
		});
	}

	createTiles() {
		this.sides = this.numbers.slice().reverse();
		this.tiles = [];
		let x = 0, y = 0, width = this.sides[0] + (this.sides[1] || 0), height = this.sides[0];
		this.sides.forEach((side, index) => {
			let tileX = x, tileY = y;
			switch (index % 4) {
				case 0: x += side; width -= side; break;
				case 1: y += side; height -= side; break;
				case 2: tileX += width - side; width -= side; break;
				case 3: tileY += height - side; height -= side; break;
			}
			this.tiles.push({ x: tileX + side / 2, y: tileY + side / 2, side });
		});
	}

	positions(index) {
		const lower = Math.floor(index);
		const first = this.tiles[lower];
		const next = this.tiles[Math.min(lower + 1, this.tiles.length - 1)];
		const t = index - lower;
		const centerX = first.x + (next.x - first.x) * t;
		const centerY = first.y + (next.y - first.y) * t;
		const zoom = 1 / (first.side * Math.pow(next.side / first.side, t));
		const rotation = index * Math.PI / 2;
		const cos = Math.cos(rotation), sin = Math.sin(rotation);
		return this.tiles.map((tile, i) => {
			const dx = tile.x - centerX, dy = tile.y - centerY;
			const ratio = tile.side * zoom;
			const angle = (i - index) * 90;
			const theta = angle * Math.PI / 180;
			const horizontal = Math.cos(theta) ** 2;
			const width = Math.max(0, ratio * (this.cardHeight + (this.cardWidth - this.cardHeight) * horizontal + this.gap) - this.gap);
			const height = Math.max(0, ratio * (this.cardWidth + (this.cardHeight - this.cardWidth) * horizontal + this.gap) - this.gap);
			return {
				x: this.cardWidth / 2 + (dx * cos + dy * sin) * zoom * (this.cardWidth + this.gap),
				y: this.cardHeight / 2 + (dy * cos - dx * sin) * zoom * (this.cardHeight + this.gap),
				width, height, angle,
				boundsWidth: Math.abs(width * Math.cos(theta)) + Math.abs(height * Math.sin(theta)),
				boundsHeight: Math.abs(height * Math.cos(theta)) + Math.abs(width * Math.sin(theta)),
			};
		});
	}

	paint(index) {
		this.camera = index;
		const positions = this.positions(index);
		this.painted = positions;
		this.sections.forEach((section, index) => {
			const position = positions[index];
			const { x, y, boundsWidth, boundsHeight } = position;
			const visible = index >= this.visibleFrom && position.width >= 1 && position.height >= 1 && x + boundsWidth / 2 > 0 && x - boundsWidth / 2 < this.width && y + boundsHeight / 2 > -this.topMargin && y - boundsHeight / 2 < this.height;
			section.style.visibility = visible ? '' : 'hidden';
			if (!visible) return;
			const scale = Math.min(position.width / this.cardWidth, position.height / this.cardHeight);
			section.style.width = position.width + 'px';
			section.style.height = position.height + 'px';
			section.style.transform = `translate(${position.x}px, ${position.y}px) rotate(${position.angle}deg) translate(-50%, -50%)`;
			const content = this.contents[index];
			content.style.transform = `translate(-50%, -50%) scale(${scale})`;
		});
		this.updateGlow();
	}

	configure(preserve = false) {
		const wasSpiral = this.spiral;
		cancelAnimationFrame(this.frame);
		this.frame = 0;
		this.visibleFrom = this.active;
		this.emit('intro-stop');
		document.body.classList.remove('page--spiral');
		document.documentElement.classList.remove('page--spiral');
		this.stage.classList.remove('resume--spiral', 'resume--sizing');
		this.navigation.classList.remove('navigation--spiral');
		this.sections.forEach((section, index) => {
			['width', 'height', 'transform', 'visibility'].forEach(property => section.style.removeProperty(property));
			section.style.removeProperty('--glow-opacity');
			this.contents[index].style.removeProperty('transform');
		});
		this.spiral = this.supportsSpiral && !this.disabled && !this.preference.matches && this.sections.length > 1 && innerWidth >= this.value('stage-min-width') && innerHeight >= this.value('stage-min-height');
		if (this.spiral) {
			this.topMargin = this.value('space-4');
			this.width = innerWidth - this.topMargin * 2;
			this.height = innerHeight - this.topMargin - this.value('rail-height');
			this.gap = this.value('stage-gap');
			this.cardWidth = (this.width + this.gap) * this.sides[0] / (this.sides[0] + this.sides[1]) - this.gap;
			this.cardHeight = this.height;
			this.stage.style.setProperty('--card-width', this.cardWidth + 'px');
			this.stage.style.setProperty('--card-height', this.cardHeight + 'px');
			this.toggle.hidden = this.active !== 0;
			this.stage.classList.add('resume--sizing');
			this.spiral = this.sections.every(section => section.offsetHeight <= this.height);
			this.stage.classList.remove('resume--sizing');
		}
		this.toggle.hidden = !this.spiral && !(this.disabled && this.supportsSpiral && !this.preference.matches);
		this.toggle.textContent = this.disabled ? 'Включить анимации' : 'Убрать анимации';
		if (this.spiral) {
			document.body.classList.add('page--spiral');
			document.documentElement.classList.add('page--spiral');
			this.stage.classList.add('resume--spiral');
			this.navigation.classList.add('navigation--spiral');
			window.scrollTo(0, 0);
			this.paint(this.active);
		} else if (preserve && wasSpiral) {
			this.sections[this.active].scrollIntoView();
		}
		this.sync();
		this.notify(false);
	}

	sync() {
		this.sections.forEach((section, index) => {
			const inactive = this.spiral && index !== this.active;
			if (this.supportsSpiral) section.inert = inactive;
			section.classList.toggle('section--inactive', inactive);
			if (index === this.active) this.links.children[index].setAttribute('aria-current', 'location');
			else this.links.children[index].removeAttribute('aria-current');
		});
		this.buttons.forEach(button => { button.hidden = !this.spiral; });
		this.buttons[0].disabled = this.active === 0;
		this.buttons[1].disabled = this.active === this.sections.length - 1;
		this.navigation.querySelector('.navigation__counter').textContent = this.spiral ? `${this.active + 1} / ${this.sections.length}` : '';
	}

	notify(moving) {
		this.emit('slide-change', { card: this.sections[this.active], spiral: this.spiral, moving, motion: !this.disabled && !this.preference.matches });
	}

	go(index, keyboard = false) {
		if (index < 0 || index >= this.sections.length || index === this.active) return;
		const previous = this.active;
		cancelAnimationFrame(this.frame);
		this.frame = 0;
		const origin = this.camera;
		const moveFocus = keyboard || (this.spiral && this.sections[previous].contains(document.activeElement));
		this.active = index;
		this.emit('intro-stop');
		this.sync();
		if (!this.spiral) {
			this.sections[index].scrollIntoView();
			this.notify(false);
			return;
		}
		const settle = () => {
			this.visibleFrom = index;
			this.paint(index);
			this.frame = 0;
			this.status.textContent = `${this.links.children[index].textContent}, ${index + 1} из ${this.sections.length}`;
			if (moveFocus) this.links.children[index].focus({ preventScroll: true });
			this.notify(false);
		};
		this.notify(true);
		const start = performance.now();
		const duration = this.value('turn-ms') * Math.sqrt(Math.max(1, Math.abs(index - origin)));
		const turn = now => {
			const t = duration ? Math.min(1, (now - start) / duration) : 1;
			if (t >= 1) { settle(); return; }
			const ease = 1 - Math.pow(1 - t, 3) * (1 + 3 * t);
			const camera = origin + (index - origin) * ease;
			// Keep the outgoing card until it leaves the frame; completed turns stay behind us.
			this.visibleFrom = Math.min(index, Math.floor(camera));
			this.paint(camera);
			this.frame = requestAnimationFrame(turn);
		};
		this.frame = requestAnimationFrame(turn);
	}

	step(direction, keyboard = false) {
		if (this.frame) return;
		const next = this.active + direction;
		if (next < 0 || next >= this.sections.length) this.emit('edge', { first: next < 0 });
		else this.go(next, keyboard);
	}

	updateGlow() {
		if (!this.pointer || !this.spiral) return;
		const stage = this.stage.getBoundingClientRect();
		this.sections.forEach((section, index) => {
			if (section.style.visibility === 'hidden') return;
			const position = this.painted[index];
			const angle = position.angle * Math.PI / 180;
			const centerX = stage.left + position.x;
			const centerY = stage.top + position.y;
			const dx = this.pointer.x - centerX;
			const dy = this.pointer.y - centerY;
			const x = position.width / 2 + dx * Math.cos(angle) + dy * Math.sin(angle);
			const y = position.height / 2 + dy * Math.cos(angle) - dx * Math.sin(angle);
			section.style.setProperty('--pointer-x', x + 'px');
			section.style.setProperty('--pointer-y', y + 'px');
			section.style.setProperty('--glow-opacity', '1');
		});
	}

	bindEvents() {
		document.addEventListener('preloader-start', () => { this.loading = true; });
		document.addEventListener('preloader-finish', () => { this.loading = false; });
		this.buttons.forEach(button => button.addEventListener('click', () => this.step(Number(button.dataset.step))));
		this.toggle.addEventListener('click', () => {
			this.disabled = !this.disabled;
			try { localStorage.setItem('resume-motion', this.disabled ? 'off' : 'on'); } catch (error) {}
			this.configure(true);
		});
		window.addEventListener('wheel', event => {
			if (!this.spiral || event.ctrlKey || event.metaKey || !event.deltaY) return;
			event.preventDefault();
			if (this.loading) return;
			const now = performance.now();
			const fresh = now - this.lastWheel > 130;
			this.lastWheel = now;
			if (fresh) this.step(event.deltaY > 0 ? 1 : -1);
		}, { passive: false });
		document.addEventListener('keydown', event => {
			if (!this.spiral || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return;
			const direction = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
			if (direction) { event.preventDefault(); if (!this.loading && !event.repeat) this.step(direction, true); }
		});
		window.addEventListener('pointermove', event => {
			if (event.pointerType === 'touch') return;
			this.pointer = { x: event.clientX, y: event.clientY };
			this.updateGlow();
		});
		document.documentElement.addEventListener('pointerleave', () => {
			this.pointer = null;
			this.sections.forEach(section => section.style.setProperty('--glow-opacity', '0'));
		});
		window.addEventListener('resize', () => {
			cancelAnimationFrame(this.resizeFrame);
			this.resizeFrame = requestAnimationFrame(() => this.configure(true));
		});
		if (this.preference.addEventListener) this.preference.addEventListener('change', () => this.configure(true));
		else if (this.preference.addListener) this.preference.addListener(() => this.configure(true));
	}
}

new Resume();
