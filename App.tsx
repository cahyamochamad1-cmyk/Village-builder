import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

type Job = "Gatherer" | "Builder" | "Farmer" | "Trader" | "Wanderer";
type Citizen = {
  id:number; name:string; trait:string; job:Job; hunger:number; energy:number;
  mood:number; wood:number; stone:number; food:number; x:number; z:number;
  tx:number; tz:number; action:string; friend:number; color:string;
};
type Log = {time:string; text:string};

const names = ["Ari","Bima","Citra","Damar","Elara","Fajar","Gita","Hana","Indra","Jati","Kirana","Laras","Mira","Nara","Oka","Pandu","Raka","Sari","Tara","Wira","Yuna","Zaki","Alya","Bayu","Cahya","Dewi","Eka","Farah","Galih","Intan","Jaya","Koko","Lina","Miko","Niko","Oren","Putri","Reno","Sinta","Tio","Uma","Vina","Wulan","Yogi","Zara","Aksa","Banyu","Cinta","Dito","Embun"];
const traits = ["Curious","Kind","Ambitious","Patient","Cheerful","Quiet","Bold","Helpful","Practical","Dreamer"];
const jobs:Job[] = ["Gatherer","Builder","Farmer","Trader","Wanderer"];
const colors = ["#d9a56f","#d17c62","#e5c58d","#789b83","#b9a2cf","#c7b66c"];
const clamp = (v:number,min=0,max=100)=>Math.max(min,Math.min(max,v));
const makeCitizens = ():Citizen[] => names.map((name,id)=>({
  id,name,trait:traits[id%traits.length],job:jobs[id%jobs.length],
  hunger:55+(id*7)%40,energy:60+(id*11)%35,mood:55+(id*13)%40,
  wood:id%4,stone:id%3,food:1+(id%3),x:Math.sin(id*4.1)*12,z:Math.cos(id*3.7)*12,
  tx:Math.sin(id*2.3)*15,tz:Math.cos(id*2.7)*15,action:"Going about daily life",
  friend:(id+1)%50,color:colors[id%colors.length]
}));

