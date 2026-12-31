// One surface shader for the whole city. Height is a mix of two attributes, so growing every building from today to what
// zoning allows is one uniform and not a new mesh. Shadow, corner shade and outlines read the same mix.
export const COMMON = /* glsl */ `
uniform float uGrow;
uniform mat4 uSunView; uniform vec2 uFocus; uniform vec2 uFade;
uniform vec4 uPick; uniform vec3 uPickHue, uPickRaw; // one group brought forward: kind (1 zone family, 2 height class, 3 street), which one, strength
uniform vec4 uRing; // how far a proposal reaches: x, y, metres, strength
float beyond(vec2 p){ return uRing.w*smoothstep(-2.,14.,distance(p,uRing.xy)-uRing.z); }
`;
/** position.z is 0 at the ground and 1 at the roof; aH holds height today and allowed. */
export const PLACE = /* glsl */ `
attribute vec2 aH;
vec3 place(){ return vec3(position.xy, position.z * mix(aH.x, aH.y, uGrow)); }
`;
export const SOLID_VERT = COMMON + PLACE + /* glsl */ `
attribute vec3 aN; attribute vec4 aB;
varying vec3 vP, vN; varying vec4 vB; varying vec2 vH; varying vec4 vSun;
void main(){
  vec3 p = place(); vP = p; vN = aN; vB = aB; vH = aH;
  vSun = uSunView * vec4(p + aN * .35, 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const LIGHT = /* glsl */ `
