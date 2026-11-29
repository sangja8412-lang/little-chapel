// three@0.170.0 — CDN ES Module first, the vendored copy as a offline fallback.
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
let THREE;
try {
  THREE = await import(CDN);
} catch (error) {
  console.warn('[chapel] CDN unavailable, using the local three.js build.', error);
  THREE = await import('./vendor/three.module.js?v=261130001739');
}
export default THREE;
