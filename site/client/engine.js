// Draws the shop with the visitor's graphics card. The light was worked out beforehand (tools/shop3d.mjs), so a
// picture is cheap: one model, one light map, and a few parts that move. site/client/shop.js decides what to show.
import { building, MATERIALS } from './model.js';
import { SIZE, PLACES } from './places.js';
import { SHEET } from './art.js';
import { pattern, COVERS, SIDE } from './patterns.js';
import { eyeOf } from '../shared/spots.mjs';

// The same corners for every program, to the last digit, so that the first pass (depth only) and the second agree.
const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNormal; layout(location=2) in vec2 aLight; layout(location=3) in vec2 aPattern;
uniform mat4 uCam, uPart; uniform vec4 uMat[48], uCol[48]; out vec3 vObj, vWorld, vN; centroid out vec2 vL; out vec2 vP; flat out vec4 vMat, vCol; invariant gl_Position;
void main(){ vObj=aPos; vec4 w=uPart*vec4(aPos,1.); vWorld=w.xyz; vN=mat3(uPart)*aNormal.xyz; vL=aLight; vP=aPattern; int m=int(aNormal.w+.5); vMat=uMat[m]; vCol=uCol[m]; gl_Position=uCam*w; }`;

const START = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec3 vObj, vWorld, vN; centroid in vec2 vL; in vec2 vP; flat in vec4 vMat, vCol;`; // centroid: at an edge, never look up the light beside the patch
// SPECIAL draws what rolls up behind the awning, and the pictures on signs. Everything else can do without.
const surface = (special) => `${START}${special ? '\n#define SPECIAL' : ''}
out vec4 o; uniform sampler2D uLight, uArt; uniform sampler2DArray uPattern; uniform vec4 uRect, uCut; uniform vec3 uEye, uField, uSun; uniform int uPrint; uniform float uClip, uDay, uLamp;
float fall(float a,float b,float x){ return 1.-smoothstep(a,b,x); } // from 1 down to 0
// What shiny things reflect. Inside: ceiling, tiles, lamps, and the bright open front. Outside: sky above, street and page below.
vec3 env(vec3 r,float rough,bool inside){
  float up=r.y*.5+.5, s=.03+rough*.5;
  if(inside){ vec3 c=mix(vec3(.17,.20,.18),vec3(.66,.62,.54),smoothstep(.36-s,.5+s,up)); c=mix(c,vec3(.80,.74,.62),smoothstep(.6,.95,up));
    vec2 q=r.xy/max(r.z,.05); float w=fall(1.05-s,1.15+s,abs(q.x+.1))*smoothstep(-.35-s,-.25+s,q.y)*fall(.85-s,.95+s,q.y)*smoothstep(.0,.2,r.z); c=mix(c,vec3(1.2,1.25,1.28)*uDay,w*(1.-rough*.7));
    return c+vec3(1.,.76,.42)*uLamp*smoothstep(.93-rough*.2,.99,r.y)*(1.2-rough); }
  vec3 a=mix(mix(vec3(.40,.42,.41),uField,.18),vec3(.90,.93,.93),smoothstep(.5-s,.52+s,up)); a=mix(a,vec3(.70,.82,.95),smoothstep(.62,1.,up));
  return a+vec3(1.,.96,.88)*fall(.0,.24+rough*.5,length((r.xy-vec2(-.42,.5))*vec2(1.,.8))-.2)*step(0.,r.z)*(1.5-rough); }
vec3 soft(vec3 c){ const float a=.62; return mix(c, a+(1.-a)*(1.-exp(-(c-a)/(1.-a))), step(a,c)); }
void main(){
  vec4 t=texture(uPattern,vec3(vP,vMat.z)); vec3 base=vCol.rgb*t.rgb*t.rgb*2.; float rough=mix(.9,vMat.x,t.a), metal=vMat.y, glow=vMat.w, seen=1.;
#ifdef SPECIAL
  if(vWorld.y>uClip) discard;
  vec2 uv=(vL-uRect.xy)/uRect.zw; vec4 p=texture(uArt,uCut.xy+vec2(uv.x,1.-uv.y)*uCut.zw);
  if(uPrint==1){ if(p.a<.02) discard; base=pow(max(p.rgb/p.a,0.),vec3(2.2)); metal=0.; rough=.55; seen=p.a; glow=0.; }
#endif
  bool inside=abs(vObj.x)<2.69&&vObj.z>-2.6&&vObj.z<-.105&&vObj.y>.005&&vObj.y<3.06;
  vec3 day=texture(uLight,vec2(vL.x,vL.y*.5)).rgb, lamp=texture(uLight,vec2(vL.x,.5+vL.y*.5)).rgb;
  vec3 L=(day*day*(inside?uDay:1.)+lamp*lamp*uLamp)*(inside?5.2:4.), c=base*(1.-metal*.72)*L;
  if(metal>.5||rough<.72){ // matt walls and pavement have nothing to reflect
    vec3 N=normalize(gl_FrontFacing?vN:-vN), V=normalize(uEye-vWorld), H=normalize(V+uSun), tint=mix(vec3(1.),base,metal); float lum=dot(L,vec3(.3,.59,.11));
    float F0=mix(.04,1.,metal), fr=F0+(1.-F0)*pow(1.-max(dot(N,V),0.),5.)*(1.-rough*.8), open=clamp(lum*1.5,0.,1.1);
    c+=tint*env(reflect(-V,N),rough,inside)*fr*(metal>.5?max(open,.45):open*mix(1.6,.35,rough))*t.a;
    c+=tint*pow(max(dot(N,H),0.),mix(260.,10.,sqrt(rough)))*(1.-rough)*(metal>.5?1.6:.9)*smoothstep(.5,1.,lum); }
  if(glow>0.) c=mix(base*.62*(.4+L),base*glow,uLamp);
  c=pow(soft(c*1.02),vec3(1./2.2)); o=vec4(c*seen,seen);
}`;

