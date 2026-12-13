import * as THREE from 'three';

const lightByScene = {
  garden: { sun: [-.8, 8, -1], beam: [.45, 2.9, .19] },
  zen: { sun: [1.8, 8, -3.1], beam: [1.05, 2.6, .23] },
  reef: { sun: [.9, 8, -2.2], beam: [.65, 1.85, .31] },
  redSea: { sun: [.9, 8, -2.2], beam: [.65, 1.85, .31] },
  oasis: { sun: [-.5, 8, -1.6], beam: [.55, 2.5, .21] },
};

export function setSceneLighting(sun, beam, id) {
  const lighting = lightByScene[id] || lightByScene.garden;
  sun.position.fromArray(lighting.sun);
  beam.value.fromArray(lighting.beam);
}

// Shade the actual animated surface so a fish can move through the edge of the
// light gradually. Reuse each material's shading, including transparent fins.
export function addFishLighting(fish, beam, daylight) {
  const materials = new Set();
  fish.group.traverse(object => {
    const material = object.material;
    if (!material?.isMeshStandardMaterial || materials.has(material)) return;
    materials.add(material);
    const compile = material.onBeforeCompile;
    const cacheKey = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${cacheKey}-tank-light`;
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.uniforms.uTankBeam = beam;
      shader.uniforms.uTankDaylight = daylight;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `
        #include <common>
        varying vec3 vTankPosition;
      `).replace('#include <project_vertex>', `
        #include <project_vertex>
        vTankPosition=(modelMatrix*vec4(transformed,1.)).xyz;
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
        #include <common>
        varying vec3 vTankPosition;
        uniform vec3 uTankBeam;
        uniform float uTankDaylight;
      `).replace('#include <opaque_fragment>', `
        float fromLight=(vTankPosition.x-uTankBeam.x
          +vTankPosition.y*.24-vTankPosition.z*.33)/uTankBeam.y;
        float lightFalloff=smoothstep(.22,1.34,abs(fromLight));
        float lowerWater=1.-smoothstep(-.9,1.8,vTankPosition.y);
        float loss=uTankBeam.z*(lightFalloff*.72+lowerWater*.28);
        outgoingLight*=mix(.81,1.,uTankDaylight)-loss;
        #include <opaque_fragment>
      `);
    };
  });
}
