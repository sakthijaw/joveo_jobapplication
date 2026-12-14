import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
const curveGLSL = `
vec3 controlPoint(float i){
  if(i<.5)return vec3(1.1,2.15,-.15);
  if(i<1.5)return vec3(.9,1.5,.35);
  if(i<2.5)return vec3(-.65,.7,.45);
  if(i<3.5)return vec3(-.95,-.15,-.2);
  if(i<4.5)return vec3(-.4,-1.,.2);
  if(i<5.5)return vec3(.85,-1.15,.35);
  if(i<6.5)return vec3(1.,-1.65,-.1);
  return vec3(.75,-2.,0.);
}
vec3 signalPath(float t) {
  float scaled=clamp(t,0.,.99999)*7.;float i=floor(scaled);float f=fract(scaled);
  vec3 p0=controlPoint(max(0.,i-1.)),p1=controlPoint(i),p2=controlPoint(min(7.,i+1.)),p3=controlPoint(min(7.,i+2.));
  return .5*((2.*p1)+(-p0+p2)*f+(2.*p0-5.*p1+4.*p2-p3)*f*f+(-p0+3.*p1-3.*p2+p3)*f*f*f);
}
vec3 silkSurface(float u, float t, float time) {
  vec3 centre = signalPath(t);
  vec3 tangent = normalize(signalPath(min(t+.005,1.005))-signalPath(t-.005));
  vec3 side = normalize(cross(tangent, vec3(0.,0.,1.)));
  vec3 normal = normalize(cross(side,tangent));
  float twist = sin(t*8.5 + time*.18)*1.05 + t*1.8;
  vec3 across = side*cos(twist)+normal*sin(twist);
  float width = (.6 + .55*sin(t*3.14159)) * (.24 + .76*pow(sin(t*3.14159),.35));
  centre.z += sin(t*8. + time*.3)*.045;
  return centre + across*u*width + normal*sin(u*8. + t*11. + time*.2)*.12;
}`;
function Ribbon({quality}:{quality:number}) {
  const shader = useRef<{uniforms:Record<string,{value:unknown}>}|null>(null);
  const material=useMemo(()=>{
    const m=new THREE.MeshPhysicalMaterial({color:"#FFFFFF",sheen:1,sheenColor:new THREE.Color("#E9E8FD"),sheenRoughness:.35,roughness:.38,metalness:.02,clearcoat:.4,iridescence:quality>1?0:.25,side:THREE.DoubleSide});
    m.onBeforeCompile=s=>{shader.current=s;s.uniforms.uSilkTime={value:0};s.vertexShader=`uniform float uSilkTime;\n${curveGLSL}\n`+s.vertexShader;s.vertexShader=s.vertexShader.replace("#include <beginnormal_vertex>",`vec3 a = silkSurface(position.x+.002,position.y+.5,uSilkTime)-silkSurface(position.x-.002,position.y+.5,uSilkTime);vec3 b = silkSurface(position.x,position.y+.502,uSilkTime)-silkSurface(position.x,position.y+.498,uSilkTime);vec3 objectNormal = normalize(cross(a,b));`);s.vertexShader=s.vertexShader.replace("#include <begin_vertex>","vec3 transformed = silkSurface(position.x,position.y+.5,uSilkTime);");};
    return m;
  },[quality]);
  useFrame(({clock})=>{if(shader.current)shader.current.uniforms.uSilkTime.value=clock.elapsedTime;});
  return <mesh material={material} rotation={[0,0,-.13]}><planeGeometry args={[1,1,24,220]}/></mesh>;
}
const particleVertex=`attribute float aSeed;attribute float aPhase;uniform float uTime;uniform float uDpr;varying float vAlpha;varying float vMix;
${curveGLSL}
void main(){float phase=fract(aPhase+uTime*.028);float t=smoothstep(.15,1.,phase);vec3 goal=signalPath(t);vec3 spawn=position;vec3 p=mix(spawn,goal,smoothstep(0.,.5,phase));p+=vec3(sin(aSeed*17.+uTime*.2),cos(aSeed*21.+uTime*.17),sin(aSeed*31.))*((1.-phase)*.12);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(1.8+aSeed)*uDpr*(7./-mv.z)*(1.-smoothstep(.91,1.,phase));vAlpha=smoothstep(0.,.08,phase)*.62;vMix=smoothstep(.8,1.,phase);}`;
const particleFragment=`varying float vAlpha;varying float vMix;void main(){float d=length(gl_PointCoord-.5);float soft=1.-smoothstep(.16,.5,d);if(soft<.01)discard;gl_FragColor=vec4(mix(vec3(.263,.22,.792),vec3(.063,.639,.498),vMix),soft*vAlpha);}`;
function Signals({quality}:{quality:number}){
  const {size,gl}=useThree();const count=size.width<600?1200:3500;
  const geometry=useMemo(()=>{const g=new THREE.BufferGeometry(),p=new Float32Array(count*3),seeds=new Float32Array(count),phases=new Float32Array(count);for(let i=0;i<count;i++){const seed=(Math.sin(i*127.1+311.7)*43758.5453)%1;const s=Math.abs(seed);seeds[i]=s;phases[i]=i/count;p[i*3]=-3.8+s*7.6;p[i*3+1]=Math.sin(i*12.3)*3;p[i*3+2]=Math.cos(i*5.7)*1.2;}g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setAttribute("aSeed",new THREE.BufferAttribute(seeds,1));g.setAttribute("aPhase",new THREE.BufferAttribute(phases,1));g.setDrawRange(0,quality?Math.floor(count/2):count);return g;},[count,quality]);
  const material=useMemo(()=>new THREE.ShaderMaterial({vertexShader:particleVertex,fragmentShader:particleFragment,uniforms:{uTime:{value:0},uDpr:{value:gl.getPixelRatio()}},transparent:true,depthWrite:false}),[gl]);
  useFrame(({clock})=>{material.uniforms.uTime.value=clock.elapsedTime;material.uniforms.uDpr.value=gl.getPixelRatio();});
  return <points geometry={geometry} material={material} rotation={[0,0,-.13]}/>;
}
function Pearl(){const ref=useRef<THREE.Mesh>(null);useFrame(({clock})=>{ref.current?.scale.setScalar(1+Math.sin(clock.elapsedTime*2*Math.PI/3)*.02);});return <mesh ref={ref} position={[.484,-2.08,0]}><sphereGeometry args={[.18,32,24]}/><meshPhysicalMaterial color="#75D8BD" transmission={.6} roughness={.18} thickness={.4} clearcoat={1} ior={1.45}/></mesh>;}
function CameraAndReady({onReady}:{onReady:()=>void}){const done=useRef(false);useFrame(({camera,pointer})=>{camera.position.x=THREE.MathUtils.lerp(camera.position.x,pointer.x*.3,.04);camera.position.y=THREE.MathUtils.lerp(camera.position.y,pointer.y*.2,.04);camera.lookAt(0,0,0);if(!done.current){done.current=true;requestAnimationFrame(onReady);}});return null;}
export default function SilkRibbon({active,onReady}:{active:boolean;onReady:()=>void}){const [quality,setQuality]=useState(0);return <Canvas camera={{position:[0,0,7.7],fov:38}} dpr={quality ? 1 : [1,1.75]} frameloop={active?"always":"never"} gl={{alpha:true,antialias:true,powerPreference:"low-power",preserveDrawingBuffer:new URLSearchParams(location.search).has("exportScene")}} style={{width:"100%",height:"100%"}} aria-hidden="true">
  <PerformanceMonitor onDecline={()=>setQuality(q=>Math.min(2,q+1))} flipflops={2} onFallback={()=>setQuality(2)}><AdaptiveDpr/><ambientLight intensity={.3}/><directionalLight position={[4,5,6]} intensity={2.4}/><directionalLight position={[-4,1,3]} intensity={1.5} color="#e9e8fd"/><Environment resolution={128}><Lightformer intensity={3} position={[0,4,3]} scale={[5,3,1]}/><Lightformer intensity={1.5} position={[-4,-1,2]} scale={[4,5,1]} color="#eeeaff"/><Lightformer intensity={1} position={[3,0,-3]} scale={[3,5,1]}/></Environment><Ribbon quality={quality}/><Signals quality={quality}/><Pearl/><CameraAndReady onReady={onReady}/></PerformanceMonitor>
  </Canvas>;}