const SHADOW = `${START} out vec4 o; uniform sampler2D uLight; // the shadow of the whole block on the page
void main(){ vec3 l=texture(uLight,vec2(vL.x,vL.y*.5)).rgb; vec2 f=1.-smoothstep(vec2(3.6,2.6),vec2(6.,5.),abs(vObj.xz-vec2(0.,-.6))); float a=.7*f.x*f.y*clamp(1.-dot(l*l,vec3(1.2,2.36,.44))/1.07,0.,1.); o=vec4(vec3(.01,.06,.045)*a,a); }`;
const DEPTH = `${START}
void main(){}`;

const GLASS = `${START} out vec4 o; uniform vec3 uEye; uniform float uClip;
void main(){ if(vWorld.y>uClip) discard; vec3 V=normalize(uEye-vWorld); float fr=.05+.95*pow(1.-abs(dot(normalize(vN),V)),4.), d=vWorld.x*.8+vWorld.y-uEye.x*.10;
  float s=smoothstep(.0,.06,sin(d*2.1+.7)-.52)*.16+smoothstep(.0,.05,sin(d*2.1+1.35)-.93)*.13, up=smoothstep(.6,3.1,vWorld.y), near=smoothstep(1.2,2.6,distance(uEye,vWorld));
  float a=(.06+fr*.35+s*(.45+.55*up))*near; o=vec4(mix(vec3(.80,.92,.95),vec3(1.),s*3.)*a,a); }`;

// ---- A little matrix arithmetic, column by column -----------------------------------------------------------------
const times = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const TURN = { x: (c, s) => [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1], y: (c, s) => [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1], z: (c, s) => [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] };
/** Turned by an angle around an axis through a point. */
const about = (axis, angle, [x, y, z]) => (angle ? times(times(move(x, y, z), TURN[axis](Math.cos(angle), Math.sin(angle))), move(-x, -y, -z)) : ONE);

/** The camera: shift moves the picture up or down, in heights, without turning the view. */
function lens(v, shape, shift = 0) {
  const t = (v.turn * Math.PI) / 180, e = (v.tilt * Math.PI) / 180, [ct, st, ce, se] = [Math.cos(t), Math.sin(t), Math.cos(e), Math.sin(e)];
  const right = [ct, 0, -st], up = [-st * se, ce, -ct * se], back = [st * ce, se, ct * ce], eye = eyeOf(v), dot = (a) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  const f = 1 / Math.tan((v.lens * Math.PI) / 360), n = .25, z = 60;
  return times([f / shape, 0, 0, 0, 0, f, 0, 0, 0, -2 * shift, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0],
    [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -dot(right), -dot(up), -dot(back), 1]);
}

// Built and painted once, shared by every shop on the page.
let model; const painted = [];

const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** Does a long job in short pieces, so that scrolling stays smooth meanwhile. */
async function inPieces(job) { let since = performance.now(); for (;;) { const { done, value } = job.next(); if (done) return value; if (performance.now() - since > 7) { await pause(0); since = performance.now(); } } }

