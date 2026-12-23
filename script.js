import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- 1. SCROLL ANIMATIONS ---
setTimeout(() => {
    if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
        gsap.registerPlugin(ScrollTrigger);

        // Project Cards (Slot in from bottom)
        gsap.utils.toArray('.project-card').forEach((card, i) => {
            gsap.fromTo(card, 
                { y: 50, opacity: 0 },
                { scrollTrigger: { trigger: card, start: "top 90%" }, y: 0, opacity: 1, duration: 0.6, delay: (i % 3) * 0.1 }
            );
        });

        // Logs (Fade in)
        gsap.utils.toArray('.log-entry').forEach((log, i) => {
            gsap.fromTo(log,
                { x: -30, opacity: 0 },
                { scrollTrigger: { trigger: log, start: "top 90%" }, x: 0, opacity: 1, duration: 0.5 }
            );
        });
        
        // Vision (Zoom in)
        gsap.fromTo('.vision-container', 
            { scale: 0.95, opacity: 0 },
            { scrollTrigger: { trigger: '#vision', start: "top 80%" }, scale: 1, opacity: 1, duration: 0.8 }
        );
    }
}, 100);

// --- 2. BACKGROUND CONTOUR PLANE ---
const bgContainer = document.getElementById('bg-canvas-container');

if (bgContainer) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xf3f1ec, 0.045); 

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 1, 5); 

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    bgContainer.appendChild(renderer.domElement);

    const planeGeometry = new THREE.PlaneGeometry(100, 100, 50, 50); 
    const planeMaterial = new THREE.MeshBasicMaterial({ 
        color: 0x121212,
        wireframe: true,
        transparent: true,
        opacity: 0.07 
    });

    const terrain = new THREE.Mesh(planeGeometry, planeMaterial);
    terrain.rotation.x = -Math.PI / 2; 
    terrain.position.y = -3; 
    terrain.position.z = -10;
    scene.add(terrain);

    let mouseX = 0;
    let mouseY = 0;
    document.addEventListener('mousemove', (event) => {
        mouseX = (event.clientX / window.innerWidth) - 0.5;
        mouseY = (event.clientY / window.innerHeight) - 0.5;
    });

    const clock = new THREE.Clock();

    function animateBg() {
        requestAnimationFrame(animateBg);
        const time = clock.getElapsedTime();

        const positionAttribute = planeGeometry.attributes.position;
        for (let i = 0; i < positionAttribute.count; i++) {
            const x = positionAttribute.getX(i);
            const y = positionAttribute.getY(i);
            const zHeight = Math.sin(x * 0.2 + time * 0.5) * 1.5 + Math.sin(y * 0.2 + time * 0.8) * 1.5;
            positionAttribute.setZ(i, zHeight);
        }
        positionAttribute.needsUpdate = true;

        const scrollPercent = window.scrollY * 0.002;
        camera.position.y = 1 + scrollPercent * 3; 
        camera.rotation.x = -scrollPercent * 0.2; 
        terrain.rotation.z = mouseX * 0.05;

        renderer.render(scene, camera);
    }
    animateBg();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

// --- 3. EMBODIMENTS: one point cloud that re-forms into every robot I've worked with ---
const container = document.getElementById('canvas-container');

