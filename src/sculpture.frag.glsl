#version 300 es
precision highp float;

in vec3 position;
in vec3 normal;
out vec4 color;

float band(float x, float width) {
  x /= width;
  return exp(-x*x);
}

// Reflections of broad softboxes and narrow light strips in a dark studio.
vec3 studio(vec3 r) {
  float sky = r.y + .21*r.x - .13*r.z;
  float side = r.x - .32*r.z + .15*r.y;
  vec3 chrome = vec3(.038,.03,.065);
  chrome += vec3(.35,.32,.42) * smoothstep(-.1,.8,sky);
  chrome += vec3(.53,.56,.66) * band(sky-.58,.29);
  chrome += vec3(.7,.78,.95) * band(sky-.36,.047);
  chrome += vec3(.36,.21,.73) * band(sky+.55,.28);
  chrome += vec3(.45,.72,1.) * band(sky+.73,.066);
  chrome += vec3(.84,.54,.7) * band(side+.55,.25) * smoothstep(-.7,.4,r.z);
  chrome += vec3(.66,.5,.98) * band(side-.85,.18);
  chrome += vec3(.85,.85,1.) * band(side-.93,.035);
  chrome += vec3(.9,.87,1.) * band(side+.72,.075) * max(0.,-r.z);
  return chrome;
}

void main() {
  vec3 eye = normalize(vec3(0.,0.,14.)-position);
  vec3 n = normalize(normal);
  float facing = abs(dot(n,eye));
  vec3 ray = reflect(-eye,n);
  vec3 light = studio(ray);
  float fringe = pow(1.-facing,2.);
  vec3 film = .5+.5*cos(vec3(.4,2.3,4.5)+facing*10.+position.y*.5);
  light *= mix(vec3(.98,.94,1.), .65+.45*film, .62);
  light += fringe*(.24+.35*film);
  light += .42*band(facing-.09,.055);
  // Recessed strands are less exposed to the studio.
  light *= .56+.44*smoothstep(-2.2,1.3,position.z);
  // Roll off the brightest reflections under the wordmark.
  float peak = max(max(light.r, light.g), light.b);
  light /= 1. + .76*max(0., peak-.76);
  light *= .78 + .22*smoothstep(.6,2.6,abs(position.y));
  color = vec4(light,1.);
}
