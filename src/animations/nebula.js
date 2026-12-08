// Nebula: drifting blue, magenta, crimson and gold gas clouds under a fine dot screen.
// Adapted from the Nebula theme written for the author's own Open WebUI fork (src/lib/themes/nebula.css): the same gradients, palette and
// thirteen out-of-step drifts, moved from the chat canvas onto a full-screen layer.

/** Animated custom properties (registered with CSS.registerProperty, since @property doesn't apply inside a shadow root). */
export const NEBULA_PROPS = [
  {"name": "--n1x", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n1y", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n2x", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n2y", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n3x", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n3y", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n4x", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n4y", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n5x", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n5y", "syntax": "<percentage>", "inherits": false, "initialValue": "50%"},
  {"name": "--n1s", "syntax": "<percentage>", "inherits": false, "initialValue": "160%"},
  {"name": "--n3s", "syntax": "<percentage>", "inherits": false, "initialValue": "160%"},
  {"name": "--n4s", "syntax": "<percentage>", "inherits": false, "initialValue": "160%"},
];

export const NEBULA_HTML = `<div class="bg"></div>`;

export const NEBULA_CSS = `
.bg {
	position: absolute;
	inset: 0;
	background-image:
		radial-gradient(rgba(0, 0, 0, 0.16) 1px, transparent 1.6px),
		radial-gradient(
			ellipse 31% 26% at 51% 31%,
			rgba(40, 90, 255, 0.92),
			rgba(40, 90, 255, 0.46) 45%,
			transparent 100%
		),
		radial-gradient(
			ellipse 28% 21% at 50% 72%,
			rgba(255, 165, 30, 0.82),
			rgba(255, 165, 30, 0.4) 45%,
			transparent 100%
		),
		radial-gradient(
			ellipse 42% 32% at 50% 56%,
			rgba(200, 20, 210, 0.8),
			rgba(200, 20, 210, 0.4) 45%,
			transparent 100%
		),
		radial-gradient(
			ellipse 16% 32% at 81% 60%,
			rgba(255, 20, 80, 0.92),
			rgba(255, 20, 80, 0.46) 45%,
			transparent 100%
		),
		radial-gradient(
			ellipse 13% 26% at 19% 64%,
			rgba(255, 30, 120, 0.65),
			rgba(255, 30, 120, 0.3) 45%,
			transparent 100%
		),
		radial-gradient(
			ellipse 70% 45% at 50% 100%,
			rgba(120, 20, 140, 0.8),
			rgba(120, 20, 140, 0.4) 45%,
			transparent 100%
		);
	background-color: #0d0516;
	filter: saturate(1.35) brightness(1.08);
	background-size:
		7px 7px,
		var(--n1s) var(--n1s),
		160% 160%,
		var(--n3s) var(--n3s),
		var(--n4s) var(--n4s),
		160% 160%,
		100% 100%;
	background-repeat: repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat;
	background-position:
		0 0,
		var(--n1x) var(--n1y),
		var(--n2x) var(--n2y),
		var(--n3x) var(--n3y),
		var(--n4x) var(--n4y),
		var(--n5x) var(--n5y),
		0 0;
	animation:
		nb1x 17s ease-in-out -5.6s infinite alternate,
		nb1y 23s ease-in-out -19.3s infinite alternate,
		nb2x 29s ease-in-out -13.3s infinite alternate,
		nb2y 19s ease-in-out -2.5s infinite alternate,
		nb3x 31s ease-in-out -18.3s infinite alternate,
		nb3y 37s ease-in-out -15.5s infinite alternate,
		nb4x 13s ease-in-out -9.4s infinite alternate,
		nb4y 41s ease-in-out -29.1s infinite alternate,
		nb5x 43s ease-in-out -36.6s infinite alternate,
		nb5y 47s ease-in-out 0s infinite alternate,
		nb1s 53s ease-in-out -21.2s infinite alternate,
		nb3s 59s ease-in-out -23.6s infinite alternate,
		nb4s 61s ease-in-out -24.4s infinite alternate;
}
@keyframes nb1x {
	from {
		--n1x: 20%;
	}
	to {
		--n1x: 80%;
	}
}
@keyframes nb1y {
	from {
		--n1y: 25%;
	}
	to {
		--n1y: 75%;
	}
}
@keyframes nb2x {
	from {
		--n2x: 25%;
	}
	to {
		--n2x: 78%;
	}
}
@keyframes nb2y {
	from {
		--n2y: 25%;
	}
	to {
		--n2y: 75%;
	}
}
@keyframes nb3x {
	from {
		--n3x: 22%;
	}
	to {
		--n3x: 78%;
	}
}
@keyframes nb3y {
	from {
		--n3y: 28%;
	}
	to {
		--n3y: 80%;
	}
}
@keyframes nb4x {
	from {
		--n4x: 15%;
	}
	to {
		--n4x: 85%;
	}
}
@keyframes nb4y {
	from {
		--n4y: 20%;
	}
	to {
		--n4y: 80%;
	}
}
@keyframes nb5x {
	from {
		--n5x: 30%;
	}
	to {
		--n5x: 70%;
	}
}
@keyframes nb5y {
	from {
		--n5y: 22%;
	}
	to {
		--n5y: 78%;
	}
}
@keyframes nb1s {
	from {
		--n1s: 140%;
	}
	to {
		--n1s: 185%;
	}
}
@keyframes nb3s {
	from {
		--n3s: 135%;
	}
	to {
		--n3s: 180%;
	}
}
@keyframes nb4s {
	from {
		--n4s: 145%;
	}
	to {
		--n4s: 190%;
	}
}
`;