function World({citizens,onSelect,selected,paused,speed,weather,day}:{citizens:Citizen[];onSelect:(id:number)=>void;selected:number|null;paused:boolean;speed:number;weather:string;day:number}) {
  const mount=useRef<HTMLDivElement>(null);
  const api=useRef<{scene:THREE.Scene;camera:THREE.PerspectiveCamera;renderer:THREE.WebGLRenderer;controls:any;meshes:THREE.Group[];sun:THREE.DirectionalLight}|null>(null);
  const citizenRef=useRef(citizens); citizenRef.current=citizens;
  const selectRef=useRef(onSelect); selectRef.current=onSelect;
  const selectedRef=useRef(selected); selectedRef.current=selected;

  useEffect(()=>{
    if(!mount.current) return;
    const scene=new THREE.Scene(); scene.background=new THREE.Color("#9eb7a2"); scene.fog=new THREE.Fog("#9eb7a2",48,100);
    const camera=new THREE.PerspectiveCamera(48,1,.1,180); camera.position.set(28,27,34);
    const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,1.7)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace;
    mount.current.appendChild(renderer.domElement);
    const hemi=new THREE.HemisphereLight("#e7f1df","#59604a",2.1); scene.add(hemi);
    const sun=new THREE.DirectionalLight("#fff0c8",3); sun.position.set(-20,35,18); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); scene.add(sun);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:"#71885b",roughness:1})); ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
    const grid=new THREE.GridHelper(100,50,"#8b9c6d","#8b9c6d"); (grid.material as THREE.Material).opacity=.12; (grid.material as THREE.Material).transparent=true; scene.add(grid);
    // A winding river and its banks
    const river=new THREE.Mesh(new THREE.PlaneGeometry(12,100),new THREE.MeshStandardMaterial({color:"#6c9eaa",roughness:.25,metalness:.12})); river.rotation.x=-Math.PI/2; river.position.set(-28,.035,0); river.rotation.z=.12; scene.add(river);
    // Paths
    const pathMat=new THREE.MeshStandardMaterial({color:"#b9a17a",roughness:1});
    for(let i=0;i<3;i++){const p=new THREE.Mesh(new THREE.BoxGeometry(2,.05,35),pathMat);p.position.set((i-1)*8,.04,0);scene.add(p);}
    // Village center and buildings
    const buildingMat=["#d8c39b","#c7a77f","#b7c5a1","#d4b6a0"];
    for(let i=0;i<9;i++){
      const x=((i%3)-1)*10+((i%2)*1.5),z=(Math.floor(i/3)-1)*9;
      const base=new THREE.Mesh(new THREE.BoxGeometry(4,2.8,4),new THREE.MeshStandardMaterial({color:buildingMat[i%4]}));
      base.position.set(x,1.42,z);base.castShadow=true;base.receiveShadow=true;scene.add(base);
      const roof=new THREE.Mesh(new THREE.ConeGeometry(3.2,2.1,4),new THREE.MeshStandardMaterial({color:i%2?"#704b3a":"#805544"}));
      roof.position.set(x,3.85,z);roof.rotation.y=Math.PI/4;roof.castShadow=true;scene.add(roof);
      const door=new THREE.Mesh(new THREE.BoxGeometry(.8,1.5,.08),new THREE.MeshStandardMaterial({color:"#604331"}));door.position.set(x,0.78,z+2.04);scene.add(door);
    }
    // Trees, rocks, flowers
    for(let i=0;i<85;i++){
      const x=(Math.sin(i*18.2)*.5+.5)*86-43,z=(Math.cos(i*13.7)*.5+.5)*86-43;
      if(Math.abs(x)<19&&Math.abs(z)<19) continue;
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16,.23,1.4,6),new THREE.MeshStandardMaterial({color:"#6b4933"}));trunk.position.set(x,.7,z);trunk.castShadow=true;scene.add(trunk);
      const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.9+(i%3)*.2,1),new THREE.MeshStandardMaterial({color:["#466c48","#52784d","#668454"][i%3],roughness:1}));crown.position.set(x,1.8,z);crown.castShadow=true;scene.add(crown);
    }
    for(let i=0;i<25;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.35+(i%3)*.15),new THREE.MeshStandardMaterial({color:"#8c9286"}));rock.position.set(Math.sin(i*7)*35,.22,Math.cos(i*5)*35);rock.castShadow=true;scene.add(rock);}
    // Citizens: simple stylized people with heads and tunics
    const meshes:THREE.Group[]=[];
    citizens.forEach(c=>{
      const g=new THREE.Group();
      const body=new THREE.Mesh(new THREE.CapsuleGeometry(.28,.62,3,7),new THREE.MeshStandardMaterial({color:c.color,roughness:.8}));
      body.position.y=.62;body.castShadow=true;g.add(body);
      const head=new THREE.Mesh(new THREE.SphereGeometry(.23,12,10),new THREE.MeshStandardMaterial({color:"#d6a47d"}));head.position.y=1.22;head.castShadow=true;g.add(head);
      const hair=new THREE.Mesh(new THREE.SphereGeometry(.235,12,8,0,Math.PI*2,0,Math.PI*.55),new THREE.MeshStandardMaterial({color:["#342a25","#503a2b","#292a28"][c.id%3]}));hair.position.y=1.29;g.add(hair);
      g.position.set(c.x,0,c.z);g.userData.id=c.id;scene.add(g);meshes.push(g);
    });
    // Orbit-style pointer camera controls, implemented locally to avoid extra dependency
    let dragging=false,lastX=0,lastY=0,rot=0.68,tilt=.58,dist=47;
    const down=(e:PointerEvent)=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);};
    const move=(e:PointerEvent)=>{if(!dragging)return;rot-=(e.clientX-lastX)*.006;tilt=THREE.MathUtils.clamp(tilt+(e.clientY-lastY)*.004,.18,1.25);lastX=e.clientX;lastY=e.clientY;};
    const up=()=>dragging=false;
    const wheel=(e:WheelEvent)=>{dist=THREE.MathUtils.clamp(dist+e.deltaY*.035,17,75);};
    renderer.domElement.addEventListener("pointerdown",down);renderer.domElement.addEventListener("pointermove",move);renderer.domElement.addEventListener("pointerup",up);renderer.domElement.addEventListener("wheel",wheel);
    const click=(e:PointerEvent)=>{const r=renderer.domElement.getBoundingClientRect();const m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);const ray=new THREE.Raycaster();ray.setFromCamera(m,camera);const hits=ray.intersectObjects(meshes,true);if(hits.length){let o:any=hits[0].object;while(o.parent&&!o.userData.id&&o.parent!==scene)o=o.parent;if(o.userData.id!==undefined)selectRef.current(o.userData.id);}};
    renderer.domElement.addEventListener("click",click);
    let frame=0;
    const animate=()=>{frame=requestAnimationFrame(animate);
      const t=Date.now()*.0001;const target=new THREE.Vector3(0,0,0);
      camera.position.set(target.x+Math.sin(rot)*Math.cos(tilt)*dist,Math.sin(tilt)*dist,target.z+Math.cos(rot)*Math.cos(tilt)*dist);camera.lookAt(target);
      meshes.forEach((g,i)=>{const c=citizenRef.current[i];g.position.x=THREE.MathUtils.lerp(g.position.x,c.x,.12);g.position.z=THREE.MathUtils.lerp(g.position.z,c.z,.12);g.rotation.y=Math.sin(t+i)*.08;
        const body=g.children[0] as THREE.Mesh; (body.material as THREE.MeshStandardMaterial).emissive.set(selectedRef.current===i?"#8b6c32":"#000000");(body.material as THREE.MeshStandardMaterial).emissiveIntensity=selectedRef.current===i?.7:0;
      });
      renderer.render(scene,camera);
    };animate();
    const resize=()=>{if(!mount.current)return;const w=mount.current.clientWidth,h=mount.current.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};resize();window.addEventListener("resize",resize);
    api.current={scene,camera,renderer,controls:null,meshes,sun};
    return()=>{cancelAnimationFrame(frame);window.removeEventListener("resize",resize);renderer.dispose();mount.current?.removeChild(renderer.domElement);};
  },[]);
  useEffect(()=>{if(!api.current)return;const t=day%24;const night=t<6||t>19;api.current.sun.intensity=night?.35:weather==="Rain"?1.5:3;api.current.sun.color.set(night?"#9aaddb":weather==="Cloudy"?"#d2d8d0":"#fff0c8");},[day,weather]);
  useEffect(()=>{if(!api.current)return;api.current.scene.fog=new THREE.Fog(weather==="Rain"?"#778b8c":weather==="Cloudy"?"#9aaba4":"#9eb7a2",weather==="Rain"?24:48,weather==="Rain"?72:100);api.current.scene.background=new THREE.Color(weather==="Rain"?"#778b8c":weather==="Cloudy"?"#9aaba4":"#9eb7a2");},[weather]);
  return <div className="world" ref={mount}><div className="camera-hint">Drag to orbit · Scroll to zoom · Tap a villager to inspect</div></div>;
}

