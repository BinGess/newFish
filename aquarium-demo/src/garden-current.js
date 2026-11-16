// Shared slow circulation. Leaves, suspended sediment and reflected light use
// the same travelling swell; small local eddies keep plants from moving in sync.
export const gardenCurrentGLSL = `
  float gardenCurrent(vec2 p,float time){
    return .62*sin(time*.72-p.x*4.6+p.y*1.8)
      +.26*sin(time*1.13-p.x*7.4-p.y*3.1)
      +.12*sin(time*.31+p.y*5.);
  }
`;
