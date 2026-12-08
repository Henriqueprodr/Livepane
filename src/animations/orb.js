// Liquid Orb: a sphere whose grey, metal-like surface flows slowly, lit by a key light, a fill and a soft highlight.
// The shading is the VoiceOrb shader from Open WebUI (github.com/open-webui/open-webui, src/lib/components/chat/MessageInput/CallOverlay/VoiceOrb.svelte,
// Open WebUI License, see OPEN-WEBUI-LICENSE.txt), made full screen: the orb sits a little above the middle of a dark room,
// and the voice level that drove it ("energy", "speech") is replaced by slow, out-of-step swells.

export const ORB_FRAG = `
precision highp float;
uniform vec2 size;        // canvas size in pixels
uniform float time;
uniform float energy;
uniform float speech;
uniform float dark;       // 0 graphite, 1 silver

float material(vec3 p) {
  float t = time * 0.34;
  vec3 warp = vec3(
    sin(p.y * 2.1 + p.z * 1.3 + t),
    sin(p.z * 2.3 - p.x * 1.2 - t * 0.8),
    sin(p.x * 1.8 + p.y * 1.4 + t * 0.65)
  );
  vec3 q = p + (0.38 + speech * 0.05 + energy * (0.12 + speech * 0.08)) * warp;
  return sin(q.y * 2.2 + q.x * 1.5 + t * 0.3) + 0.28 * sin(q.x * 3.2 - q.z * 2.4 - t * 0.7);
}

void main() {
  float radius = 0.30 * min(size.x, size.y);
  vec2 centre = vec2(0.5 * size.x, 0.53 * size.y);           // gl_FragCoord runs bottom-up: a little above the middle
  vec2 uv = (gl_FragCoord.xy - centre) / radius;
  float r = length(uv);

  // the room: a soft pool of light around the orb, falling off to the corners, and a faint shadow below it
  vec2 sp = (gl_FragCoord.xy - vec2(0.5 * size.x, 0.5 * size.y)) / max(size.x, size.y);
  float room = 1.0 - smoothstep(0.0, 0.75, length(sp * vec2(1.0, 1.25)));
  vec3 bg = mix(vec3(0.004, 0.0042, 0.005), mix(vec3(0.034, 0.035, 0.039), vec3(0.06, 0.061, 0.066), dark), room * room);
  float shadow = exp(-pow(length((uv - vec2(0.0, -1.18)) * vec2(0.8, 3.2)), 2.0));
  bg *= 1.0 - 0.35 * shadow;

  float edge = 1.0;
  float alpha = 1.0 - smoothstep(edge - 1.5 / radius, edge, r);
  if (alpha <= 0.0) { gl_FragColor = vec4(pow(bg, vec3(1.0 / 2.2)), 1.0); return; }

  vec2 xy = uv / edge;
  vec3 p = vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
  float field = material(p);
  float e = 0.004;
  vec3 gradient = vec3(material(p + vec3(e, 0.0, 0.0)), material(p + vec3(0.0, e, 0.0)), material(p + vec3(0.0, 0.0, e))) - field;
  gradient /= e;
  vec3 tangent = gradient - p * dot(gradient, p);
  float crease = exp(-field * field * 2.0);
  vec3 n = normalize(p - tangent * crease * (0.10 + energy * 0.03));
  vec3 light = normalize(vec3(0.55, 0.9, 1.4));
  float diffuse = max(dot(n, light), 0.0);
  float fill = max(dot(n, normalize(vec3(-1.0, 0.15, 0.8))), 0.0);
  float highlight = pow(max(dot(n, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), 8.0);
  float flow = smoothstep(-0.95, 0.95, field);
  vec3 low = mix(vec3(0.145, 0.15, 0.16), vec3(0.22, 0.225, 0.235), dark);
  vec3 high = mix(vec3(0.33, 0.335, 0.345), vec3(0.50, 0.505, 0.515), dark);
  float emphasis = speech * (0.35 + 0.20 * energy);
  low *= 1.0 - 0.30 * emphasis;
  high += vec3(0.10) * emphasis;
  vec3 base = mix(low, high, flow);
  vec3 color = base * (0.64 + 0.30 * diffuse + 0.06 * fill);
  color += vec3(0.04 + 0.02 * emphasis) * highlight;
  color = pow(color, vec3(1.0 / 2.2));
  gl_FragColor = vec4(mix(pow(bg, vec3(1.0 / 2.2)), color, alpha), 1.0);
}
`;

/** The shader's inputs at animation time t (seconds): the voice-driven swells become slow sines, so any moment can be drawn. */
export function orbUniforms(t, opts) {
  const energy = 0.32 + 0.22 * Math.sin(t * 0.23) + 0.12 * Math.sin(t * 0.071 + 1.3);
  const speech = 0.5 + 0.5 * Math.sin(t * 0.11 + 0.4);
  // the original sped its own clock up while someone spoke; integrating that gives a steady pace with gentle surges
  const time = t * 1.25 - 0.9 * Math.cos(t * 0.11 + 0.4) / 0.11 * 0.25;
  return { time, energy: Math.max(0, energy), speech, dark: opts && opts.silver ? 1 : 0 };
}