if (container) {
    const N = 3600;                       // same particle count for every body
    const INK = [0.07, 0.07, 0.07];
    const SIGNAL = [0.014, 0.050, 0.423];
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- geometry samplers (surface points on simple solids) ----------
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
    const len = a => Math.hypot(a[0], a[1], a[2]);
    const norm = a => mul(a, 1 / (len(a) || 1));
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const basis = axis => {
        const w = norm(axis);
        const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const u = norm(cross(w, t));
        return [u, cross(w, u), w];
    };

    // each primitive: { area, sample(), accent }
    const box = (c, s, accent = false) => ({
        accent,
        area: 2 * (s[0] * s[1] + s[1] * s[2] + s[0] * s[2]),
        sample() {
            const faces = [[0, 1, 2], [1, 2, 0], [0, 2, 1]];
            const a = [s[0] * s[1], s[1] * s[2], s[0] * s[2]];
            let r = Math.random() * (a[0] + a[1] + a[2]);
            const f = r < a[0] ? 0 : r < a[0] + a[1] ? 1 : 2;
            const [i, j, k] = faces[f];
            const p = [0, 0, 0];
            p[i] = (Math.random() - 0.5) * s[i];
            p[j] = (Math.random() - 0.5) * s[j];
            p[k] = (Math.random() < 0.5 ? -0.5 : 0.5) * s[k];
            return add(c, p);
        }
    });
    const cyl = (a, b, r, accent = false) => {
        const d = sub(b, a), L = len(d), [u, v] = basis(d);
        return {
            accent, area: 2 * Math.PI * r * L,
            sample() {
                const t = Math.random(), th = Math.random() * Math.PI * 2;
                return add(add(a, mul(d, t)), add(mul(u, Math.cos(th) * r), mul(v, Math.sin(th) * r)));
            }
        };
    };
    const sph = (c, r, accent = false) => ({
        accent, area: 4 * Math.PI * r * r,
        sample() {
            const z = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - z * z);
            return add(c, [r * s * Math.cos(th), r * z, r * s * Math.sin(th)]);
        }
    });
    const ring = (c, axis, R, r, accent = false) => {
        const [u, v, w] = basis(axis);
        return {
            accent, area: 4 * Math.PI * Math.PI * R * r,
            sample() {
                const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 2;
                const radial = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
                return add(c, add(mul(radial, R + r * Math.cos(b)), mul(w, r * Math.sin(b))));
            }
        };
    };
    const disk = (c, axis, r, accent = false) => {
        const [u, v] = basis(axis);
        return {
            accent, area: Math.PI * r * r,
            sample() {
                const rr = r * Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2;
                return add(c, add(mul(u, rr * Math.cos(th)), mul(v, rr * Math.sin(th))));
            }
        };
    };
    // part of a cylinder shell around the z axis, from angle a0 to a1 (radians, 0 = +x, PI/2 = up)
    const arc = (c, r, w, a0, a1, accent = false) => ({
        accent, area: r * Math.abs(a1 - a0) * w,
        sample() {
            const a = a0 + Math.random() * (a1 - a0), z = (Math.random() - 0.5) * w;
            return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + z];
        }
    });
    // a jointed chain: links as cylinders, joints as spheres
    const chain = (pts, r0, r1, accentLast = false) => {
        const parts = [];
        for (let i = 0; i < pts.length - 1; i++) {
            const r = r0 + (r1 - r0) * (i / Math.max(1, pts.length - 2));
            parts.push(cyl(pts[i], pts[i + 1], r));
            parts.push(sph(pts[i], r * 1.35));
        }
        parts.push(sph(pts[pts.length - 1], r1 * 1.2, accentLast));
        return parts;
    };
    // a track module: two flat runs, two end rollers, an outer side plate
    const track = (c, L = 0.5, r = 0.13, w = 0.15) => {
        const [x, y, z] = c, out = Math.sign(z) || 1;
        return [
            box([x, y + r, z], [L, 0.012, w]), box([x, y - r, z], [L, 0.012, w]),
            cyl([x - L / 2, y, z - w / 2], [x - L / 2, y, z + w / 2], r),
            cyl([x + L / 2, y, z - w / 2], [x + L / 2, y, z + w / 2], r),
            box([x, y, z + out * w / 2], [L, r * 1.3, 0.012]),
        ];
    };

    // ---------- the bodies (metres-ish; normalised later) ----------
    const robots = [
        {
            name: 'Bi-manual harvesting robot', ctx: 'AgRobotics · VLA policy, dual-arm planning, field navigation',
            parts: () => {
                const p = [
                    box([0, 0.35, 0], [1.7, 0.16, 0.72]),
                    box([-0.5, 0.56, 0], [0.5, 0.24, 0.56]), box([0.02, 0.56, 0], [0.46, 0.24, 0.56]),
                    cyl([0.6, 0.43, 0], [0.6, 1.25, 0], 0.07),
                    box([0.6, 1.25, 0], [0.24, 0.24, 0.38]),
                    box([0.62, 1.45, 0], [0.09, 0.07, 0.24], true),            // stereo camera
                ];
                for (const sx of [-0.6, 0.6]) for (const sz of [-0.42, 0.42]) p.push(...track([sx, 0.14, sz]));   // front and rear track pairs
                for (const sz of [-0.22, 0.22]) {
                    const s = Math.sign(sz);
                    p.push(...chain([[0.6, 1.2, sz], [0.9, 1.05, sz + s * 0.2], [1.1, 0.8, sz + s * 0.12], [1.18, 0.62, sz]], 0.055, 0.045));
                    for (const f of [[0.06, 0], [-0.03, 0.05], [-0.03, -0.05]])    // three-finger gripper
                        p.push(cyl([1.18, 0.62, sz], [1.18 + f[0], 0.48, sz + f[1]], 0.016, true));
                }
                return p;
            }
        },
        {
            name: 'Shadow Dexterous Hand (24-DoF)', ctx: 'In-hand reorientation \u00b7 PPO from scratch, MuJoCo Warp',
            parts: () => {
                // Drawn as a line drawing (edges, finger centre-lines, joint dots) so it stays
                // legible from every angle. Palm-up on its forearm housing, fingers curling up
                // around a cube resting in the palm; fingertips and the cube are the accents.
                const T = 0.011;
                const line = (a, b, acc = false) => cyl(a, b, T, acc);
                const edges = (c, sx, sy, sz, acc = false) => {          // 12 edges of an axis-aligned box
                    const out = [], hx = sx / 2, hy = sy / 2, hz = sz / 2;
                    const P = (i, j, k) => [c[0] + i * hx, c[1] + j * hy, c[2] + k * hz];
                    for (const j of [-1, 1]) for (const k of [-1, 1]) out.push(line(P(-1, j, k), P(1, j, k), acc));
                    for (const i of [-1, 1]) for (const k of [-1, 1]) out.push(line(P(i, -1, k), P(i, 1, k), acc));
                    for (const i of [-1, 1]) for (const j of [-1, 1]) out.push(line(P(i, j, -1), P(i, j, 1), acc));
                    return out;
                };
                const p = [];
                // forearm housing: two end rings and six lengthwise lines
                const R = 0.16, x0 = -0.62, x1 = -0.36, cy = 0.36;
                p.push(ring([x0, cy, 0], [1, 0, 0], R, 0.008), ring([x1, cy, 0], [1, 0, 0], R, 0.008));
                for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2; p.push(line([x0, cy + R * Math.cos(t), R * Math.sin(t)], [x1, cy + R * Math.cos(t), R * Math.sin(t)])); }
                // wrist: a short neck of four lines into the palm
                for (const [dy, dz] of [[0.06, 0.06], [0.06, -0.06], [-0.04, 0.06], [-0.04, -0.06]]) p.push(line([x1, cy + dy, dz], [-0.16, 0.34 + dy * 0.5, dz * 1.4]));
                // palm as a box outline
                p.push(...edges([0.06, 0.34, 0], 0.44, 0.09, 0.4));
                // four fingers: knuckle -> proximal -> middle -> tip, curling back over the cube
                const finger = pts => {
                    for (let i = 0; i < pts.length - 1; i++) p.push(line(pts[i], pts[i + 1]));
                    for (let i = 0; i < pts.length - 1; i++) p.push(sph(pts[i], 0.022));      // joint dots
                    p.push(sph(pts[pts.length - 1], 0.03, true));                            // fingertip
                };
                for (const [z, len] of [[-0.14, 0.92], [-0.047, 1.0], [0.047, 0.98], [0.14, 0.88]])
                    finger([[0.28, 0.39, z], [0.28 + 0.12 * len, 0.47, z], [0.28 + 0.19 * len, 0.6 * len, z], [0.28 + 0.14 * len, 0.72 * len, z * 0.9]]);
                // thumb from the side of the palm, opposing the fingers
                finger([[0.0, 0.37, 0.2], [0.1, 0.46, 0.31], [0.21, 0.56, 0.32], [0.29, 0.64, 0.26]]);
                // the cube in the palm, drawn as its 12 edges and turned 30 degrees
                const c = [0.1, 0.53, 0], h = 0.13, a = Math.PI / 6;
                const V = (sx, sy, sz) => [c[0] + h * (sx * Math.cos(a) - sz * Math.sin(a)), c[1] + h * sy, c[2] + h * (sx * Math.sin(a) + sz * Math.cos(a))];
                for (const [u, v] of [[[-1,-1,-1],[1,-1,-1]],[[-1,1,-1],[1,1,-1]],[[-1,-1,1],[1,-1,1]],[[-1,1,1],[1,1,1]],
                                      [[-1,-1,-1],[-1,1,-1]],[[1,-1,-1],[1,1,-1]],[[-1,-1,1],[-1,1,1]],[[1,-1,1],[1,1,1]],
                                      [[-1,-1,-1],[-1,-1,1]],[[1,-1,-1],[1,-1,1]],[[-1,1,-1],[-1,1,1]],[[1,1,-1],[1,1,1]]])
                    p.push(cyl(V(...u), V(...v), 0.008, true));
                return p;
            }
        },
        {
            name: 'KUKA LBR Med 7 + PI hexapod', ctx: 'IHSI · ARPA-H MarginDx · impedance force control',
            parts: () => {
                const p = [disk([0.55, 0.02, 0], [0, 1, 0], 0.42), disk([0.55, 0.42, 0], [0, 1, 0], 0.3),
                           box([0.55, 0.47, 0], [0.16, 0.06, 0.16], true)];   // tissue sample on the platform
                for (let i = 0; i < 6; i++) {
                    const a0 = (Math.floor(i / 2) * 120 + (i % 2 ? 18 : -18)) * Math.PI / 180;
                    const a1 = (Math.floor(((i + 1) % 6) / 2) * 120 + 60 + (i % 2 ? -18 : 18)) * Math.PI / 180;
                    p.push(cyl([0.55 + 0.38 * Math.cos(a0), 0.04, 0.38 * Math.sin(a0)], [0.55 + 0.26 * Math.cos(a1), 0.4, 0.26 * Math.sin(a1)], 0.022));
                }
                p.push(cyl([-0.55, 0, 0], [-0.55, 0.22, 0], 0.17));
                p.push(...chain([[-0.55, 0.22, 0], [-0.55, 0.7, 0], [-0.4, 1.1, 0], [-0.08, 1.32, 0], [0.25, 1.22, 0], [0.45, 0.95, 0], [0.55, 0.78, 0]], 0.1, 0.06));
                p.push(cyl([0.55, 0.78, 0], [0.55, 0.55, 0], 0.018, true));      // probe tip
                return p;
            }
        },
        {
            name: 'Unitree G1 humanoid', ctx: 'Whole-body motion planning · capture-point balance',
            parts: () => {
                const p = [sph([0, 1.6, 0], 0.11), box([0, 1.62, 0.09], [0.12, 0.04, 0.03], true),
                           box([0, 1.2, 0], [0.34, 0.46, 0.2]), box([0, 0.88, 0], [0.28, 0.14, 0.18])];
                for (const s of [-1, 1]) {
                    p.push(...chain([[s * 0.22, 1.36, 0], [s * 0.28, 1.08, 0.02], [s * 0.26, 0.84, 0.08]], 0.045, 0.035, true));
                    p.push(...chain([[s * 0.1, 0.82, 0], [s * 0.11, 0.45, 0.03], [s * 0.1, 0.09, 0]], 0.06, 0.05));
                    p.push(box([s * 0.1, 0.04, 0.04], [0.09, 0.05, 0.22]));
                }
                return p;
            }
        },
        {
            name: 'Franka Emika Panda', ctx: 'Visuomotor diffusion policy · pick-and-place',
            parts: () => [
                box([0.3, 0, 0], [1.1, 0.02, 0.7]),
                box([-0.1, 0.09, 0], [0.24, 0.16, 0.24]),
                ...chain([[-0.1, 0.17, 0], [-0.1, 0.62, 0], [0.02, 0.98, 0], [0.42, 0.92, 0], [0.55, 0.62, 0], [0.55, 0.46, 0]], 0.075, 0.055),
                box([0.55, 0.42, 0], [0.16, 0.05, 0.07]),
                box([0.55, 0.34, 0.035], [0.02, 0.1, 0.015], true), box([0.55, 0.34, -0.035], [0.02, 0.1, 0.015], true),
                box([0.62, 0.05, 0.16], [0.06, 0.06, 0.06], true),              // red cube
                ring([0.3, 0.05, -0.2], [0, 1, 0], 0.1, 0.03),                  // bowl
            ]
        },
        {
            name: 'GEM e4 autonomous vehicle', ctx: 'VLM navigation \u00b7 pedestrian-aware safety',
            parts: () => {
                // Drawn as a line drawing (edges only, no filled panels) so it stays legible from
                // every angle. Shape from a photo of UIUC's GEM e4: tall doors, framed windows,
                // big rounded rear roof corner, wheels in arches, ladder rack on legs, a
                // four-legged pyramid carrying the roof LiDAR. Front is +x.
                const T = 0.012;                                   // line thickness
                const line = (a, b, acc = false) => cyl(a, b, T, acc);
                const across = (x, y) => line([x, y, -0.67], [x, y, 0.67]);   // edge spanning the width
                const RY = 2.02;                                   // rack height
                const p = [];
                for (const z of [-0.67, 0.67]) {
                    // body side: sill, bumpers, front/rear edges, belt line, door seams
                    p.push(line([-0.51, 0.15, z], [0.48, 0.15, z]));
                    p.push(line([1.22, 0.19, z], [1.35, 0.19, z]), line([-1.4, 0.19, z], [-1.25, 0.19, z]));
                    p.push(line([1.35, 0.19, z], [1.35, 1.03, z]), line([-1.4, 0.19, z], [-1.4, 1.03, z]));
                    p.push(line([-1.4, 1.03, z], [1.35, 1.03, z]));
                    for (const x of [-0.45, 0.2]) p.push(line([x, 0.15, z], [x, 1.03, z]));
                    // wheel arches
                    for (const wx of [-0.88, 0.85]) p.push(arc([wx, 0.3, z], 0.37, 0.02, 0, Math.PI));
                    // cabin outline: C pillar -> rounded rear corner -> roof -> windscreen curve -> A pillar
                    p.push(line([-1.42, 1.03, z], [-1.42, 1.5, z]));
                    p.push(arc([-1.12, 1.5, z], 0.3, 0.02, Math.PI / 2, Math.PI));
                    p.push(line([-1.12, 1.8, z], [0.9, 1.8, z]));
                    p.push(arc([0.9, 1.68, z], 0.12, 0.02, 0, Math.PI / 2));
                    p.push(line([1.02, 1.68, z], [1.02, 1.03, z]));
                    // window dividers (rear quarter, B pillar)
                    for (const x of [-0.95, 0.2]) p.push(line([x, 1.03, z], [x, 1.8, z]));
                    // wheel rims (outer face) and hubs
                    for (const wx of [-0.88, 0.85]) {
                        p.push(ring([wx, 0.28, z], [0, 0, 1], 0.27, 0.012), ring([wx, 0.28, z], [0, 0, 1], 0.14, 0.01));
                    }
                    // side mirror
                    const s = Math.sign(z);
                    p.push(line([1.0, 1.2, s * 0.67], [1.0, 1.2, s * 0.8]), box([1.0, 1.2, s * 0.84], [0.04, 0.18, 0.09]));
                }
                // edges across the width: bumpers, belt, windscreen base, roof front/back, rear corner
                for (const [x, y] of [[1.35, 0.19], [1.35, 1.03], [-1.4, 0.19], [-1.4, 1.03], [1.02, 1.03], [1.02, 1.68], [0.9, 1.8], [-1.12, 1.8], [-1.42, 1.5]]) p.push(across(x, y));
                // ladder-frame roof rack on short legs
                for (const z of [-0.5, 0.5]) {
                    p.push(line([-1.42, RY, z], [1.38, RY, z]));
                    for (const x of [-1.1, 0.0, 0.8]) p.push(line([x, 1.8, z], [x, RY, z]));
                }
                for (const x of [-1.4, -0.6, 0.45, 1.36]) p.push(line([x, RY, -0.5], [x, RY, 0.5]));
                // four-legged pyramid to the roof LiDAR
                const apex = [0.05, 2.48, 0];
                for (const [dx, dz] of [[-0.38, -0.42], [-0.38, 0.42], [0.38, -0.42], [0.38, 0.42]]) p.push(line([0.05 + dx, RY, dz], apex));
                p.push(cyl(apex, [0.05, 2.6, 0], 0.09, true));                    // LiDAR
                // sensors on the rack: corner cameras, front sensor box, GNSS puck
                for (const [x, z] of [[1.4, 0.48], [1.4, -0.48], [-1.44, 0.48]]) p.push(box([x, RY + 0.05, z], [0.1, 0.06, 0.07], true));
                p.push(box([0.85, RY + 0.12, 0.28], [0.06, 0.13, 0.2], true));
                p.push(disk([-0.4, RY + 0.03, -0.22], [0, 1, 0], 0.06, true));
                return p;
            }
        },
        {
            name: 'ANYmal quadruped', ctx: 'RL locomotion · terrain-aware footstep planning',
            parts: () => {
                const p = [box([0, 0.62, 0], [0.8, 0.18, 0.32]), box([0.45, 0.63, 0], [0.09, 0.12, 0.22], true)];
                for (const sx of [-1, 1]) for (const sz of [-1, 1])
                    p.push(...chain([[sx * 0.32, 0.56, sz * 0.2], [sx * 0.42, 0.3, sz * 0.22], [sx * 0.32, 0.03, sz * 0.22]], 0.045, 0.035, true));
                return p;
            }
        },
        {
            name: 'Rocker-bogie rover', ctx: 'IIT Bombay \u00b7 SLAM, EKF sensor fusion, stair climbing',
            parts: () => {
                const p = [
                    box([0, 0.66, 0], [0.95, 0.1, 0.6]), box([-0.1, 0.77, 0], [0.5, 0.12, 0.4]),
                    cyl([0.32, 0.71, 0], [0.32, 1.12, 0], 0.03),
                    box([0.34, 1.15, 0], [0.08, 0.07, 0.22], true),                 // RGB-D camera head
                    disk([-0.25, 0.84, 0], [0, 1, 0], 0.06, true),                  // GPS
                    cyl([0.05, 0.6, -0.42], [0.05, 0.6, 0.42], 0.02),               // differential bar
                ];
                for (const s of [-1, 1]) {
                    const z = s * 0.42, P = [0.05, 0.6, z], K = [0.42, 0.42, z], Bp = [-0.3, 0.4, z];
                    const F = [0.6, 0.16, z], M = [0, 0.16, z], R = [-0.6, 0.16, z];
                    // rocker: pivot -> front wheel, pivot -> bogie; bogie: V to middle and rear wheels
                    p.push(cyl(P, K, 0.03), cyl(K, F, 0.03), cyl(P, Bp, 0.03), cyl(Bp, M, 0.03), cyl(Bp, R, 0.03));
                    p.push(sph(P, 0.045), sph(Bp, 0.045));
                    for (const h of [F, M, R]) {
                        const c = [h[0], h[1], h[2] + s * 0.07];
                        p.push(ring(c, [0, 0, 1], 0.12, 0.045), disk(c, [0, 0, 1], 0.05));
                    }
                }
                return p;
            }
        },
        {
            name: 'ROBOTIS AI Worker', ctx: 'Dynamic human-robot object handover',
            parts: () => {
                const p = [cyl([0, 0.02, 0], [0, 0.24, 0], 0.36), disk([0, 0.24, 0], [0, 1, 0], 0.36),
                           box([0, 0.7, 0], [0.12, 0.92, 0.12]), box([0, 1.25, 0], [0.34, 0.3, 0.26]),
                           box([0, 1.55, 0], [0.16, 0.15, 0.15]), box([0.09, 1.56, 0], [0.02, 0.05, 0.1], true)];
                for (const s of [-1, 1])
                    p.push(...chain([[0, 1.32, s * 0.2], [0.24, 1.15, s * 0.26], [0.5, 1.2, s * 0.14]], 0.04, 0.032, true));
                return p;
            }
        },
        {
            name: '5-DOF EMG prosthetic arm', ctx: 'On-device gesture classification · ESP32 TinyML',
            parts: () => {
                const p = [cyl([-0.75, 0.55, 0], [-0.1, 0.75, 0], 0.12),
                           ring([-0.45, 0.64, 0], [0.95, 0.3, 0], 0.125, 0.018, true),   // EMG electrode band
                           sph([-0.02, 0.78, 0], 0.08), box([0.16, 0.82, 0], [0.22, 0.08, 0.2])];
                for (const z of [-0.075, -0.025, 0.025, 0.075]) p.push(cyl([0.27, 0.84, z], [0.46, 0.9, z], 0.02, true));
                p.push(cyl([0.12, 0.82, 0.1], [0.24, 0.86, 0.2], 0.022, true));
                return p;
            }
        },
        {
            name: 'STM32 e-bike conversion kit', ctx: 'Dimension Six · firmware, BMS, custom ESC',
            parts: () => {
                const BB = [0, 0.32, 0], RH = [-0.55, 0.33, 0], FH = [0.6, 0.33, 0], ST = [-0.15, 0.85, 0], HT = [0.4, 0.86, 0];
                return [
                    ring(RH, [0, 0, 1], 0.33, 0.025), ring(FH, [0, 0, 1], 0.33, 0.025),
                    disk(RH, [0, 0, 1], 0.09, true),                               // hub motor
                    cyl(BB, ST, 0.025), cyl(ST, HT, 0.025), cyl(BB, [0.4, 0.78, 0], 0.03),
                    cyl([0.4, 0.86, 0], FH, 0.022), cyl(BB, RH, 0.02), cyl(ST, RH, 0.02),
                    box([0.2, 0.56, 0], [0.3, 0.09, 0.08], true),                  // battery pack
                    cyl([0.4, 0.86, 0], [0.4, 0.96, 0], 0.02), cyl([0.4, 0.96, -0.25], [0.4, 0.96, 0.25], 0.018),
                    box([-0.17, 0.9, 0], [0.22, 0.04, 0.09]),
                ];
            }
        },
    ];

    // sample a body into N points (area-weighted), normalise, and order by height
    function build(robot) {
        const parts = robot.parts();
        const w = p => Math.pow(p.area, 0.6) * (p.accent ? 1.6 : 1);   // favour small parts so arms and grippers read clearly
        const total = parts.reduce((s, p) => s + w(p), 0);
        const pts = [];
        for (const p of parts) {
            const k = Math.max(8, Math.round(N * w(p) / total));
            for (let i = 0; i < k; i++) pts.push({ p: p.sample(), a: p.accent });
        }
        while (pts.length > N) pts.splice(Math.floor(Math.random() * pts.length), 1);
        while (pts.length < N) pts.push(pts[Math.floor(Math.random() * pts.length)]);
        // normalise to a common frame
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (const { p } of pts) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); }
        const size = sub(mx, mn);
        const s = Math.min(2.7 / size[1], 3.0 / Math.max(size[0], size[2]));
        const c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
        const out = pts.map(({ p, a }) => ({ p: [(p[0] - c[0]) * s, (p[1] - c[1]) * s - 1.25, (p[2] - c[2]) * s], a }));
        out.sort((u, v) => (u.p[1] - v.p[1]) || (u.p[0] - v.p[0]));   // height order -> bodies re-form bottom-up
        const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
        out.forEach(({ p, a }, i) => { pos.set(p, i * 3); col.set(a ? SIGNAL : INK, i * 3); });
        return { pos, col };
    }
    const shapes = robots.map(build);

    // ---------- scene ----------
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 1.1, 6.4);
    const baseDist = camera.position.length();
    // narrow (portrait) frames: pull back so the scan ring and ground circle stay inside
    const fitCamera = () => camera.position.setLength(baseDist * Math.max(1, 0.98 / camera.aspect));
    fitCamera();
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(shapes[0].pos), col = new Float32Array(shapes[0].col);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.026, vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true }));
    const group = new THREE.Group();
    group.position.y = 0.15;
    group.add(cloud);

    // reference ground circle + tick marks (fixed while bodies change)
    const ground = [];
    for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; ground.push(new THREE.Vector3(Math.cos(a) * 1.7, -1.27, Math.sin(a) * 1.7)); }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ground), new THREE.LineBasicMaterial({ color: 0x9a968c, transparent: true, opacity: 0.6 })));
    const ticks = [];
    for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, r0 = 1.7, r1 = i % 9 === 0 ? 1.86 : 1.77; ticks.push(new THREE.Vector3(Math.cos(a) * r0, -1.27, Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * r1, -1.27, Math.sin(a) * r1)); }
    group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks), new THREE.LineBasicMaterial({ color: 0x9a968c, transparent: true, opacity: 0.6 })));
    scene.add(group);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.05, 0);
    controls.enableDamping = true; controls.dampingFactor = 0.06;
    controls.enableZoom = false; controls.enablePan = false;
    controls.autoRotate = !reduceMotion; controls.autoRotateSpeed = 0.7;
    controls.minPolarAngle = Math.PI / 3.2; controls.maxPolarAngle = Math.PI / 1.9;

    // ---------- footer: name, context, index ----------
    const footer = document.createElement('div');
    footer.className = 'fig-footer';
    footer.innerHTML = '<div class="fig-label"><span class="fig-name"></span><span class="fig-ctx"></span></div><span class="fig-hint">DRAG TO ROTATE</span><div class="fig-ticks" role="tablist" aria-label="Robots"></div>';
    container.appendChild(footer);
    const nameEl = footer.querySelector('.fig-name'), ctxEl = footer.querySelector('.fig-ctx'), tickWrap = footer.querySelector('.fig-ticks');
    const tickBtns = robots.map((r, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('aria-label', r.name); b.title = r.name;
        b.innerHTML = '<span class="fill"></span>';
        b.addEventListener('click', () => goTo(i));
        tickWrap.appendChild(b);
        return b;
    });

    // ---------- transition: scan-and-rebuild ----------
    // A cobalt scan ring climbs the figure. As it passes a height, that slice of the
    // old body lifts off, travels out to the ring, and is laid back down as the same
    // slice of the next body - disassembly and assembly in one upward pass.
    const HOLD = 4.2, MORPH = 2.8;
    const RS = 1.95;                                  // scan ring radius
    const WIN = 0.26;                                 // share of the pass each point spends in flight
    const JIT = 0.05;                                 // small per-point stagger so slices aren't rigid
    const SPAN = 1 - WIN - JIT;
    const jitter = new Float32Array(N);
    for (let i = 0; i < N; i++) jitter[i] = Math.random() * JIT;
    // where each target point is picked up by the ring: same height, out on the ring's rim
    for (const sh of shapes) {
        sh.ctrl = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) {
            const x = sh.pos[i * 3], y = sh.pos[i * 3 + 1], z = sh.pos[i * 3 + 2];
            const a = Math.hypot(x, z) < 0.05 ? Math.random() * Math.PI * 2 : Math.atan2(z, x);
            sh.ctrl[i * 3] = Math.cos(a) * RS; sh.ctrl[i * 3 + 1] = y; sh.ctrl[i * 3 + 2] = Math.sin(a) * RS;
        }
    }

    // the scan head: a ring with four index marks, riding the current build height
    const scan = new THREE.Group();
    const ringPts = [];
    for (let i = 0; i <= 128; i++) { const a = i / 128 * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(a) * RS, 0, Math.sin(a) * RS)); }
    const scanMat = new THREE.LineBasicMaterial({ color: 0x1f3fae, transparent: true, opacity: 0 });
    scan.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), scanMat));
    const marks = [];
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; marks.push(new THREE.Vector3(Math.cos(a) * (RS - 0.12), 0, Math.sin(a) * (RS - 0.12)), new THREE.Vector3(Math.cos(a) * (RS + 0.12), 0, Math.sin(a) * (RS + 0.12))); }
    scan.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(marks), scanMat));
    group.add(scan);

    let cur = 0, from = 0, to = 0, tMorph = 1, tHold = 0, dragging = false;

    function label(i) {
        // keep hyphenated words (dual-arm, Bi-manual, 5-DOF) from splitting across lines
        const nb = t => t.replace(/[A-Za-z0-9.]+(?:-[A-Za-z0-9.]+)+/g, m => '<span class="nobr">' + m + '</span>');
        nameEl.innerHTML = String(i + 1).padStart(2, '0') + ' / ' + String(robots.length).padStart(2, '0') + '&nbsp; ' + nb(robots[i].name);
        ctxEl.innerHTML = nb(robots[i].ctx);
        tickBtns.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-selected', k === i); b.firstChild.style.width = '0'; });
    }
    function goTo(i) {
        if (i === to && tMorph >= 1) return;
        // start from wherever the cloud is right now
        shapes._snap = { pos: new Float32Array(pos), col: new Float32Array(col) };
        from = -1; to = i; tMorph = reduceMotion ? 1 : 0; tHold = 0;
        if (reduceMotion) { pos.set(shapes[i].pos); col.set(shapes[i].col); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; }
        cur = i; label(i);
    }
    label(0);

    renderer.domElement.addEventListener('pointerdown', () => { dragging = true; });
    window.addEventListener('pointerup', () => { dragging = false; });

    const clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);

        if (tMorph < 1) {
            tMorph = Math.min(1, tMorph + dt / MORPH);
            const T = tMorph;
            const A = from < 0 ? shapes._snap : shapes[from], B = shapes[to];
            for (let i = 0; i < N; i++) {
                let p = (T - (i / (N - 1)) * SPAN - jitter[i]) / WIN;
                p = p <= 0 ? 0 : p >= 1 ? 1 : p;
                const e = p * p * (3 - 2 * p);                 // smoothstep
                const u = 1 - e, w0 = u * u, w1 = 2 * u * e, w2 = e * e;   // quadratic Bezier A -> ring -> B
                const heat = Math.sin(Math.PI * e) * 0.9;       // glow while in flight
                for (let k = 0; k < 3; k++) {
                    const j = i * 3 + k;
                    pos[j] = w0 * A.pos[j] + w1 * B.ctrl[j] + w2 * B.pos[j];
                    const c = A.col[j] + (B.col[j] - A.col[j]) * e;
                    col[j] = c + (SIGNAL[k] - c) * heat;
                }
            }
            geo.attributes.position.needsUpdate = true;
            geo.attributes.color.needsUpdate = true;
            // ring rides at the height currently being laid down
            const rank = Math.min(1, Math.max(0, (T - WIN / 2) / SPAN));
            scan.position.y = B.pos[Math.floor(rank * (N - 1)) * 3 + 1];
            scan.rotation.y += dt * 1.2;
            scanMat.opacity = 0.9 * Math.min(1, T / 0.08, (1 - T) / 0.08);
        } else if (!reduceMotion && !dragging) {
            tHold += dt;
            tickBtns[cur].firstChild.style.width = Math.min(100, tHold / HOLD * 100) + '%';
            if (tHold >= HOLD) { from = cur; to = (cur + 1) % robots.length; tMorph = 0; tHold = 0; cur = to; label(cur); }
        }

        if (tMorph >= 1 && scanMat.opacity !== 0) scanMat.opacity = 0;

        controls.update();
        renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        fitCamera();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
}