/** The model as the graphics card wants it. */
function* mesh() {
  const { patches, sun } = yield* building(), groups = {}, grid = PLACES;
  if (grid.length !== patches.length * 4) throw new Error('The light map belongs to another model. Run tools/shop3d.mjs.');
  let points = 0, corners = 0; for (const p of patches) { points += p.nu * p.nv; corners += (p.nu - 1) * (p.nv - 1) * 6; }
  const pos = new Float32Array(points * 3), normal = new Int8Array(points * 4), light = new Float32Array(points * 2), lie = new Float32Array(points * 2), index = new Uint16Array(corners); let v = 0, k = 0;
  for (const [p, i] of patches.map((p, i) => [p, i]).sort((a, b) => (a[0].group < b[0].group ? -1 : a[0].group > b[0].group ? 1 : a[1] - b[1]))) {
    const g = (groups[p.group] ||= { from: k, count: 0 }), [x, y, w, h] = grid.slice(i * 4, i * 4 + 4), first = v;
    g.face = k; g.rect = [(x + .5) / SIZE, (y + .5) / SIZE, (w - 1) / SIZE, (h - 1) / SIZE]; // a picture goes on the last patch of its group
    // Where the pattern lies: along the patch, in squares. Wood grain runs the long way, and slabs fit the sidewalk.
    const kind = MATERIALS[p.mat].pattern, [cw, ch] = COVERS[kind] || [1, 1], top = p.nrm[1] > .5, along = kind === 5 && p.h > p.w, on = (a, b) => (kind === 2 ? [a * Math.round(p.w / 1.15), top ? b * Math.round(p.h / 1.15) : .4 + b * .1] : along ? [(b * p.h) / cw, (a * p.w) / ch] : [(a * p.w) / cw, (b * p.h) / ch]);
    for (let j = 0; j < p.nv; j++) for (let u = 0; u < p.nu; u++, v++) { lie.set(on(p.us[u], p.vs[j]), v * 2); const q = (j * p.nu + u) * 3; for (let c = 0; c < 3; c++) { pos[v * 3 + c] = p.pos[q + c]; normal[v * 4 + c] = Math.round(p.nrm[q + c] * 127); } normal[v * 4 + 3] = p.mat; light[v * 2] = (x + .5 + p.us[u] * (w - 1)) / SIZE; light[v * 2 + 1] = (y + .5 + p.vs[j] * (h - 1)) / SIZE; }
    for (let j = 0; j < p.nv - 1; j++) for (let u = 0; u < p.nu - 1; u++) { const a = first + j * p.nu + u; index.set([a, a + 1, a + p.nu + 1, a, a + p.nu + 1, a + p.nu], k); k += 6; }
    g.count = k - g.from; yield;
  }
  return { pos, normal, light, lie, index, groups, sun };
}

/**
 * Gets the graphics card ready. Resolves once everything is compiled, so the page never stands still for it.
 * @param {HTMLCanvasElement} canvas
 * @param {TexImageSource} lightMap  daylight in the upper half, lamplight in the lower half
 */
