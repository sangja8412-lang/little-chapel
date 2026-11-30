// three@0.170.0 — 웹은 CDN ES 모듈을 먼저 시도하고, 앱(capacitor://)과 오프라인은 저장소 안 사본을 쓴다.
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
let THREE;
const localOnly = !/^https?:$/.test(location.protocol);
try {
  if (localOnly) throw new Error('local bundle');
  THREE = await import(CDN);
} catch (error) {
  if (!localOnly) console.warn('[chapel] CDN unavailable, using the local three.js build.', error);
  THREE = await import('./vendor/three.module.js?v=261130223526');
}
export default THREE;
