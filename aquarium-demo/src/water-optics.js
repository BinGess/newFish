import * as THREE from 'three';

/**
 * One linear-HDR scene pass, then depth-aware water optics.
 * Refraction is a restrained screen-space approximation; depth controls wavelength
 * absorption, scattering and lens focus. No network assets or external renderer.
 */
export class WaterOptics {
  constructor(renderer, camera) {
    this.renderer = renderer;
    this.camera = camera;
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      // Resolve antialiasing in the optical shader. Multisampled half-float buffers
      // combined with physical transmission produce edge artifacts on some drivers.
      depthBuffer: true, samples: 0,
    });
    this.target.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.uniforms = {
      tScene: { value: this.target.texture }, tDepth: { value: this.target.depthTexture },
      uTime: { value: 0 }, uDay: { value: 1 }, uFocus: { value: 14 },
      uCloseAmount: { value: 0 },
      uNear: { value: camera.near }, uFar: { value: camera.far },
      uInvSize: { value: new THREE.Vector2(1, 1) },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uAbsorption: { value: new THREE.Vector3(.038, .015, .012) },
      uScatter: { value: new THREE.Vector3(.020, .064, .048) },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      depthWrite: false, depthTest: false,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tScene,tDepth;
        uniform float uTime,uDay,uFocus,uCloseAmount,uNear,uFar,uPixelRatio;
        uniform vec2 uInvSize;
        uniform vec3 uAbsorption,uScatter;
        float viewDepth(vec2 uv){
          float d=texture2D(tDepth,uv).x;
          return uNear*uFar/(uFar-(uFar-uNear)*d);
        }
        vec3 lensSample(vec2 uv){
          vec3 center=texture2D(tScene,uv).rgb;
          vec3 nw=texture2D(tScene,uv+vec2(-1.,-1.)*uInvSize).rgb;
          vec3 ne=texture2D(tScene,uv+vec2(1.,-1.)*uInvSize).rgb;
          vec3 sw=texture2D(tScene,uv+vec2(-1.,1.)*uInvSize).rgb;
          vec3 se=texture2D(tScene,uv+vec2(1.,1.)*uInvSize).rgb;
          vec3 lum=vec3(.299,.587,.114);
          float m=dot(center,lum),a=dot(nw,lum),b=dot(ne,lum),c=dot(sw,lum),d=dot(se,lum);
          float low=min(m,min(min(a,b),min(c,d)));
          float high=max(m,max(max(a,b),max(c,d)));
          if(high-low<max(.02,high*.10)) return center;
          vec2 direction=vec2(-((a+b)-(c+d)),(a+c)-(b+d));
          float reduce=max((a+b+c+d)*.03125,.0078125);
          direction=clamp(direction/(min(abs(direction.x),abs(direction.y))+reduce),vec2(-4.),vec2(4.))*uInvSize;
          vec3 rgbA=.5*(texture2D(tScene,uv+direction*(-.1666667)).rgb+texture2D(tScene,uv+direction*.1666667).rgb);
          vec3 rgbB=rgbA*.5+.25*(texture2D(tScene,uv+direction*(-.5)).rgb+texture2D(tScene,uv+direction*.5).rgb);
          float result=dot(rgbB,lum);
          return mix(center,result<low||result>high?rgbA:rgbB,.85);
        }
        void main(){
          vec2 centered=vUv-.5;
          vec2 glass= centered*dot(centered,centered)*.012;
          float surfaceMask=smoothstep(.65,1.,vUv.y);
          vec2 current=vec2(
            sin(vUv.y*19.+uTime*.38)+.35*sin(vUv.x*31.-uTime*.23),
            cos(vUv.x*17.-uTime*.29)+.3*sin(vUv.y*29.+uTime*.21)
          );
          vec2 uv=clamp(vUv+glass+current*(.00008+surfaceMask*.00043),.001,.999);
          float depth=viewDepth(uv);
          // Whole-tank viewing needs a broad focal band, including the rear decor.
          // The fish close-up eases into the narrower lens with the camera move.
          float focusBand=mix(5.2,1.8,uCloseAmount);
          float focusSlope=mix(.10,.38,uCloseAmount);
          float focusLimit=mix(.55,2.2,uCloseAmount);
          float coc=clamp((abs(depth-uFocus)-focusBand)*focusSlope,0.,focusLimit)*uPixelRatio;
          vec2 r=uInvSize*coc;
          vec3 c=lensSample(uv)*2.;
          float weight=2.;
          if(coc>.2){
            for(int i=0;i<8;i++){
              float a=float(i)*.785398163;
              vec2 sampleUv=clamp(uv+vec2(cos(a),sin(a))*r,.001,.999);
              float w=1.-smoothstep(1.,3.,abs(viewDepth(sampleUv)-depth));
              c+=texture2D(tScene,sampleUv).rgb*w;
              weight+=w;
            }
          }
          c/=weight;
          float path=clamp(depth-8.0,0.,18.);
          vec3 absorption=uAbsorption*path;
          vec3 transmittance=exp(-absorption);
          vec3 scatter=mix(vec3(.010,.028,.045),uScatter,uDay);
          c=c*transmittance+scatter*(1.-transmittance)*.7;
          float edge=dot(centered*vec2(1.,.85),centered*vec2(1.,.85));
          c*=1.-edge*.22;
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  resize(width, height) {
    const ratio = this.renderer.getPixelRatio();
    this.target.setSize(Math.round(width * ratio), Math.round(height * ratio));
    this.uniforms.uInvSize.value.set(1 / this.target.width, 1 / this.target.height);
    this.uniforms.uPixelRatio.value = ratio;
  }

  setScenery(id) {
    const palette = {
      garden: [[.038, .015, .012], [.020, .064, .048]],
      zen: [[.014, .018, .029], [.055, .045, .032]],
      reef: [[.018, .014, .013], [.035, .055, .058]],
    }[id];
    if (!palette) return;
    this.uniforms.uAbsorption.value.fromArray(palette[0]);
    this.uniforms.uScatter.value.fromArray(palette[1]);
  }

  render(scene, time, day, focus, closeAmount = 0) {
    this.uniforms.uTime.value = time;
    this.uniforms.uDay.value = day;
    this.uniforms.uFocus.value = focus;
    this.uniforms.uCloseAmount.value = THREE.MathUtils.clamp(closeAmount, 0, 1);
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.screenCamera);
  }

  dispose() {
    this.target.dispose();
    this.target.depthTexture.dispose();
    this.quad.geometry.dispose();
    this.material.dispose();
  }
}