export async function engine(canvas, lightMap, { weak = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !weak });
  if (!gl) throw new Error('No WebGL here');
  const later = gl.getExtension('KHR_parallel_shader_compile');
  const start = (fragment) => { const p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
  const programs = [surface(false), surface(true), SHADOW, DEPTH, GLASS].map(start);
  if (later) while (!gl.isContextLost() && !programs.every((p) => gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) await pause(16);
  const [plain, special, shadow, depth, glass] = programs.map((p) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join('\n') || 'The picture could not be set up');
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u };
  });

  const { pos, normal, light, lie, index, groups, sun } = await (model ||= inPieces(mesh()));
  const all = gl.createVertexArray(); gl.bindVertexArray(all);
  [[pos, 3, gl.FLOAT], [normal, 4, gl.BYTE], [light, 2, gl.FLOAT], [lie, 2, gl.FLOAT]].forEach(([data, n, type], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, false, 0, 0); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const texture = (picture, small, t = gl.createTexture()) => {
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, small); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (small) { gl.generateMipmap(gl.TEXTURE_2D); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    return t;
  };
  gl.activeTexture(gl.TEXTURE0); const baked = texture(lightMap, false), art = {};
  // Paint the patterns one by one, with a pause after each, so that scrolling stays smooth meanwhile
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture()); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, SIDE, SIDE, 10); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  for (let i = 0; i < 10; i++) { gl.activeTexture(gl.TEXTURE2); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, SIDE, SIDE, 1, gl.RGBA, gl.UNSIGNED_BYTE, painted[i] ||= pattern(i)); await pause(0); }
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.activeTexture(gl.TEXTURE0);
  const finish = new Float32Array(192), paint = new Float32Array(192);
  const repaint = (colours = {}) => MATERIALS.forEach((m, i) => { finish.set([m.rough, m.metal, m.pattern, m.glow], i * 4); paint.set([...linear(colours[m.name] || m.color), 1], i * 4); });
  repaint();

  const me = {
    gl, repaint,
    /** Puts a drawn picture on the sign, the card, the board, the notice, the plate, or the shared sheet ('prints'). */
    print(name, picture) { gl.activeTexture(gl.TEXTURE0); art[name] = texture(picture, true, art[name]); },
    /**
     * One picture. s: { w, h, view, shift, field, open, lamp, shut, sign, card, plate, swing, top } where open, lamp
     * and shut run from 0 to 1, sign, card, plate and swing are angles, and nothing above top is drawn.
     */
    draw(s) { for (const part of me.parts(s)) part(); },
    /** The same picture in five steps. */
    parts(s) {
      if (canvas.width !== s.w || canvas.height !== s.h) { canvas.width = s.w; canvas.height = s.h; }
      gl.viewport(0, 0, s.w, s.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(all);
      const cam = lens(s.view, s.w / s.h, s.shift), eye = eyeOf(s.view), open = Math.max(0, s.open), shut = Math.max(0, s.shut || 0), lit = Math.min(open, 1 - shut), up = move(0, open * 3.12, 0), down = move(0, (1 - shut) * 3.06, 0);
      const parts = {
        sign: about('x', s.sign || 0, [0, 3.88, .06]), card: about('y', s.card || 0, [-.89, 1.54, -.02]), plate: about('z', s.plate || 0, [-2.16, 1.72, 0]),
        lamp0: about('z', (s.swing || 0) * 1.1, [.76, 3.05, -1.1]), lamp1: about('z', s.swing || 0, [1.46, 3.05, -1.1]), lamp2: about('z', (s.swing || 0) * .9, [-.95, 3.05, -1.2]),
      };
      if (open < .995) for (const g of ['front0', 'front1', 'front2', 'front3', 'front4', 'pane2', 'pane3', 'pane4']) parts[g] = up;
      if (shut > .005) for (const g of ['shutter', 'shutter2', 'notice']) parts[g] = down;
      const rolls = (g) => /^(front|shut|notice)/.test(g), there = Object.keys(groups).filter((g) => !/^(ground|glass|pane)/.test(g) && (parts[g] || !rolls(g))), fixed = s.top ? [] : there.filter((g) => !rolls(g));
      const use = ({ p, u }) => {
        gl.useProgram(p); gl.uniformMatrix4fv(u.uCam, false, cam); if (u.uEye) gl.uniform3fv(u.uEye, eye); if (u.uLight) gl.uniform1i(u.uLight, 0); if (u.uMat) gl.uniform4fv(u.uMat, finish); if (u.uCol) gl.uniform4fv(u.uCol, paint);
        if (u.uPattern) { gl.uniform1i(u.uPattern, 2); gl.uniform3fv(u.uField, s.field || [1, .57, .03]); gl.uniform3fv(u.uSun, sun); gl.uniform1f(u.uDay, .3 + .7 * lit); gl.uniform1f(u.uLamp, s.lamp); if (u.uArt) gl.uniform1i(u.uArt, 1); }
        return (g, face) => { const { from, count, face: last } = groups[g], a = face ? last : from; gl.uniformMatrix4fv(u.uPart, false, parts[g] || ONE); if (u.uClip) gl.uniform1f(u.uClip, rolls(g) || g.startsWith('pane') ? 3.05 : s.top || 99); gl.drawElements(gl.TRIANGLES, from + count - a, gl.UNSIGNED_SHORT, a * 2); };
      };
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, baked); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
      return [() => {
        gl.enable(gl.BLEND); gl.depthMask(false); use(shadow)('ground'); gl.depthMask(true); gl.disable(gl.BLEND);
      }, () => { // first only the distances, then the colours: that way every dot is worked out once, for whatever is in front
        const put = use(depth); gl.colorMask(false, false, false, false); fixed.forEach((g) => put(g)); gl.colorMask(true, true, true, true);
      }, () => {
        const put = use(plain); fixed.forEach((g) => put(g));
      }, () => { // what rolls up and down, then the pictures on top of the paper they are printed on
        const put = use(special); gl.uniform1i(special.u.uPrint, 0); there.filter((g) => !fixed.includes(g)).forEach((g) => put(g));
        gl.uniform1i(special.u.uPrint, 1); gl.enable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); gl.activeTexture(gl.TEXTURE1);
        for (const g of there) { const cut = SHEET[g], t = art[cut ? 'prints' : g]; if (!t) continue; gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform4f(special.u.uCut, ...(cut || [0, 0, 1, 1])); gl.uniform4fv(special.u.uRect, groups[g].rect); put(g, true); }
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
      }, () => {
        const put = use(glass); gl.enable(gl.BLEND); gl.depthMask(false); for (const g of ['glass', 'pane2', 'pane3', 'pane4']) if (g === 'glass' || parts[g]) put(g); gl.depthMask(true); gl.disable(gl.BLEND);
      }];
    },
    /** The first picture takes long, because the graphics driver only now gets to work. So take it in steps, with room for the page between them. */
    async warm(s) { for (const part of me.parts(s)) { part(); gl.flush(); await pause(40); } },
  };
  return me;
}
