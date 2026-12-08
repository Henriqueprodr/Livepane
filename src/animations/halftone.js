// Midnight Halftone: a blue halftone dot field and glow fanning out from the top of a deep navy canvas.
// Adapted from the Midnight Halftone theme written for the author's own Open WebUI fork (src/lib/themes/midnight-halftone.css): two dot screens
// of different sizes drifting by whole tiles (so the loop is seamless) under a breathing glow.

export const HALFTONE_HTML = `<div class="bg"></div>`;

export const HALFTONE_CSS = `
.bg {
	position: absolute;
	inset: 0;
	background:
		radial-gradient(ellipse 90% 70% at 50% 110%, rgba(10, 24, 70, 0.55), transparent 70%),
		#03060c;
	overflow: hidden;
}
/* Halftone: two dot screens of different sizes, each faded by its own mask, read as dots shrinking with distance. */
.bg::before {
	content: '';
	position: absolute;
	inset: -12px;
	z-index: 0;
	pointer-events: none;
	background:
		radial-gradient(circle, rgba(120, 160, 255, 0.9) 0 1.35px, transparent 1.9px) 0 0 / 6px 6px,
		radial-gradient(circle, rgba(80, 125, 255, 0.55) 0 0.8px, transparent 1.3px) 3px 3px / 6px 6px;
	-webkit-mask-image: radial-gradient(
		ellipse 62% 52% at 50% 16%,
		#000 0%,
		rgba(0, 0, 0, 0.6) 38%,
		rgba(0, 0, 0, 0.18) 66%,
		transparent 88%
	);
	mask-image: radial-gradient(
		ellipse 62% 52% at 50% 16%,
		#000 0%,
		rgba(0, 0, 0, 0.6) 38%,
		rgba(0, 0, 0, 0.18) 66%,
		transparent 88%
	);
	animation: mh-drift 28s linear infinite;
}
/* Glow */
.bg::after {
	content: '';
	position: absolute;
	inset: 0;
	z-index: 0;
	pointer-events: none;
	background:
		radial-gradient(
			ellipse 46% 34% at 50% 14%,
			rgba(52, 104, 255, 0.5),
			rgba(32, 70, 210, 0.16) 52%,
			transparent 76%
		),
		radial-gradient(ellipse 30% 18% at 50% 6%, rgba(150, 185, 255, 0.22), transparent 70%);
	mix-blend-mode: screen;
	animation: mh-breathe 9s ease-in-out infinite alternate;
}
@keyframes mh-drift {
	to {
		background-position:
			12px 6px,
			15px 9px;
	}
}
@keyframes mh-breathe {
	from {
		opacity: 0.78;
		transform: scale(1);
	}
	to {
		opacity: 1;
		transform: scale(1.06);
	}
}
`;