export default function App(){
  const [citizens,setCitizens]=useState<Citizen[]>(()=>{try{const s=localStorage.getItem("village-citizens");return s?JSON.parse(s):makeCitizens()}catch{return makeCitizens()}});
  const [selected,setSelected]=useState<number|null>(0);
  const [paused,setPaused]=useState(false);const [speed,setSpeed]=useState(1);const [tick,setTick]=useState(0);
  const [weather,setWeather]=useState("Clear");const [wood,setWood]=useState(34);const [stone,setStone]=useState(22);const [food,setFood]=useState(48);const [houses,setHouses]=useState(9);
  const [logs,setLogs]=useState<Log[]>([{time:"06:00",text:"A new day begins in the valley."},{time:"06:02",text:"50 villagers are awake and starting their routines."}]);
  const [tab,setTab]=useState<"Overview"|"People"|"Economy">("Overview");
  const day=Math.floor(tick/24);const hour=tick%24;
  const clock=`${String(hour).padStart(2,"0")}:00`;
  const addLog=(text:string)=>setLogs(l=>[{time:clock,text},...l].slice(0,30));
  useEffect(()=>{localStorage.setItem("village-citizens",JSON.stringify(citizens));},[citizens]);
  useEffect(()=>{localStorage.setItem("village-world",JSON.stringify({wood,stone,food,houses,tick,weather,logs}));},[wood,stone,food,houses,tick,weather,logs]);
  useEffect(()=>{
    try{const s=localStorage.getItem("village-world");if(s){const v=JSON.parse(s);setWood(v.wood??34);setStone(v.stone??22);setFood(v.food??48);setHouses(v.houses??9);setTick(v.tick??0);setWeather(v.weather??"Clear");setLogs(v.logs??[]);}}catch{}
  },[]);
  useEffect(()=>{
    if(paused)return;
    const id=setInterval(()=>{
      setTick(t=>t+1);
      setCitizens(prev=>prev.map(c=>{
        let {x,z,tx,tz,hunger,energy,mood,wood:w,stone:s,food:f,action}=c;
        hunger=clamp(hunger-1.1);energy=clamp(energy-(hour>21||hour<6?-.7:.35));mood=clamp(mood+(hunger<25?-2:.15));
        if(Math.hypot(x-tx,z-tz)<1.2){tx=(Math.random()-.5)*34;tz=(Math.random()-.5)*34;
          if(c.job==="Gatherer"){w+=1;action="Gathering wood";setWood(v=>v+1);}
          else if(c.job==="Farmer"){f+=1;action="Harvesting food";setFood(v=>v+1);}
          else if(c.job==="Builder"&&w>=2&&s>=1){w-=2;s-=1;action="Building a home";setHouses(v=>v+0.03);}
          else if(c.job==="Trader"){action="Trading at the market";}
          else {action="Exploring the village";}
          if(Math.random()<.05)setLogs(l=>[{time:`${String(hour).padStart(2,"0")}:00`,text:`${c.name} ${action.toLowerCase()}.`},...l].slice(0,30));
        }
        if(hunger<18&&f>0){f--;hunger=clamp(hunger+28);action="Eating a meal";}
        if(hour===22||hour===23){energy=clamp(energy+8);action="Resting at home";}
        const dx=tx-x,dz=tz-z,len=Math.hypot(dx,dz)||1;const step=.16*speed;
        x+=dx/len*step;z+=dz/len*step;
        return {...c,x,z,tx,tz,hunger,energy,mood,wood:w,stone:s,food:f,action};
      }));
      if(Math.random()<.08){const w=["Clear","Cloudy","Rain"];const next=w[Math.floor(Math.random()*w.length)];setWeather(old=>{if(old!==next)setLogs(l=>[{time:clock,text:`Weather changed to ${next.toLowerCase()}.`},...l].slice(0,30));return next;});}
    },900/ speed);
    return()=>clearInterval(id);
  },[paused,speed,hour]);
  const person=selected===null?null:citizens[selected];
  const happiness=Math.round(citizens.reduce((a,c)=>a+c.mood,0)/citizens.length);
  const totalFood=food+citizens.reduce((a,c)=>a+c.food,0);
  const buildHouse=()=>{if(wood>=8&&stone>=4){setWood(v=>v-8);setStone(v=>v-4);setHouses(v=>v+1);addLog("The villagers completed a new house.");}else addLog("Not enough materials to build a house.");};
  return <main className="app">
    <header className="topbar"><div className="brand"><div className="brand-mark">⌂</div><div><strong>VILLAGE BUILDER</strong><small>THE LIVING VALLEY</small></div></div><div className="top-stats"><span>☀ {clock}</span><span>Day {day+1}</span><span>{weather==="Rain"?"🌧":weather==="Cloudy"?"☁":"🌤"} {weather}</span><span>♙ {citizens.length} residents</span></div><button className="save" onClick={()=>{localStorage.setItem("village-citizens",JSON.stringify(citizens));addLog("World saved locally.");}}>Save world</button></header>
    <section className="layout">
      <aside className="left panel"><div className="panel-title">SETTLEMENT <span className="live-dot">● LIVE</span></div>
        <div className="village-name">Willow Creek</div><div className="muted">A young community in the valley</div>
        <div className="metric-grid"><div><b>{citizens.length}</b><small>Population</small></div><div><b>{houses}</b><small>Homes</small></div><div><b>{happiness}%</b><small>Morale</small></div><div><b>{day+1}</b><small>Days lived</small></div></div>
        <div className="section-label">RESOURCES</div>
        <Resource label="Timber" value={wood} icon="▰"/><Resource label="Stone" value={stone} icon="◆"/><Resource label="Food stores" value={totalFood} icon="●"/>
        <button className="action-button" onClick={buildHouse}>＋ Build a house <small>8 wood · 4 stone</small></button>
        <div className="section-label">SIMULATION</div><div className="controls"><button onClick={()=>setPaused(!paused)}>{paused?"▶ Resume":"Ⅱ Pause"}</button><select value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={1}>1× speed</option><option value={2}>2× speed</option><option value={4}>4× speed</option></select></div>
        <div className="section-label">WORLD</div><div className="world-facts"><span>Season</span><b>Early Summer</b><span>Climate</span><b>Temperate</b><span>Settlement age</span><b>{day+1} days</b></div>
      </aside>
      <section className="center"><World citizens={citizens} onSelect={setSelected} selected={selected} paused={paused} speed={speed} weather={weather} day={hour}/><div className="map-label">WILLOW CREEK <span>· THE NORTHERN MEADOWS</span></div><div className="bottom-hud"><span>◉ {citizens.length} villagers</span><span>⌂ {houses} buildings</span><span>♡ {happiness}% morale</span></div></section>
      <aside className="right panel"><div className="tabs">{(["Overview","People","Economy"] as const).map(t=><button className={tab===t?"active":""} onClick={()=>setTab(t)} key={t}>{t}</button>)}</div>
        {tab==="Overview"&&<><div className="panel-title">COMMUNITY PULSE</div><div className="pulse"><div className="pulse-number">{happiness}<small>/100</small></div><div><b>{happiness>70?"Content and thriving":happiness>45?"Finding their footing":"Needs attention"}</b><small>Average resident mood</small></div></div><div className="section-label">RECENT ACTIVITY</div><div className="logs">{logs.slice(0,12).map((l,i)=><div className="log" key={i}><time>{l.time}</time><span>{l.text}</span></div>)}</div></>}
        {tab==="People"&&<><div className="panel-title">VILLAGERS <span>{citizens.length}</span></div><div className="people-list">{citizens.map(c=><button className={`person-row ${selected===c.id?"chosen":""}`} key={c.id} onClick={()=>setSelected(c.id)}><i style={{background:c.color}}/ ><span><b>{c.name}</b><small>{c.job} · {c.trait}</small></span><em>{Math.round(c.mood)}%</em></button>)}</div></>}
        {tab==="Economy"&&<><div className="panel-title">VILLAGE ECONOMY</div><div className="economy-card"><span>Shared timber</span><b>{wood}</b></div><div className="economy-card"><span>Shared stone</span><b>{stone}</b></div><div className="economy-card"><span>Food in stores & bags</span><b>{totalFood}</b></div><p className="muted note">Gatherers collect timber, farmers harvest food, and builders spend materials on new homes. Traders currently follow a basic market routine.</p></>}
        {person&&<div className="inspect"><div className="section-label">SELECTED RESIDENT</div><div className="citizen-head"><div className="avatar" style={{background:person.color}}>{person.name[0]}</div><div><b>{person.name}</b><small>{person.job} · {person.trait}</small></div></div><div className="status-line"><span>Current activity</span><b>{person.action}</b></div><Meter label="Hunger" value={person.hunger}/><Meter label="Energy" value={person.energy}/><Meter label="Mood" value={person.mood}/><div className="inventory"><span>Bag</span><b>🪵 {person.wood}　◆ {person.stone}　● {person.food}</b></div><div className="status-line"><span>Closest friend</span><b>{citizens[person.friend]?.name??"—"}</b></div></div>}
      </aside>
    </section>
    <footer>VILLAGE BUILDER <span>Prototype 0.1 · Local simulation · World saves in this browser</span></footer>
  </main>;
}
function Resource({label,value,icon}:{label:string;value:number;icon:string}){return <div className="resource"><span>{icon}　{label}</span><b>{Math.floor(value)}</b></div>}
function Meter({label,value}:{label:string;value:number}){return <div className="meter"><div><span>{label}</span><b>{Math.round(value)}%</b></div><div className="bar"><i style={{width:`${value}%`}}/></div></div>}
