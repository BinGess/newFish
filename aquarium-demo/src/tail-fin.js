import { surfaceGeometry } from './graphics.js';

const ROOT_X = -.90;

export function tailRestPoint(length, side, flowing, r, q) {
  const v = q * 2 - 1;
  const angle = v * (.91 + flowing * .24);
  const lobe = Math.exp(-(((Math.abs(v) - .60) / .29) ** 2));
  const rayLength = (.62 + flowing * .24 + lobe * (.41 + flowing * .08)) * length;
  const scallop = 1 - .012 * Math.sin(q * Math.PI * 18) ** 8 * r * r;
  const fold = flowing * Math.sin(q * Math.PI * 6 + r * 2.1 + side * .55)
    * (.085 + .140 * lobe) * r ** 1.7;
  const curl = flowing * Math.max(0, (r - .70) / .30) ** 2
    * Math.sin(q * Math.PI * 5 + side * .65);
  return [
    ROOT_X - r * rayLength * Math.cos(angle) * scallop - .11 * r * r * length + curl * .085,
    -.015 + .030 * v * (1 - r) + Math.sin(angle) * r * rayLength * .90 * scallop
      - .025 * r * r + curl * .075,
    side * (.022 + (.045 + (.130 + flowing * .085) * lobe) * r ** 1.4 + fold + curl * .110)
      + (.0025 + flowing * .003) * Math.sin(q * Math.PI * 36) * r * r,
  ];
}

// Two forked caudal sheets grow from a short band embedded in the peduncle.
// Keep this rest surface in step with tailRestPosition in the vertex shader.
export function tailGeometry(length, side, flowing = 0) {
  return surfaceGeometry(flowing ? 48 : 36, flowing ? 80 : 48,
    (r, q) => tailRestPoint(length, side, flowing, r, q));
}

export const tailGLSL = `
  uniform float uTailLength;
  uniform float uTailFlowing;
  vec3 tailRestPosition(vec2 coord) {
    float r=coord.x,q=coord.y,v=q*2.-1.;
    float angle=v*(.91+uTailFlowing*.24);
    float lobe=exp(-pow((abs(v)-.60)/.29,2.));
    float rayLength=(.62+uTailFlowing*.24+lobe*(.41+uTailFlowing*.08))*uTailLength;
    float scallop=1.-.012*pow(sin(q*56.54866776),8.)*r*r;
    float fold=uTailFlowing*sin(q*18.84955592+r*2.1+uSide*.55)
      *(.085+.140*lobe)*pow(r,1.7);
    float curl=uTailFlowing*pow(max(0.,(r-.70)/.30),2.)*sin(q*15.70796327+uSide*.65);
    return vec3(
      -.90-r*rayLength*cos(angle)*scallop-.11*r*r*uTailLength+curl*.085,
      -.015+.030*v*(1.-r)+sin(angle)*r*rayLength*.90*scallop-.025*r*r+curl*.075,
      uSide*(.022+(.045+(.130+uTailFlowing*.085)*lobe)*pow(r,1.4)+fold+curl*.110)
        +(.0025+uTailFlowing*.003)*sin(q*113.0973355)*r*r
    );
  }
  vec3 tailPosition(vec2 coord) {
    float r=coord.x,q=coord.y;
    vec3 p=tailRestPosition(coord);
    float phase=uSwimTime-uWaveLength;
    float flexible=r*r;
    float tipFlex=flexible*(.55+.45*r);
    // The shared spine bends the fin along its full length. Soft 3D silk billows,
    // diagonal ray phase ripples and turn cross-flow trail run here, pinned at r=0.
    float opening=.84+.16*uStroke+clamp(uFinSpread-1.,0.,1.6)*.14;
    opening+=sin(phase-r*1.8+uSide*.34)*.058*uStroke;
    float dz=p.z-uSide*.022;
    dz*=opening;
    dz+=sin(phase-r*2.6+q*2.1)*.018*uStroke*tipFlex*(q*2.-1.);
    dz+=uTailFlowing*sin(uFinPhase-r*2.7+q*5.4+uSide*.65)
      *(.018+.038*uFinFlow)*tipFlex;
    dz+=sin(uFinPhase-r*3.0+q*2.3+uSide*.35)*.014*uFinFlow*tipFlex;
    dz-=uTurnBend*(.052+.044*uTailFlowing)*tipFlex;
    p.z=uSide*.022+dz;
    p.y+=sin(phase-r*1.9+q*1.5+uSide*.24)*.015*uStroke*tipFlex;
    p.y+=sin(uFinPhase*.85-r*2.2+q*3.1)*(.006+.010*uTailFlowing)*uFinFlow*tipFlex;
    p.y-=(1.-min(1.,uStroke))*(.020+.010*uTailFlowing)*flexible;
    return p;
  }
  vec3 tailNormal(vec2 coord) {
    // Sample the same animated surface used for positions so highlights follow
    // the soft folds rather than lighting the undeformed fan.
    vec3 along=tailPosition(vec2(min(1.,coord.x+.002),coord.y))
      -tailPosition(vec2(max(0.,coord.x-.002),coord.y));
    vec3 across=tailPosition(vec2(coord.x,min(1.,coord.y+.002)))
      -tailPosition(vec2(coord.x,max(0.,coord.y-.002)));
    vec3 n=cross(along,across);
    return dot(n,n)>1.e-18 ? normalize(n) : vec3(0.,0.,-1.);
  }
`;
