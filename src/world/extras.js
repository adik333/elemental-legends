// Things only the filmed realms use: a photographed evening sky, cherry blossom and scanned props. Every one is optional: without it the older look stays.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/addons/GLTFLoader.js';
import { cluster } from './lod.js';
import { loadPicture } from '../core/util.js';

export const EXTRA = { sky: null, blossom: null, props: null };
const at = f => new URL('../../assets/ember/' + f, import.meta.url);
/** Scans are far denser than a street corner needs. */
const CELL = { barrel: .022, crate: .03, basket: .0085, vase: .016 };
function fit(g, name) { const c = CELL[name]; if (!c) return g; g.userData.mapped = true; const o = cluster(g, c); o.userData.mapped = true; return o; }
export async function loadExtras(ani = 4) {
  await Promise.all([
    (async () => { try { const t = new THREE.Texture(await loadPicture(at('sky.webp'))); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; EXTRA.sky = t; } catch { } })(),
    (async () => { try { const t = new THREE.Texture(await loadPicture(at('blossom.webp'))); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ani; t.needsUpdate = true; EXTRA.blossom = t; } catch { } })(),
    (async () => { try { const b = await (await fetch(at('props.glb'))).arrayBuffer(), g = await new GLTFLoader().parseAsync(b, ''); g.scene.updateMatrixWorld(true); const P = {}; for (const o of g.scene.children) { const l = []; o.traverse(m => { if (m.isMesh) l.push({ geo: fit(m.geometry.clone().applyMatrix4(m.matrixWorld), o.name), mat: m.material }); }); P[o.name] = l; } EXTRA.props = P; } catch (e) { console.warn('props', e); } })()]);
}
