// Works out how sunlight, sky and lamps fall on the shop, by following rays of light. Writes one brightness per
// spot of the light map, twice: once for daylight and once for the lamps, so that the lamps can be switched on.
// tools/shop3d.mjs compiles and runs it. Usage: bake scene.in light.out samples threads
#include <math.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static inline V v3(float x, float y, float z) { return (V){x, y, z}; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float s) { return v3(a.x * s, a.y * s, a.z * s); }
static inline V had(V a, V b) { return v3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline V norm(V a) { return mul(a, 1 / sqrtf(dot(a, a) + 1e-20f)); }

typedef struct { V a, e1, e2, n; int patch; uint8_t mask; } Tri;
typedef struct { V lo, hi; int left, count; } Node; // count > 0: a leaf that starts at left
typedef struct { int nu, nv, x, y, w, h, two; uint8_t mask, sees; V color, glow; float *us, *vs; V *p, *n; } Patch;
typedef struct { V c, u, v, n, power; float area; } Lamp;
static Tri *T; static int nT; static Node *B; static int nB; static Patch *P; static int nP; static Lamp *Lp; static int nL;
static int W, H, SPP; static V sun, sunE, skyTop, skyLow, page; static float *out, *half; // daylight first, then the lamps, one map after the other

static V tmin(V a, V b) { return v3(fminf(a.x, b.x), fminf(a.y, b.y), fminf(a.z, b.z)); }
static V tmax(V a, V b) { return v3(fmaxf(a.x, b.x), fmaxf(a.y, b.y), fmaxf(a.z, b.z)); }
static float ax(V a, int i) { return i == 0 ? a.x : i == 1 ? a.y : a.z; }
static void build(int node, int from, int n) {
  V lo = v3(1e9, 1e9, 1e9), hi = v3(-1e9, -1e9, -1e9), cl = lo, ch = hi;
  for (int i = from; i < from + n; i++) { V a = T[i].a, b = add(a, T[i].e1), c = add(a, T[i].e2); V l = tmin(a, tmin(b, c)), h = tmax(a, tmax(b, c)); lo = tmin(lo, l); hi = tmax(hi, h); V m = mul(add(l, h), .5f); cl = tmin(cl, m); ch = tmax(ch, m); }
  B[node].lo = lo; B[node].hi = hi;
  float best = 1e30f; int bestAxis = -1, bestSplit = 0; enum { K = 16 };
  if (n > 2) for (int k = 0; k < 3; k++) {
    float a = ax(cl, k), e = ax(ch, k) - a; if (e < 1e-6f) continue;
    int cnt[K] = {0}; V bl[K], bh[K]; for (int i = 0; i < K; i++) { bl[i] = v3(1e9, 1e9, 1e9); bh[i] = v3(-1e9, -1e9, -1e9); }
    for (int i = from; i < from + n; i++) { V p = T[i].a, q = add(p, T[i].e1), c = add(p, T[i].e2); V l = tmin(p, tmin(q, c)), h = tmax(p, tmax(q, c)); int s = (int)((ax(mul(add(l, h), .5f), k) - a) / e * K); if (s >= K) s = K - 1; if (s < 0) s = 0; cnt[s]++; bl[s] = tmin(bl[s], l); bh[s] = tmax(bh[s], h); }
    for (int s = 1; s < K; s++) { V l1 = v3(1e9, 1e9, 1e9), h1 = v3(-1e9, -1e9, -1e9), l2 = l1, h2 = h1; int c1 = 0, c2 = 0; for (int i = 0; i < s; i++) if (cnt[i]) { c1 += cnt[i]; l1 = tmin(l1, bl[i]); h1 = tmax(h1, bh[i]); } for (int i = s; i < K; i++) if (cnt[i]) { c2 += cnt[i]; l2 = tmin(l2, bl[i]); h2 = tmax(h2, bh[i]); } if (!c1 || !c2) continue;
      V d1 = sub(h1, l1), d2 = sub(h2, l2); float cost = c1 * (d1.x * d1.y + d1.y * d1.z + d1.z * d1.x) + c2 * (d2.x * d2.y + d2.y * d2.z + d2.z * d2.x); if (cost < best) { best = cost; bestAxis = k; bestSplit = s; } }
  }
  V d = sub(hi, lo); float leaf = n * (d.x * d.y + d.y * d.z + d.z * d.x);
  if (bestAxis < 0 || (n <= 4 && best >= leaf)) { B[node].left = from; B[node].count = n; return; }
  float a = ax(cl, bestAxis), e = ax(ch, bestAxis) - a; int i = from, j = from + n - 1;
  while (i <= j) { V p = T[i].a, q = add(p, T[i].e1), c = add(p, T[i].e2); int s = (int)((ax(mul(add(tmin(p, tmin(q, c)), tmax(p, tmax(q, c))), .5f), bestAxis) - a) / e * K); if (s >= K) s = K - 1; if (s < bestSplit) i++; else { Tri t = T[i]; T[i] = T[j]; T[j--] = t; } }
  int m = i - from; if (m == 0 || m == n) { B[node].left = from; B[node].count = n; return; }
  int l = nB; nB += 2; B[node].left = l; B[node].count = 0; build(l, from, m); build(l + 1, from + m, n - m);
}
static inline float slab(const Node *b, V o, V inv, float far) { float x1 = (b->lo.x - o.x) * inv.x, x2 = (b->hi.x - o.x) * inv.x, y1 = (b->lo.y - o.y) * inv.y, y2 = (b->hi.y - o.y) * inv.y, z1 = (b->lo.z - o.z) * inv.z, z2 = (b->hi.z - o.z) * inv.z; float t0 = fmaxf(fmaxf(fminf(x1, x2), fminf(y1, y2)), fminf(z1, z2)), t1 = fminf(fminf(fmaxf(x1, x2), fmaxf(y1, y2)), fmaxf(z1, z2)); return t1 >= fmaxf(t0, 0) && t0 < far ? t0 : 1e30f; }
/** The nearest triangle, or with any set, whether there is one at all. */
static int hit(V o, V d, float far, uint8_t sees, int any, float *tOut) {
  V inv = v3(1 / d.x, 1 / d.y, 1 / d.z); int st[64], sp = 0, best = -1; st[sp++] = 0;
  while (sp) { const Node *b = &B[st[--sp]]; if (slab(b, o, inv, far) > 1e29f) continue;
    if (b->count) { for (int i = b->left; i < b->left + b->count; i++) { const Tri *t = &T[i]; if (!(t->mask & sees)) continue; V p = cross(d, t->e2); float det = dot(t->e1, p); if (fabsf(det) < 1e-12f) continue; float f = 1 / det; V s = sub(o, t->a); float u = f * dot(s, p); if (u < 0 || u > 1) continue; V q = cross(s, t->e1); float v = f * dot(d, q); if (v < 0 || u + v > 1) continue; float h = f * dot(t->e2, q); if (h > 1e-4f && h < far) { far = h; best = i; if (any) return i; } } }
    else { float a = slab(&B[b->left], o, inv, far), c = slab(&B[b->left + 1], o, inv, far); if (a < c) { if (c < 1e29f) st[sp++] = b->left + 1; if (a < 1e29f) st[sp++] = b->left; } else { if (a < 1e29f) st[sp++] = b->left; if (c < 1e29f) st[sp++] = b->left + 1; } } }
  *tOut = far; return best;
}
typedef struct { uint64_t s; } Rng;
static inline float rnd(Rng *r) { r->s ^= r->s << 13; r->s ^= r->s >> 7; r->s ^= r->s << 17; return (r->s >> 40) * (1.f / 16777216.f); }
static void basis(V n, V *a, V *b) { *a = norm(fabsf(n.y) < .9f ? cross(v3(0, 1, 0), n) : cross(v3(1, 0, 0), n)); *b = cross(n, *a); }
static V sky(V d) { if (d.y < 0) return page; float t = powf(d.y, .6f); return add(mul(skyLow, 1 - t), mul(skyTop, t)); }
/** Light that comes straight from the sun (0) and the lamps (1). */
static void direct(V p, V n, uint8_t sees, Rng *r, V thr, V *L) {
  V sum = v3(0, 0, 0); float t; V a, b; basis(sun, &a, &b);
  float q = 6.2831853f * rnd(r), k = .045f * sqrtf(rnd(r)); V d = norm(add(sun, add(mul(a, k * cosf(q)), mul(b, k * sinf(q))))); float c = dot(n, d); // a soft-edged sun
  if (c > 0 && hit(p, d, 1e9, sees, 1, &t) < 0) L[0] = add(L[0], had(thr, mul(sunE, c / 3.1415927f)));
  for (int i = 0; i < nL; i++) { const Lamp *l = &Lp[i]; V s = add(l->c, add(mul(l->u, rnd(r) - .5f), mul(l->v, rnd(r) - .5f))), e = sub(s, p); float r2 = dot(e, e), R = sqrtf(r2); if (R > 7) continue; d = mul(e, 1 / R); float cs = dot(n, d), cl = -dot(l->n, d); if (cs <= 0 || cl <= 0) continue; if (hit(p, d, R - .01f, sees, 1, &t) < 0) sum = add(sum, mul(l->power, cs * cl * l->area / (3.1415927f * fmaxf(r2, .01f)))); }
  L[1] = add(L[1], had(thr, sum));
}
static void light(V p, V n, uint8_t sees, Rng *r, V *L) {
  V thr = v3(1, 1, 1); direct(p, n, sees, r, thr, L);
  for (int depth = 0; depth < 5; depth++) {
    V a, b; basis(n, &a, &b); float q = 6.2831853f * rnd(r), u = rnd(r), s = sqrtf(u); V d = norm(add(add(mul(a, s * cosf(q)), mul(b, s * sinf(q))), mul(n, sqrtf(1 - u)))); float t; int i = hit(p, d, 1e9, sees, 0, &t);
    if (i < 0) { L[0] = add(L[0], had(thr, sky(d))); break; }
    const Tri *h = &T[i]; const Patch *q2 = &P[h->patch]; V m = h->n; if (dot(m, d) > 0) { if (!q2->two) break; m = mul(m, -1); }
    thr = had(thr, q2->color); p = add(add(p, mul(d, t)), mul(m, 1e-3f)); n = m;
    direct(p, n, sees, r, thr, L);
    float k = fmaxf(thr.x, fmaxf(thr.y, thr.z)); if (depth > 1) { if (rnd(r) > k) break; thr = mul(thr, 1 / k); }
  }
}
static int next = 0; static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static int cell(const float *s, int n, float x, float *f) { int i = 0; while (i < n - 2 && x > s[i + 1]) i++; float d = s[i + 1] - s[i]; *f = d > 1e-9f ? (x - s[i]) / d : 0; return i; }
static void *work(void *arg) {
  (void)arg; for (;;) { pthread_mutex_lock(&lock); int k = next++; pthread_mutex_unlock(&lock); if (k >= nP) return 0; const Patch *q = &P[k]; if (!q->sees) continue;
    for (int y = 0; y < q->h; y++) for (int x = 0; x < q->w; x++) { Rng r = {0x9E3779B97F4A7C15ull ^ ((uint64_t)(q->y + y) * 73856093u + (uint64_t)(q->x + x) * 19349663u + 1)}; for (int i = 0; i < 4; i++) rnd(&r); V sum[2][2] = {{{0}}};
      for (int i = 0; i < SPP; i++) { float s = q->w > 1 ? (x + rnd(&r) - .5f) / (q->w - 1) : rnd(&r), t = q->h > 1 ? (y + rnd(&r) - .5f) / (q->h - 1) : rnd(&r); s = fminf(fmaxf(s, .004f), .996f); t = fminf(fmaxf(t, .004f), .996f); float fu, fv; int iu = cell(q->us, q->nu, s, &fu), iv = cell(q->vs, q->nv, t, &fv); int a = iv * q->nu + iu;
        #define MIX(F) add(mul(add(mul(q->F[a], 1 - fu), mul(q->F[a + 1], fu)), 1 - fv), mul(add(mul(q->F[a + q->nu], 1 - fu), mul(q->F[a + q->nu + 1], fu)), fv))
        V n = norm(MIX(n)), p = add(MIX(p), mul(n, 2e-3f)); V L[2] = {{0}}; light(p, n, q->sees, &r, L); for (int k = 0; k < 2; k++) { float m = fmaxf(L[k].x, fmaxf(L[k].y, L[k].z)); if (m > 12) L[k] = mul(L[k], 12 / m); sum[k][i & 1] = add(sum[k][i & 1], L[k]); } }
      for (int k = 0; k < 2; k++) { size_t at = 3 * ((size_t)(k * H + q->y + y) * W + q->x + x); float *o = out + at, *g = half + at; V all = mul(add(sum[k][0], sum[k][1]), 1.f / SPP), one = mul(sum[k][0], 2.f / SPP); o[0] = all.x; o[1] = all.y; o[2] = all.z; g[0] = one.x; g[1] = one.y; g[2] = one.z; } } }
}
/** Smooths the grain that is left, more where the two halves of the samples disagree. */
static void smooth(float *out, float *half) {
  for (int k = 0; k < nP; k++) { const Patch *q = &P[k]; if (!q->sees) continue; int n = q->w * q->h; V *c = malloc(n * sizeof(V)), *d = malloc(n * sizeof(V)); float *e = malloc(n * sizeof(float));
    for (int y = 0; y < q->h; y++) for (int x = 0; x < q->w; x++) { float *o = out + 3 * ((q->y + y) * W + q->x + x); c[y * q->w + x] = v3(o[0], o[1], o[2]); }
    for (int y = 0; y < q->h; y++) for (int x = 0; x < q->w; x++) { float s = 0; int m = 0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { int X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= q->w || Y >= q->h) continue; float *o = out + 3 * ((q->y + Y) * W + q->x + X), *g = half + 3 * ((q->y + Y) * W + q->x + X); float D = (o[0] + o[1] + o[2] - g[0] - g[1] - g[2]) / 3; s += D * D; m++; } e[y * q->w + x] = sqrtf(s / m) + 2e-3f; }
    for (int pass = 0; pass < 3; pass++) { int st = 1 << pass; for (int y = 0; y < q->h; y++) for (int x = 0; x < q->w; x++) { V a = c[y * q->w + x], s = v3(0, 0, 0); float w = 0, sg = 2.2f * e[y * q->w + x] / (1 + pass * .8f); for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { int X = x + i * st, Y = y + j * st; if (X < 0 || Y < 0 || X >= q->w || Y >= q->h) continue; V b = c[Y * q->w + X]; float D = (fabsf(a.x - b.x) + fabsf(a.y - b.y) + fabsf(a.z - b.z)) / 3; float g = expf(-(i * i + j * j) / 3.f - D * D / (2 * sg * sg)); s = add(s, mul(b, g)); w += g; } d[y * q->w + x] = mul(s, 1 / w); } V *tmp = c; c = d; d = tmp; }
    for (int y = 0; y < q->h; y++) for (int x = 0; x < q->w; x++) { float *o = out + 3 * ((q->y + y) * W + q->x + x); V a = c[y * q->w + x]; o[0] = a.x; o[1] = a.y; o[2] = a.z; } free(c); free(d); free(e); }
}
static void rd(void *p, size_t s, size_t n, FILE *f) { if (fread(p, s, n, f) != n) { fprintf(stderr, "short file\n"); exit(1); } }
int main(int argc, char **argv) {
  if (argc < 5) return 1; FILE *f = fopen(argv[1], "rb"); SPP = atoi(argv[3]); int threads = atoi(argv[4]); int32_t hd[4]; rd(hd, 4, 4, f); W = hd[0]; H = hd[1]; nP = hd[2]; nL = hd[3]; V env[6]; rd(env, sizeof(V), 6, f); sun = norm(env[0]); sunE = env[1]; skyTop = env[2]; skyLow = env[3]; page = env[4];
  P = calloc(nP, sizeof(Patch)); for (int i = 0; i < nP; i++) { Patch *q = &P[i]; int32_t a[9]; rd(a, 4, 9, f); q->nu = a[0]; q->nv = a[1]; q->x = a[2]; q->y = a[3]; q->w = a[4]; q->h = a[5]; q->mask = a[6]; q->sees = a[7]; q->two = a[8]; rd(&q->color, sizeof(V), 1, f); q->us = malloc(4 * q->nu); q->vs = malloc(4 * q->nv); rd(q->us, 4, q->nu, f); rd(q->vs, 4, q->nv, f); int n = q->nu * q->nv; q->p = malloc(n * sizeof(V)); q->n = malloc(n * sizeof(V)); rd(q->p, sizeof(V), n, f); rd(q->n, sizeof(V), n, f); nT += (q->nu - 1) * (q->nv - 1) * 2; }
  Lp = malloc((nL + 1) * sizeof(Lamp)); for (int i = 0; i < nL; i++) { V a[5]; rd(a, sizeof(V), 5, f); Lp[i] = (Lamp){a[0], a[1], a[2], norm(a[3]), a[4], sqrtf(dot(cross(a[1], a[2]), cross(a[1], a[2])))}; } fclose(f);
  T = malloc(nT * sizeof(Tri)); int t = 0; for (int i = 0; i < nP; i++) { Patch *q = &P[i]; if (!q->mask) continue; for (int v = 0; v < q->nv - 1; v++) for (int u = 0; u < q->nu - 1; u++) { int a = v * q->nu + u; int id[2][3] = {{a, a + 1, a + q->nu + 1}, {a, a + q->nu + 1, a + q->nu}}; for (int k = 0; k < 2; k++) { V p0 = q->p[id[k][0]], e1 = sub(q->p[id[k][1]], p0), e2 = sub(q->p[id[k][2]], p0), n = cross(e1, e2); if (dot(n, n) < 1e-16f) continue; V m = add(q->n[id[k][0]], add(q->n[id[k][1]], q->n[id[k][2]])); n = norm(n); if (dot(n, m) < 0) n = mul(n, -1); T[t++] = (Tri){p0, e1, e2, n, i, q->mask}; } } } nT = t;
  B = malloc(2 * (nT + 1) * sizeof(Node)); nB = 1; build(0, 0, nT); out = calloc((size_t)W * H * 6, 4); half = calloc((size_t)W * H * 6, 4);
  pthread_t th[64]; for (int i = 0; i < threads; i++) pthread_create(&th[i], 0, work, 0); for (int i = 0; i < threads; i++) pthread_join(th[i], 0); smooth(out, half); smooth(out + (size_t)W * H * 3, half + (size_t)W * H * 3);
  f = fopen(argv[2], "wb"); fwrite(out, 4, (size_t)W * H * 6, f); fclose(f); return 0;
}