uniform vec3 uSun, uPaper, uInk, uShade, uAdded, uLost; uniform float uAo, uShadow, uHatch, uLens;
uniform highp sampler2DShadow uShadowMap; uniform sampler2D uHeights; uniform vec4 uArea; uniform float uTexel;
float rule(float x,float p,float w){ float f=fwidth(x); float d=abs(fract(x/p+.5)-.5)*p; return (1.-smoothstep(w*.5,w*.5+f,d))*(1.-smoothstep(p*.18,p*.5,f)); }
float noise(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
/** share of the sun that arrives: 12 taps on a spiral, turned per pixel */
float sunlight(vec4 s, vec3 n){
  if(dot(n,uSun)<.02) return 0.;
  vec3 q=s.xyz/s.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  float a=noise(gl_FragCoord.xy)*6.2831, r=0.;
  for(int i=0;i<12;i++){ float t=(float(i)+.5)/12.; float b=a+float(i)*2.39996; r+=texture(uShadowMap,vec3(q.xy+vec2(cos(b),sin(b))*sqrt(t)*uTexel*1.8,q.z-.0012)); }
  return r/12.;
}
/** corner shade from the map of heights: what stands higher than this point, at four growing distances */
float corner(vec3 p, vec3 n){
  float o=0.;
  for(int i=0;i<4;i++){ float d=4.*pow(2.,float(i)); vec2 uv=(p.xy+n.xy*d*.8-uArea.xy)/uArea.zw; float h=textureLod(uHeights,uv,float(i)+1.2).r; o+=clamp((h-p.z)/(d*1.6),0.,1.)*(i==0?.3:i==1?.3:i==2?.24:.16); }
  return clamp(o,0.,1.);
}
/** the reach of a proposal: a thin line, and paper beyond it */
vec3 ringed(vec3 c, vec2 p, float ink){ float d=distance(p,uRing.xy), f=max(fwidth(d),.001), w=max(.45,f*.8); return mix(mix(c,uPaper,beyond(p)*.58),uInk,uRing.w*ink*(1.-smoothstep(w,w+f,abs(d-uRing.z)))); }
vec3 fade(vec3 c, vec2 p){ return mix(c,uPaper,smoothstep(uFade.x,uFade.y,distance(p,uFocus))); }
vec3 shaded(vec3 base, float lit, float occ, vec3 p, float face){
  vec3 c = mix(base, base*mix(vec3(1.),uShade*1.25,.62), occ*uAo);
  c = mix(c, base*uShade*1.5, (1.-lit)*uShadow*(.55+.45*face));
  float h = (1.-lit)*rule(p.x*.8+p.y*.6-p.z*.9,1.9,.24);
  return mix(c, uInk, h*uHatch*.55);
}`;
// vB: how the height is known, sun today, sun lost (0..1), shape kind (0 city, 1 proposal). vH: height today, allowed
export const SOLID_FRAG = COMMON + `varying vec3 vP, vN; varying vec4 vB; varying vec2 vH; varying vec4 vSun;\n` + LIGHT + /* glsl */ `
uniform vec3 uWall, uRoof, uOver; uniform float uFloors, uLimit, uLoss, uOwn;
float same(float a,float b){ return 1.-step(.5,abs(a-b)); }
void main(){
  float code=floor(vB.x+.5), how=mod(code,4.), family=mod(floor(code/4.),8.), tall=uGrow>.001?floor(code/256.):mod(floor(code/32.),8.);
  float hit=same(uPick.x,1.)*same(family,uPick.y)+same(uPick.x,2.)*same(tall,uPick.y);
  float roof=step(.5,vN.z), lit=sunlight(vSun,vN), occ=corner(vP,vN);
  float mine=step(.5,vB.w), fresh=max(mine, step(vH.x+.15,vP.z)*step(vH.x+.5,mix(vH.x,vH.y,uGrow)));
  // what is added reads as tinted glass, deeper on the roof; under the lens it steps back
  vec3 base=mix(mix(uWall,uRoof,roof), uAdded, fresh*mix(mix(.62,.86,roof),.2,uLens*(1.-mine)));
  base=mix(base,uOver,mine*step(.5,uLimit)*step(uLimit+.05,vP.z));
  float face=max(dot(vN,uSun),0.);
  // the lens: walls and roofs take on the sunlight they would lose
  base=mix(base,uLost,uLens*uLoss*(1.-mine)*smoothstep(0.,1.,vB.z)*.86*(1.-fresh)*mix(1.,step(.2,vB.w),uOwn));   // uOwn: only what a proposal takes, marked .3 in vB.w
  base=mix(base,uPickHue,uPick.z*hit*(1.-mine)*mix(.5,.72,roof));
  vec3 c=shaded(base,lit,occ,vP,1.);
  c*=mix(.955+.055*face,1.,roof);
  float known=1.-step(1.5,how)*(1.-fresh);
  c=mix(c,uInk,rule(vP.z,3.,.14)*(1.-roof)*step(.6,vP.z)*uFloors*mix(.35,1.,known));
  c=mix(c,uPaper,uPick.z*(1.-max(hit,mine))*.6);
  gl_FragColor=vec4(fade(ringed(c,vP.xy,.7*(1.-mine)),vP.xy),1.);
}`;
export const GROUND_VERT = COMMON + /* glsl */ `
attribute vec3 aC; varying vec3 vP, vC; varying vec4 vSun;
void main(){ vP=position; vC=aC; vSun=uSunView*vec4(position+vec3(0.,0.,.2),1.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
export const GROUND_FRAG = COMMON + `varying vec3 vP, vC; varying vec4 vSun;\n` + LIGHT + /* glsl */ `
uniform float uOwn;
void main(){ vec3 n=vec3(0.,0.,1.); vec3 c=shaded(mix(vC,uPaper,uLens*mix(.62,.22,uOwn)),sunlight(vSun,n),corner(vP,n),vP,1.); c=mix(c,uPaper,uPick.z*(1.-(1.-step(.5,abs(uPick.x-1.)))*(1.-step(.012,distance(vC,uPickRaw))))*.5); gl_FragColor=vec4(fade(ringed(c,vP.xy,.85),vP.xy),1.); }`;
/** colour alone, unshaded */
export const PLAIN_FRAG = COMMON + `varying vec3 vP, vC; varying vec4 vSun; void main(){ float back=(1.-step(.5,abs(uPick.x-3.)))*step(.02,distance(vC,uPickHue)); gl_FragColor=vec4(vC,.92*(1.-.8*uPick.z*back)*(1.-smoothstep(uFade.x*.8,uFade.y*.95,distance(vP.xy,uFocus)))); }`;
export const LINE_VERT = COMMON + PLACE + /* glsl */ `
attribute float aW; varying float vA; varying vec2 vP;
void main(){ vec3 p=place(); vP=p.xy; vA=aW*(1.-smoothstep(uFade.x*.8,uFade.y*.95,distance(p.xy,uFocus)))*(1.-.55*beyond(p.xy)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z-=.00006*gl_Position.w; }`;
export const LINE_FRAG = /* glsl */ `uniform vec3 uInk; uniform float uEdges; varying float vA; varying vec2 vP; void main(){ gl_FragColor=vec4(uInk,vA*uEdges); }`;
/** depth only, for the sun */
export const DEPTH_VERT = COMMON + PLACE + `void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(place(),1.); }`;
export const DEPTH_FRAG = `void main(){ gl_FragColor=vec4(1.); }`;
/** height only, seen from above */
export const HEIGHT_VERT = COMMON + PLACE + `varying float vZ; void main(){ vec3 p=place(); vZ=p.z; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const HEIGHT_FRAG = `varying float vZ; void main(){ gl_FragColor=vec4(vZ,0.,0.,1.); }`;
/** how far away, for the outer profile line */
export const MASK_VERT = COMMON + PLACE + `varying float vD; varying vec2 vP; void main(){ vec3 p=place(); vP=p.xy; vec4 v=viewMatrix*vec4(p,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`;
export const MASK_FRAG = COMMON + `varying float vD; varying vec2 vP; void main(){ gl_FragColor=vec4(vD,0.,1.-smoothstep(uFade.x*.8,uFade.y*.95,distance(vP,uFocus)),1.); }`;
export const QUAD_VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
/** ink where the distance jumps: the line a draughtsman draws heavier because there is air behind it */
export const PROFILE_FRAG = /* glsl */ `
uniform sampler2D uMask; uniform vec2 uPx; uniform vec3 uInk; uniform float uProfile; varying vec2 vUv;
void main(){
  vec4 m=texture2D(uMask,vUv); float near=m.a>0.?m.r:1e6, jump=0., keep=m.b;
  for(int i=0;i<8;i++){ float a=float(i)*.7854; vec4 q=texture2D(uMask,vUv+vec2(cos(a),sin(a))*uPx); float d=q.a>0.?q.r:1e6;
    float far=max(d,near), close=min(d,near); keep=max(keep,q.b); jump+=smoothstep(7.,16.,far-close); }
  gl_FragColor=vec4(uInk,min(1.,jump/3.5)*uProfile*keep);
}`;
export const DOT_VERT = COMMON + /* glsl */ `
attribute vec4 aDot; attribute vec3 aHue; attribute vec2 aSoft; varying vec2 vQ; varying vec3 vHue; varying float vA;
void main(){ vQ=position.xy; vHue=aHue; // aSoft: opacity, and whether the dot turns to face the reader or lies on the ground
  vec3 side=mix(vec3(1.,0.,0.),vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),aSoft.y), up=mix(vec3(0.,1.,0.),vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),aSoft.y);
  vec3 p=aDot.xyz+(side*position.x+up*position.y)*aDot.w; vA=aSoft.x*(1.-.85*uPick.z*(1.-step(.5,abs(uPick.x-2.)))*step(.012,distance(aHue,uPickHue)))*(1.-smoothstep(uFade.x*.8,uFade.y*.95,distance(p.xy,uFocus))); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.z-=.0008*aSoft.y*gl_Position.w; }`;
export const DOT_FRAG = /* glsl */ `varying vec2 vQ; varying vec3 vHue; varying float vA; void main(){ float r=length(vQ), f=fwidth(r); float a=(1.-smoothstep(1.-f*1.5,1.,r))*vA; if(a<.004) discard; gl_FragColor=vec4(vHue,a); }`;
/** a car: a low box turned to its heading. aCar: x, y, heading, kind */
export const CAR_VERT = COMMON + /* glsl */ `
attribute vec4 aCar; uniform vec3 uCars[7]; uniform vec3 uSize[7]; uniform float uSwell; varying vec3 vC; varying vec2 vP; varying vec3 vN;
void main(){ int k=int(aCar.w+.5); vec3 q=position*uSize[k]*vec3(uSwell,uSwell,1.); float c=cos(aCar.z), s=sin(aCar.z); mat2 r=mat2(c,s,-s,c);
  vec3 p=vec3(aCar.xy+r*q.xy,q.z+.3); vP=p.xy; vN=vec3(r*normal.xy,normal.z); vC=uCars[k]; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const CAR_FRAG = COMMON + /* glsl */ `uniform vec3 uSun, uPaper; varying vec3 vC, vN; varying vec2 vP; void main(){ vec3 c=vC*(.78+.3*max(dot(normalize(vN),uSun),0.)); float a=1.-smoothstep(uFade.x*.8,uFade.y*.95,distance(vP,uFocus)); if(a<.02) discard; gl_FragColor=vec4(mix(uPaper,c,a),1.); }`;
/** floors written on the roof, for the plan. The number is worked out here, so it counts up while the model grows. */
export const COUNT_VERT = COMMON + /* glsl */ `
attribute vec4 aAt; attribute vec3 aInfo; uniform float uPlan, uTall; varying vec2 vUv; varying float vA;
void main(){ float h=mix(aInfo.x,aInfo.y,uGrow), n=clamp(floor(h/3.+.5),1.,40.)-1.; // aAt: place and size; aInfo: height today, allowed, known
  vUv=(vec2(mod(n,8.),4.-floor(n/8.))+position.xy*.5+.5)/vec2(8.,5.);
  gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xy+position.xy*aAt.w,h+.3,1.); float px=aAt.w*projectionMatrix[1][1]/gl_Position.w*uTall;
  vA=uPlan*smoothstep(4.,6.5,px)*max(aInfo.z,step(.999,uGrow))*(1.-smoothstep(uFade.x*.8,uFade.y*.95,distance(aAt.xy,uFocus))); }`;
export const COUNT_FRAG = /* glsl */ `uniform sampler2D uDigits; uniform vec3 uInk; varying vec2 vUv; varying float vA; void main(){ float a=texture2D(uDigits,vUv).a*vA; if(a<.01) discard; gl_FragColor=vec4(uInk,a); }`;
