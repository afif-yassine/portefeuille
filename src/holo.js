import * as THREE from 'three';

// Matériau hologramme (compatible squelette animé) : contour lumineux, lignes de scan, scintillement,
// et apparition progressive des pieds vers la tête (uReveal, en mètres monde).
export function hologramMaterial(color = new THREE.Color('#4fd8ff')) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: color }, uReveal: { value: 10 }, uBase: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vY = wp.y;
        vec4 mv = viewMatrix * wp;
        vN = normalize(normalMatrix * objectNormal);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; uniform float uReveal; uniform float uBase;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float h = vY - uBase;
        if (h > uReveal) discard;
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        float scan = smoothstep(0.55, 1.0, sin(h * 90.0 - uTime * 6.0)) * 0.35;
        float band = exp(-pow((fract(h * 0.35 - uTime * 0.25) - 0.5) * 9.0, 2.0)) * 0.6;
        float flick = 0.92 + 0.08 * sin(uTime * 43.0) * sin(uTime * 7.0);
        float edge = smoothstep(0.12, 0.0, uReveal - h) * 2.5;
        float a = (0.10 + fres * 1.15 + scan + band) * flick + edge;
        gl_FragColor = vec4(uColor * a + vec3(edge * 0.6), clamp(a, 0.0, 1.0));
      }`,
  });
}