// Click-to-load live demo embeds (the iframe and its 27 MB model load only on click)
document.querySelectorAll('.demo-embed').forEach((embed) => {
    const launch = embed.querySelector('.demo-embed-launch');
    if (!launch) return;
    launch.addEventListener('click', () => {
        const frame = document.createElement('iframe');
        frame.src = embed.dataset.src;
        frame.title = 'Live in-browser MuJoCo demo';
        frame.allow = 'fullscreen';
        frame.setAttribute('allowfullscreen', '');
        launch.replaceWith(frame);
    });
});


// Keep hyphenated words (dual-arm, pick-and-place, end-to-end) on one line instead of
// letting the browser split them at the hyphen.
(() => {
    const re = /[A-Za-z0-9.]+(?:-[A-Za-z0-9.]+)+/g;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: n => {
            const el = n.parentElement;
            if (!el || el.closest('script, style, .nobr, #canvas-container')) return NodeFilter.FILTER_REJECT;
            re.lastIndex = 0;
            return re.test(n.textContent) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
        const frag = document.createDocumentFragment();
        let last = 0, m;
        re.lastIndex = 0;
        while ((m = re.exec(n.textContent))) {
            frag.append(n.textContent.slice(last, m.index));
            const span = document.createElement('span');
            span.className = 'nobr';
            span.textContent = m[0];
            frag.append(span);
            last = m.index + m[0].length;
        }
        frag.append(n.textContent.slice(last));
        // inside flex/grid containers bare text is one layout item; keep it one item
        const d = getComputedStyle(n.parentElement).display;
        if (/flex|grid/.test(d)) {
            const run = document.createElement('span');
            run.append(frag);
            n.replaceWith(run);
        } else {
            n.replaceWith(frag);
        }
    }
})();
