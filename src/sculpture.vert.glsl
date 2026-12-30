#version 300 es
precision highp float;

in vec2 uv;
uniform float time;
uniform float scroll;
uniform vec2 cursor;
uniform vec2 scale;
uniform vec2 forms;
out vec3 position;
out vec3 normal;

mat2 rotate(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}

// A closed trefoil with an oscillating loop radius and an over/under weave.
vec3 spine(float u) {
  float r = 1.26 + .13*sin(2.*u + time*.61);
  vec3 knot = vec3(2.*cos(2.*u) + r*cos(u),
              2.*sin(2.*u) - r*sin(u),
              1.06*sin(3.*u) + .16*cos(2.*u-time*.73));
  float lobe = 2.22 + .46*cos(5.*u + time*.3);
  vec3 bloom = vec3(lobe*cos(2.*u),lobe*sin(2.*u),1.32*sin(5.*u + time*.3));
  vec3 orbit = vec3(2.93*cos(u), 1.94*sin(2.*u), 1.35*sin(u)+.31*cos(4.*u+time*.34));
  return knot*(1.-forms.x-forms.y) + bloom*forms.x + orbit*forms.y;
}

vec3 surface(float u, float v) {
  vec3 p = spine(u);
  vec3 tangent = normalize(spine(u+.004) - spine(u-.004));
  vec3 side = normalize(cross(tangent, vec3(0.,0.,1.)));
  vec3 up = cross(tangent,side);

  // An oval profile rolling along the curve catches and releases the lights.
  float swell = .84 + .18*cos(3.*u-time*.67) + .10*sin(5.*u+time*.53);
  vec2 section = vec2(.97*cos(v), .45*sin(v)) * swell;
  section *= vec2(1. + .18*forms.y,1. - .48*forms.x);
  section *= 1. + .085*cos(3.*v+2.*u-time*.4);
  section = rotate(2.*u+.51*time+.4*sin(3.*u+time*.42))*section;
  p += side*section.x + up*section.y;
  p.yz = rotate(.35*sin(time*.31+.65) + cursor.y*.44 + scroll*1.35)*p.yz;
  p.xz = rotate(.48*sin(time*.26-.8) + cursor.x*.62)*p.xz;
  p.xy = rotate(.52+time*.14 + scroll*1.7)*p.xy;
  return p;
}

void main() {
  float u = uv.x, v = uv.y;
  position = surface(u,v);
  vec3 du = surface(u+.003,v) - surface(u-.003,v);
  vec3 dv = surface(u,v+.008) - surface(u,v-.008);
  normal = normalize(cross(du,dv));
  gl_Position = vec4(position.xy * scale * (1. - .22*scroll), -position.z*.20, 1.);
}
