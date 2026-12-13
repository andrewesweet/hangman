"use strict";

/* Piggy Paradise uses a shallow orthographic view. One unit across the meadow
   is one unit of the skin's 400 × 260 viewBox. Y is up, Z towards the player. */
function pigMeshes(gl){
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,"#version 300 es\n"+source);
    gl.compileShader(s);
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 vertex;
    layout(location=1) in vec3 normal;
    layout(location=2) in mat4 model;
    layout(location=6) in vec4 paint;
    out vec3 point, local, n;
    flat out vec4 colour;
    void main(){
      vec3 a=model[0].xyz, b=model[1].xyz, c=model[2].xyz;
      n=normalize(mat3(cross(b,c),cross(c,a),cross(a,b))*normal);
      colour=paint;
      local=vertex;
      point=(model*vec4(vertex,1.)).xyz;
      gl_Position=vec4(point.x/200.-1.,(point.y-.27*point.z-82.)/130.,
                       -(point.z+.27*point.y)/1250.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    in vec3 point, local, n;
    flat in vec4 colour;
    uniform bool clipFloor;
    out vec4 pixel;
    vec3 roan(vec2 p){
      vec2 tuft=vec2(9.*p.x-4.*p.y,5.*p.y+2.*p.x);
      tuft.x+=.42*sin(floor(tuft.y)*13.);
      vec2 cell=floor(tuft);
      float tint=fract(dot(cell,vec2(.63,.37))+.4*sin(cell.x*cell.y));
      float fleck=1.-smoothstep(.18,.45,length(fract(tuft)-.5));
      return vec3(.37,.37,.41)+fleck*(tint-.4)*.75;
    }
    void main(){
      if(clipFloor && point.y<0.) discard;
      vec3 N=normalize(n);
      vec3 base=colour.rgb;
      int finish=int(colour.a);
      vec3 ginger=vec3(.84,.51,.23);
      if(finish==1 || finish==2){
        // In head coordinates -X is the pig's right, even when she turns.
        float x=local.x, y=local.y;
        float edge=.027*sin(23.*y+7.*x);
        if(finish==1){
          float mark=length((local.xy-vec2(-.58,.45))*vec2(2.04,1.4));
          base=mix(roan(local.xy),base,smoothstep(.96,1.02,mark+edge));
        }else{
          float blaze=.07+.39*(1.-smoothstep(-.38,.58,y))+.5*edge;
          float cheek=abs(x)-blaze-.36*(1.-smoothstep(-.32,-.12,y));
          float crown=max(y-.48+.1*sin(6.*x),min(-x,y+.16+edge));
          vec3 mark=mix(ginger,vec3(.4,.24,.19),smoothstep(-.02,.02,crown));
          base=mix(base,mark,smoothstep(-.02,.02,max(cheek,y-.72+edge)));
        }
      }
      if(finish==5 || finish==6){
        float back=-local.z+.035*sin(9.*local.y+3.*local.x);
        if(finish==5) base=mix(base,roan(local.zy*1.6),smoothstep(.34,.39,back));
        else base=mix(base,ginger,smoothstep(.18,.23,abs(back-.09)));
      }
      if(finish==3){
        float fade=smoothstep(-170.,160.,point.z);
        base=mix(base,vec3(.43,.77,.54),fade);
      }
      if(finish==4){
        pixel=vec4(base,.33*max(0.,1.-dot(local.xz,local.xz)));
        return;
      }
      float sun=dot(N,normalize(vec3(-.48,.84,.42)));
      float light=smoothstep(-.55,.68,sun);
      float rim=pow(1.-max(0.,dot(N,vec3(0.,.26,.96))),3.);
      vec3 shade=mix(vec3(.79,.71,.77),vec3(1.035,1.015,.99),light);
      vec3 lit=base*shade+vec3(.055,.018,.035)*(1.-light);
      lit+=vec3(1.,.82,.62)*(rim*.14+smoothstep(.91,1.,sun)*.045);
      pixel=vec4(lit,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

  const meshes=[], buffers=[];
  function buffer(target,data,usage=gl.STATIC_DRAW){
    const b=gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(target,b);
    gl.bufferData(target,data,usage);
    return b;
  }
  function attribute(index,count,stride,offset,divisor){
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,count,gl.FLOAT,false,stride*4,offset*4);
    gl.vertexAttribDivisor(index,divisor);
  }
  function mesh(vertices,indices,limit){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer(gl.ARRAY_BUFFER,new Float32Array(vertices));
    attribute(0,3,6,0,0); attribute(1,3,6,3,0);
    buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
    const data=new Float32Array(limit*20);
    const instances=buffer(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    for(let i=0;i<5;i++) attribute(2+i,4,20,i*4,1);
    const batch={vao,instances,data,count:0,size:indices.length};
    meshes.push(batch);
    return batch;
  }
  function sphere(sides,rings,limit){
    const v=[],f=[];
    for(let j=0;j<=rings;j++){
      const a=Math.PI*(j/rings-.5), y=Math.sin(a), r=Math.cos(a);
      for(let i=0;i<sides;i++){
        const b=2*Math.PI*i/sides, x=r*Math.sin(b), z=r*Math.cos(b);
        v.push(x,y,z,x,y,z);
        const p=j*sides+i,q=j*sides+(i+1)%sides;
        if(j<rings) f.push(p,q,p+sides,q,q+sides,p+sides);
      }
    }
    return mesh(v,f,limit);
  }
  function block(){
    const v=[],f=[];
    for(let axis=0;axis<3;axis++) for(const s of [-1,1]){
      const start=v.length/6;
      for(const y of [-1,-.83,.83,1]) for(const x of [-1,-.83,.83,1]){
        const p=[x,y,s], n=[Math.abs(x)===1?x:0,Math.abs(y)===1?y:0,s];
        const len=Math.hypot(...n);
        for(let k=0;k<3;k++) if(n[k]) p[k]=n[k]*(.83+.17/len);
        for(const a of [p,n]) v.push(a[axis],a[(axis+1)%3],a[(axis+2)%3]);
      }
      for(let j=0;j<3;j++) for(let i=0;i<3;i++){
        const k=start+j*4+i;
        if(s===1) f.push(k,k+1,k+4,k+4,k+1,k+5);
        else f.push(k,k+4,k+1,k+4,k+5,k+1);
      }
    }
    return mesh(v,f,160);
  }
  const large=sphere(24,16,128), medium=sphere(12,8,256), small=sphere(8,5,900), cube=block(), shade=sphere(16,6,100);
  let parent=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
  const {sin,cos}=Math;
  function transform(m,i,x,y,z,w,h,d,roll,yaw,pitch){
    const a=cos(roll), b=sin(roll), c=cos(yaw), s=sin(yaw), u=cos(pitch), v=sin(pitch);
    for(let j=0;j<3;j++){
      const X=parent[j],Y=parent[j+4],Z=parent[j+8];
      const right=c*X-s*Z, front=s*X+c*Z, up=u*Y+v*front;
      m[i+j]=w*(a*right+b*up);
      m[i+j+4]=h*(a*up-b*right);
      m[i+j+8]=d*(u*front-v*Y);
      m[i+j+12]=parent[12+j]+x*X+y*Y+z*Z;
    }
    m[i+15]=1;
  }
  function group(x,y,z,draw,roll=0,yaw=0,pitch=0,w=1,h=w,d=w){
    const prev=parent, next=[];
    transform(next,0,x,y,z,w,h,d,roll,yaw,pitch);
    parent=next; draw(); parent=prev;
  }
  function add(batch,col,x,y,z,w,h,d,roll,yaw,pitch,finish){
    const m=batch.data,i=batch.count++*20;
    transform(m,i,x,y,z,w,h,d,roll,yaw,pitch);
    m[i+16]=(col>>16)/255;
    m[i+17]=((col>>8)&255)/255;
    m[i+18]=(col&255)/255;
    m[i+19]=finish;
  }
  function ball(col,x,y,z,w,h=w,d=w,roll=0,yaw=0,pitch=0,finish=0){
    const size=Math.max(w,h,d);
    const batch=finish===4?shade:size>=32?large:size>=9?medium:small;
    add(batch,col,x,y,z,w,h,d,roll,yaw,pitch,finish);
  }
  function box(col,x,y,z,w,h,d,roll=0,yaw=0,pitch=0,finish=0){
    add(cube,col,x,y,z,w,h,d,roll,yaw,pitch,finish);
  }
  function shadow(x,y,z,w,d){
    ball(0x4e3041,x,y+.25,z,w,.2,d,0,0,0,4);
  }
  const clipFloor=gl.getUniformLocation(program,"clipFloor");
  function render(landed=false){
    // The cached yard has no depth buffer to hide the pig beneath the hay.
    gl.uniform1i(clipFloor,landed);
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const b of meshes){
      if(!b.count) continue;
      if(b===shade) gl.enable(gl.BLEND);
      gl.bindVertexArray(b.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,b.instances);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,b.data,0,b.count*20);
      gl.drawElementsInstanced(gl.TRIANGLES,b.size,gl.UNSIGNED_SHORT,0,b.count);
      b.count=0;
    }
    gl.disable(gl.BLEND);
  }
  function dispose(){
    for(const b of meshes) gl.deleteVertexArray(b.vao);
    buffers.forEach(b=>gl.deleteBuffer(b));
    gl.deleteProgram(program);
  }
  return {ball,box,shadow,group,render,dispose};
}

function pigIdle(seconds,buddy,calm){
  if(calm) return {sniff:0,stretch:0,groom:0,nap:0};
  const cycle=(seconds+(buddy?5:0))%24;
  const pulse=(at,length)=>cycle>at&&cycle<at+length?Math.sin(Math.PI*(cycle-at)/length)**2:0;
  return {sniff:pulse(2,3),stretch:pulse(6,2),groom:pulse(10,3),nap:seconds>14?pulse(16,7):0};
}

function pigCamera(pan){
  return {x:-96*pan,y:440*pan};
}

function pigPlacement(pos,hoist,sway,pan){
  const walking=Math.min(1,Math.max(0,(pos.e-190)/120));
  const scale=1-.22*walking+.35*pan;
  const x=pos.e+10*(1-walking)+sway;
  // The taller 3D ears and harness need to sink below the front row of straw.
  const y=212-pos.f-hoist-.5*Math.max(0,pos.f-654);
  return {walking,scale,x,y};
}

function pigBuddyPlacement({e,f},pan){
  // Come forward past the flower ledges, then tuck behind the front row of hay.
  const z=Math.min(108,8+(e-86)*.8,6+Math.max(0,440-f)*2);
  const scale=(.76+.09*pan)*Math.min(1,Math.max(0,(e-47)/31));
  return {x:80+(e-86)*.85+9*pan,y:-f,z,scale};
}

function pigDiorama(gl,backdrop){
  const {ball,box,shadow,group,render,dispose}=pigMeshes(gl);
  const {sin,cos,PI,abs,max,min}=Math;
  const ink=0x301c2b, pink=0xf46599, cream=0xfff9e9, coral=0xff8ca8, white=0xffffff;
  const sides=[-1,1];
  let t=0, prop="", propTime=0;
  function heart(col,x,y,z,k){
    for(const s of sides) ball(col,x+s*k*.34,y,z,k*.51,k*.89,k*.35,-s*.61);
  }
  function smile(col,x,y,z,width,curve,r){
    for(const s of sides) ball(col,x+s*width*.46,y+curve*.5,z,width*.61,r,r,s*Math.atan2(curve,width));
  }
  function pig(kind,art,buddy,idle,look,calm,side=-1){
    const pepper=kind==="pepper", coat=0xfffdf6;
    const joy=art.mood==="joy", worry=art.mood==="worried", gulp=art.mood==="scared";
    const anxious=gulp||worry, {sniff,stretch,groom,nap}=idle;
    const time=t+(buddy?2.7:0), twitch=sin(time*22)*max(0,cos(time*2.3))**14;
    const breathe=calm?0:sin(time*3.9);
    const blink=calm?1:min(1,abs((time+.4)%4.7-4.35)*9);
    const mouth=joy||groom>.45, asleep=nap>.48;
    const wiggle=calm?0:sin(18*time)*(.55+sniff);
    const feet=art.dangle?2+sin(t*7)*2:0;
    ball(coat,side*17,33,-18,42,32+breathe,56,0,-side*.69,0,pepper?5:6);
    for(const s of sides){
      ball(0xf7a5ac,s*25+side*14,5-feet,-5,9,5,10);
      const raise=groom*(19+4*sin(14*time));
      ball(coat,s*(15-groom*3),14+raise,26+groom*25,9,13,10,s*.18);
      for(let i=-1;i<=1;i++) ball(0xffb3b8,s*(15-groom*3)+i*3.2,5+raise-feet,32+groom*24,3.4,4,5);
    }
    if(art.harness){
      for(const s of sides){
        ball(pink,25*s,60,-4,2.5,50,3,s*.51);
        ball(pink,s*41,22,0,7,7,28);
      }
      ball(pink,0,15,28,39,7,10);
      heart(0xffd462,0,15,38,7);
    }
    const tilt=calm?0:.05*sin(time*2.1)+.23*stretch+.09*sniff*sin(time*6)+nap*.18;
    const turn=calm?0:.13*sin(time*1.6)+sniff*.34+look*.33;
    group(0,44+breathe-6*nap-5*sniff+4*stretch,12+sniff*6,()=>{
      for(const s of sides){
        const ear=pepper?0xffb7c2:s<0?0x56332d:0xad622e;
        group(s*30,22,-1,()=>{
          ball(ear,0,0,0,14,12,7);
          if(!pepper||s>0) ball(pepper?0x48444e:0x57352e,0,8,1,10.5,4.8,5);
          ball(0xee9ea8,0,-1,4,10.7,8.1,4.3);
          ball(0xffbabc,0,1,6,6,4,2.6);
        },s*(-.62-(calm?0:twitch*.32)-nap*.44));
      }
      ball(coat,0,0,0,42,35,35,0,0,0,pepper?1:2);
      for(const s of sides){
        ball(pepper?coat:0x674033,s*3,32,5,3.9,6.8,4,-s*.7);
        ball(0xff9fb0,s*25,-9,26,7,3.8,2.4,s*.12,s*.62);
        for(let i=0;i<2;i++) ball(0xaa7c75,s*30,-14-i*4,25,9,.78,.8,s*(.05-i*.27));
        group(s*17,2,31.4,()=>{
          if(joy||asleep||groom>.6){
            smile(ink,0,asleep?0:2,2,6,asleep?2.4:-3.5,1.8);
          }else{
            const open=max(.12,blink);
            if(gulp) ball(white,0,0,1,9,10,5);
            const r=gulp?5.2:6.7;
            ball(ink,0,0,gulp?3:0,r,(r+1)*open,5.4);
            if(open>.5){
              ball(white,-1.8,2.6,gulp?8:5,2.35);
              ball(0xffe4d8,2.2,-2.4,gulp?8:5,1.05);
            }
            if(anxious) ball(ink,0,12,-.5,6.6,1.6,1.8,-s*.39);
          }
        },0,s*.34);
      }
      group(0,-9+wiggle,34,()=>{
        for(const s of sides) ball(0xfff9eb,s*6,-2,-1,9,6.9,5);
        if(mouth||gulp){
          ball(0x862e4a,0,-6.4,3,joy?7:4,5+wiggle,2);
          ball(0xff869f,0,-8.3,4.3,joy?4.9:2.6,2.6,1.3);
        }else{
          for(const s of sides) smile(0x7b4145,s*3.6,-6,4,3.5,worry?-1.3:2,1.1);
        }
        heart(0xf87995,0,1,5,5.8);
        ball(0xffc6c9,-1.6,2.8,7,1.35,.85,1);
      });
      if(groom>.1) group(0,-15+wiggle,43,()=>{
        ball(leaf,11,1,0,13,1.5,1.5,.14);
        for(const s of sides) ball(0x81c94b,16,s*4,0,8,3,1.6,s*.67);
      },wiggle*.11,0,0,groom);
      if(art.sweat) ball(0x7ed8fc,36,14+2*sin(t*5),20,3,6,3,-.25);
      if(art.hay) for(let i=-1;i<=1;i++) ball(0xf2b93e,11*i,35,8,1.6,9,1.5,-i*.67-.15);
      if(asleep) for(let i=0;i<3;i++) ball(0xfff8ef,42+i*6,18+i*10+sin(time*4+i)*2,30,2+i);
      accessories(art.prop,wiggle,calm?1:min(1,(t-propTime)*2.2));
    },tilt,turn,-.25+sniff*.37+nap*.43+groom*.25+abs(look)*.24);
  }

  function carrot(){
    for(let i=0;i<6;i++) ball(0xff882e,0,4*i,0,2.3+i,5,2.3+i);
    for(let i=0;i<3;i++) ball(0xe26926,i%2?2:-2,10+5*i,5+i,3,.74,1);
    for(const s of [-1,0,1]) ball(leaf,s*4,29,0,3,8,3,-s*.56);
  }
  function accessories(prop,wiggle,arrive){
    if(prop==="hat") group(0,32,2,()=>{
      ball(0xeab747,0,0,0,39,5,31);
      ball(0xffda72,0,5,0,22,16,21);
      ball(pink,0,7,0,23,5,22);
      flower(16,8,17,cream,7);
    },-.16);
    if(prop==="shades") group(0,2+30*(1-arrive),40,()=>{
      box(pink,0,0,0,17,1.6,1.5);
      for(const s of sides){
        heart(pink,s*17,0,0,16);
        heart(ink,s*17,0,2,13);
        ball(cream,s*17-5,4,7,4,1.6,1,.75);
      }
    });
    if(prop==="bird") group(7+76*(1-arrive),47+50*(1-arrive),0,()=>{
      for(const s of sides) ball(gold,s*4,-9,2,2.5,3,3);
      ball(0x76c6ff,0,0,0,14,12,12);
      ball(0x4593e3,-6,0,9,8,4,4,-.5+sin(t*16)*.34);
      ball(ink,6,4,10,2.6);
      ball(gold,13,1,4,5,2.6,3);
      ball(coral,6,-2,11,3,1.8,1);
      ball(0x53acf0,-13,1,0,7,3,4,-.56);
    },.08*sin(t*6));
    if(prop==="carrot") group(6,-16+wiggle,42,carrot,-1.05+wiggle*.1);
    if(prop==="dandelion") group(-5,-16+wiggle,42,()=>{
      ball(leaf,-23,14,0,1.5,28,1.5,1);
      ball(leaf,-20,6,0,9,4,2,.1);
      flower(-44,28,1,0xffdc33,11);
    },wiggle*.09);
  }
  function veg(i){
    if(i===0){ group(0,-13,0,carrot,0,0,0,.78); return; }
    if(i===2){
      ball(0x429052,0,0,0,6,15,6);
      ball(0x82c858,-2,0,5,1.4,12,1.3);
      return;
    }
    if(i===5||i===3){
      for(let j=-2;j<=2;j++) ball(j%2?0x48af68:0x96d757,j*4,1,j,4,11,4,-j*.39);
      return;
    }
    const skin=i===1?0xffb41c:0xf75e50;
    for(let j=-1;j<=1;j++) ball(skin,j*4,0,j===0?2:0,6,9,8);
    for(const s of sides) ball(leaf,s*3,9,0,6,2.5,3,s*.46);
  }
  function landing(frame){
    const {hay,hero}=frame;
    shadow(0,0,32,112,84);
    group(0,0,-18,()=>{
      ball(0xe6ae41,0,6,0,94,49,35);
      for(let i=0;i<17;i++){
        const x=i*10-80,y=42-.004*x*x;
        ball(i%2?0xf4c859:0xffda6f,x,y,0,6,17,6,-x*.014);
      }
    },0,0,0,hay.a,hay.d,1);
    group(0,0,66,()=>{
      ball(0xffcc56,0,3,0,99,27,34);
      for(let i=0;i<30;i++){
        const x=6*i-87,y=25-.0022*x*x;
        ball(i%3?0xffda6a:0xffbd40,x,y,4,5,11+4*sin(i*24),7,-.7*sin(i*7));
        ball(i%2?0xe69f36:0xffef9b,x,12+5*sin(i*9),32-.0017*x*x,1.6,5+i%5,2,-.9*sin(i*4.17));
      }
      for(const s of sides) for(let i=0;i<4;i++) ball(0xfac140,s*(92+i*4),5,16+i*4,15,2,2,.5*i);
    },0,0,0,hay.a,hay.d,1);
    frame.treats.forEach((pose,i)=>{
      group(pose.e*1.48,49-pose.f,105,()=>veg(i),-Math.atan2(pose.b,pose.a));
    });
    if(hero.hay&&frame.landing==="heart"){
      heart(pink,44,95+3*sin(t*4),61,16);
      heart(coral,66,79+2*cos(t*4),61,9);
    }
  }


  const leaf=0x61b674, wood=0xb57548, honey=0xe9ab66, gold=0xffc341;
  const flowers=[0xff80ae,0xfffaf0,0xffcb47,0xfffbe0,0xe8a1ec];
  function flower(x,y,z,col,r){
    for(let i=0;i<5;i++){
      const a=2*PI*i/5;
      ball(col,x+sin(a)*r*.6,y+cos(a)*r*.6,z,.47*r,.53*r,.37*r,-a);
    }
    ball(gold,x,y,z+r*.28,.45*r);
  }
  function plant(x,z,r,i){
    const y=r*(1.5+.4*sin(i)), sway=.13*sin(i);
    shadow(x,0,z,r*1.8,r*1.4);
    ball(leaf,x,y*.5,z,.9,y*.6,1,sway);
    for(const s of sides) ball(i%2?0x5ca960:0x51b784,x+s*r*.52,r*.58,z,r*.36,r*.92,r*.32,-s*.9);
    flower(x-y*sway,y,z,flowers[i%5],r);
  }
  function mushroom(x,z,r){
    shadow(x,0,z,r*1.6,r*1.2);
    ball(cream,x,r*.73,z,r*.51,r*.85,r*.5);
    ball(0xfb645f,x,r*1.42,z,r,r*.69,r,-.12);
    for(let i=-1;i<=1;i++) ball(cream,x+r*.53*i,r*(1.7-.24*i*i),z+r*.76,r*.17);
  }
  function tree(x,z,k,blossom){
    shadow(x,0,z,65*k,44*k);
    group(x,0,z,()=>{
      box(wood,0,42,0,9,46,9,-.07);
      for(const s of sides) box(wood,s*12,53,0,5,22,6,-s*.75);
      const greens=blossom?[0xf5789b,0xff93b5,0xffacc1]:[0x55b785,0x82d276,0xabe373];
      for(let i=0;i<6;i++){
        const a=2*PI*i/6;
        ball(greens[i%3],sin(a)*28,94+cos(a)*26,-5,35,32,34);
      }
      ball(greens[1],-5,98,18,41,39,30);
      for(let i=0;i<9;i++){
        const a=i*2.4,r=14+i*4,u=sin(a)*r,v=98+cos(a)*r;
        if(blossom) flower(u,v,47-i,0xffdeea,5);
        else{
          ball(0xff6d76,u,v,48-i,6.1,6.6,6);
          ball(leaf,u+3,v+6,48-i,4,2,2,.65);
        }
      }
    },0,0,0,k);
  }
  function hutch(x,z,k){
    group(x,0,z,()=>{
      shadow(0,0,0,85,49);
      box(0xd69266,0,27,0,48,27,30);
      for(let i=-3;i<=3;i++) box(i%2?0xffce8b:0xffdb9f,i*13,27,31,6.55,26,2);
      box(cream,0,57,0,32,32,28,PI/4);
      for(const s of sides){
        box(0xd15376,s*29,74,0,42,6,39,-s*.62);
        for(let i=-3;i<=3;i++) box(i%2?0xf97c95:0xff8f9f,s*30,78,i*11,42,5,5.7,-s*.62);
        box(cream,s*30,74,40,42,4,3,-s*.62);
        box(cream,s*45,27,34,4,28,4);
      }
      for(let i=0;i<2;i++){
        const r=16-i*4,col=i?0x693d42:cream;
        box(col,-18,14,34+i*2,r,14,2);
        ball(col,-18,27,34+i*2,r,r,2);
      }
      box(cream,20,28,34,14,14,2);
      for(const s of sides) for(const u of sides) box(0x83c8d2,20+s*5.5,28+u*5.5,37,4.6,4.6,1);
      box(wood,20,13,37,17,2,4);
      heart(pink,0,65,32,11);
      for(let i=-1;i<=1;i++) flower(20+i*9,16,41,flowers[i+1],5);
    },0,-.29,0,k);
  }
  function cloud(x,y,r){
    group(x,212-y-.27*710,-710,()=>{
      ball(cream,0,0,0,38,10,13);
      ball(cream,-9,7,0,15,15,15);
      ball(cream,9,4,0,13,12,12);
    },0,0,0,r);
  }
  function sky(pan){
    group(-16*pan,87*pan,0,()=>{
      cloud(42,52,1.13);
      cloud(383,57,.86);
      group(234,212-41-.27*780,-780,()=>{
        for(let i=0;i<12;i++){
          const a=i*PI/6;
          ball(0xffcf54,sin(a)*29,cos(a)*29,0,2,4.5,2,-a);
        }
        ball(0xffdd59,0,0,0,22);
        for(const s of sides){
          ball(0x8b4734,s*7,0,21,1.8,2.9,1.6);
          ball(0xff9a72,s*12,-4,18,3.4,2,2);
        }
        smile(0x9a512f,0,-5,22,4,2,1.15);
      },0,0,-.26);
    });
    group(-32*pan,119*pan,0,()=>{
      for(let i=0;i<5;i++){
        const z=-610+i*48;
        ball([0xc7d9b6,0xb5dcae,0xa9daa1,0x96d2ad,0x89cd9b][i],
          [51,285,183,399,-13][i],212-156+.27*z,z,151,[65,75,53,68,51][i],86);
      }
      ball(0xabdbab,403,-184,-388,320,141,62);
      ball(0x95d4aa,258,-262,-359,325,153,55);
      ball(0x80c6a1,525,-326,-333,300,160,45);
      for(const [x,y,r] of [[303,-103,11],[320,-106,8],[380,-84,17],[405,-81,11],[437,-80,9]]){
        box(0x96af80,x,y,-312,1.6,r,1.6);
        ball(0x71b992,x,y+r,-312,r,r*1.35,r);
        ball(0x91cc99,x-3,y+r*1.5,-308,r*.77);
      }
    });
  }
  function butterfly(x,y,z,col,phase){
    const a=t*1.8+phase;
    group(x+sin(a)*19,y+sin(a*1.7)*10,z+cos(a)*11,()=>{
      for(const s of sides) group(0,0,0,()=>{
        ball(col,s*6,4,0,5,7,2,-s*.69);
        ball(col,s*4,-3,0,3.7,4,2,s*.55);
        ball(cream,s*7,5,2,1.8);
      },0,s*(.55+.65*sin(t*16+phase)));
      ball(ink,0,0,0,1.5,5,1.5);
    },.38*cos(a),.4*sin(a));
  }
  function fence(start,n){
    for(let i=0;i<2;i++) box(0xf2c58a,start+12*(n-1),9+i*12,-193,12*n,3,3);
    for(let i=0;i<n;i++){
      const x=start+i*24;
      box(cream,x,14,-187,5.8,15,4);
      ball(cream,x,28,-187,5.8,6.2,4);
      ball(i%2?0x77c882:0x97d975,x,4,-167,20,10+7*(i%3),23);
    }
  }
  function meadow(){
    box(0xb4dc8c,83,-9,-122,201,9,167,0,0,0,3);
    fence(1,12);
    hutch(161,-214,.78);
    tree(32,-206,.96,false);
    for(let i=0;i<30;i++){
      const x=(i*97)%270,z=(i*71)%218-145;
      ball(i%2?0x91d374:0xc7e982,x,.4,z,3+i%5,.6,3);
    }
    for(let i=0;i<13;i++) plant((i*71)%270,-90+22*sin(i*12.9),3.2+i%3,i);
    for(const [i,x] of [6,25,118,215,263].entries()) plant(x,34+4*cos(i*11),4+i%3,i+3);
    mushroom(38,34,8); mushroom(50,38,6);
    shadow(242,0,-65,35,24);
    ball(0xb47553,242,1,-65,31,3,16);
    for(let i=-1;i<=1;i++){
      const x=242+17*i,z=-65-7*(i%2);
      ball(0xf98b34,x,3,z,7,8,7);
      for(const s of [-1,0,1]) ball(leaf,x+s*4,14,z,2,7,3,-s*.6);
    }
    log();
  }
  function yard(){
    box(0xb4dc8c,304,-17,-42,260,17,246,0,0,0,3);
    fence(256,11);
    tree(474,-161,.94,true);
    for(let i=0;i<32;i++){
      const x=110+(i*97)%400,z=(i*71)%270-92;
      ball(i%2?0x91d374:0xc7e982,x,.4,z,3+i%5,.6,3);
    }
    for(let i=0;i<11;i++) plant(254+i*22,-92+19*sin(i*12.9),4+i%3,i);
    for(const [i,x] of [105,139,172,226,433,461,487].entries()) plant(x,135+28*cos(i*11),6+i%3,i);
    mushroom(192,94,14); mushroom(211,111,9);
  }
  function log(){
    shadow(36,0,-19,61,57);
    group(24,34,-35,()=>{
      box(0x975941,0,0,0,43,35,44);
      for(let i=-4;i<=4;i++){
        const a=i*.46;
        ball(i%2?0xb66f48:0xc38454,40*sin(a),35*cos(a),0,9,9,53,-a);
      }
      ball(0xfac27e,0,0,44,47,42,12);
      ball(0xd48d52,0,0,49,43,38,10);
      ball(0x693b35,0,0,53,39,35,9);
      for(let i=-2;i<=2;i++) ball(leaf,i*11,42-i*i*1.2,19,14,6,26);
      flower(2,50,32,0xff90af,8);
      flower(-12,48,33,cream,5);
    },0,.63);
  }

  function platform(frame){
    const {deck,post,beam,brace,rope,bow,sway,door}=frame;
    if(deck>0) group(0,(1-deck)*32,0,()=>{
      for(let i=0;i<3;i++){
        const x=230+i*12,h=4+i*4;
        box(wood,x,h,0,6,h,23);
        box(honey,x,h*2-2,0,7,2,24);
      }
      for(const x of [268,377]){
        if(x===268) box(wood,x,10,0,6,10,18);
        box(honey,x,20,0,x===268?14:7,4,28);
        ball(0x88553f,x,20,28,2);
      }
      box(wood,325,18,-70,59,5,5);
      box(wood,378,19,-24,5,4,48);
      box(wood,321,-19,-70,62,5,5,.64);
      ball(gold,371,18,-65,2.5);
      for(const s of sides){
        group(332+s*44,20,0,()=>{
          box(0xd28d4e,-s*22,0,0,22,4,26);
          for(let i=0;i<3;i++) box(honey,-s*(8+14*i),3,0,6.5,1.4,26);
          ball(0x834936,-s*4,0,26,2.25);
        },s*Math.acos(max(-1,min(1,door))));
      }
      box(honey,284,20,0,5,4,28);
    },0,0,0,1,deck,1);
    if(post>0) group(276,24,-17,()=>{
      box(wood,0,57,0,7,61,8);
      box(honey,-1,57,8,5,61,1);
      box(0xca8053,-2,59,9,1,41,1);
    },0,0,0,1,post,1);
    if(beam>0) group(265-30*(1-beam),137,-7,()=>{
      box(wood,51,0,0,53,7,14);
      box(honey,51,2,14,53,5,1);
      for(const x of [11,67]) ball(0x87483b,x,0,15,2.6);
    },0,0,0,1,beam,1);
    if(brace>0) group(276,99,-11,()=>{
      box(wood,17,16,0,25,4,6,.78);
      ball(gold,17,16,6,2.5);
    },(brace-1)*1.1);
    if(bow>0) group(332,133,0,()=>{
      const length=40*rope;
      box(0xc1844a,0,-length/2,0,2.1,length/2,2.1);
      for(let i=0;i<8;i++) ball(0xe6ad64,0,-length*(i+.5)/8,0,2.5,1.8,2.6,.3);
      group(0,-length,0,()=>{
        for(const s of sides){
          ball(pink,s*8,1,0,9,6,5,s*.34);
          ball(0xda4276,s*6,-6,0,3.2,8,3,s*.63);
        }
        ball(0xff9aba,0,0,3,5);
        heart(gold,0,0,7,3);
      },0,0,0,bow);
    },sway/98);
  }
  function vines(x,y,z,n){
    for(let i=0;i<n;i++){
      const u=x+4*sin(i*.9), v=y-i*10;
      ball(0x478b67,u,v,z,2,8,2,.32*cos(i*.9));
      const s=i%2?1:-1;
      ball(i%3?0x66bc72:0x8ad375,u+s*5,v,z+2,5,10,3,s*.86);
      if(i%4===1) flower(u-s*4,v,z+6,flowers[i%5],6);
    }
  }
  function cliff(){
    box(0xd69783,42,-224,-116,189,220,144);
    for(let i=0;i<7;i++){
      const y=-39-62*i, edge=278-i*8;
      box(i%2?0xeab099:0xf1bb9f,edge-201,y,-124,201,32,161);
      for(let j=0;j<5;j++){
        const x=(i*37+j*61)%edge;
        ball(i%2?0xd99d88:0xe4a38b,x,y+16*sin(x),37,7+j*2,4+j,3,.15*cos(x));
      }
    }
    for(let i=0;i<19;i++) ball(i%2?0x7dcb78:0x8fd37c,i*15,-9,41,14,10+4*sin(i),8);
    vines(37,-16,48,5);
    vines(149,-16,48,9);
    vines(254,-16,48,6);
    for(const [x,y] of [[216,-156],[119,-281],[201,-366]]){
      ball(0xd89677,x,y-9,41,38,16,21);
      ball(0x84cc76,x,y,41,40,9,24);
      group(x,y+6,44,()=>{ mushroom(-11,0,10); plant(10,6,7,1); });
      vines(x-5,y-3,63,5);
    }
  }

  function actors(frame){
    const {pos,hop,squash,hoist,hero,buddy,calm,age,pan}=frame;
    const {walking,scale,x,y}=pigPlacement(pos,hoist.f,frame.sway,pan);
    const lifting=hero.dangle||hero.harness;
    const rest=frame.settled&&hero.mood==="happy"&&!walking;
    const idle=pigIdle(age,false,calm||!rest);
    const look=calm?0:max(0,1-age)*frame.look;
    if(pos.f<230&&frame.door>.9) shadow(x,212-pos.f,12,50*scale,41*scale);
    if(frame.opacity>.01) group(x,y-hop.f,0,()=>{
      pig(hero.kind,hero,false,idle,look,calm,1-walking+pan);
    },-Math.atan2(hop.b,hop.a),lifting?0:-.13+.36*sin(walking*PI),0,
      scale*squash.a,scale*squash.d*frame.opacity,scale);
    const b=pigBuddyPlacement(frame.buddyPos,pan);
    if(b.scale>.02&&frame.buddyOpacity>.01&&b.y+440*pan<270){
      if(!frame.buddyPos.f) shadow(b.x,0,b.z,39,32);
      group(b.x,b.y-frame.buddyHop.f,b.z,()=>{
        pig(buddy.kind,buddy,true,pigIdle(age,true,calm||!rest),look,calm);
      },-Math.atan2(frame.buddyHop.b,frame.buddyHop.a),.33,0,b.scale*frame.buddySq.a,b.scale*frame.buddySq.d*frame.buddyOpacity,b.scale);
    }
  }
  let cached="";
  function draw(frame){
    t=frame.calm?0:frame.time;
    if(prop!==frame.hero.prop){ prop=frame.hero.prop; propTime=frame.calm?-1:t; }
    const {pan}=frame;
    const camera=pigCamera(pan);
    const world=draw=>group(camera.x,camera.y,0,draw);
    // Only cull a level once its furthest prop is outside the view.
    const above=camera.y<270, below=camera.y>180;
    const stable=pan===0||pan===1;
    const key=[gl.canvas.width,gl.canvas.height,pan].join();
    // Keep depth-tested scenery on its own layer while the camera is at rest.
    // During a pan it rejoins the actors so the cliff and hay occlude correctly.
    if(!stable||cached!==key){
      sky(pan);
      world(()=>{
        cliff();
        if(above) meadow();
        if(below) group(0,-440,0,yard);
      });
      if(stable){
        render();
        backdrop.canvas.width=gl.canvas.width;
        backdrop.canvas.height=gl.canvas.height;
        backdrop.drawImage(gl.canvas,0,0);
        cached=key;
      }else if(cached){
        backdrop.clearRect(0,0,gl.canvas.width,gl.canvas.height);
        cached="";
      }
    }
    group(-16*pan,87*pan,0,()=>{
      cloud(142+sin(t*.15)*16,43,.73);
      cloud(294+sin(t*.12)*10,50,.48);
    });
    world(()=>{
      if(above){
        platform(frame);
        butterfly(136,100,-58,0xf567a4,0);
        butterfly(228,75,-82,0xff9d42,3.5);
      }
      if(below) group(335,-440,0,()=>{
        landing(frame);
        butterfly(87,89,-82,0xff9d42,3.5);
      });
      actors(frame);
    });
    render(pan===1);
  }
  return {draw,dispose};
}

// Browsers can expose WebGL2RenderingContext even with acceleration disabled.
let pigGLAvailable;
function pigSupports3D(){
  if(pigGLAvailable===undefined){
    const probe=document.createElement("canvas");
    probe.width=probe.height=1;
    try{
      const gl=window.WebGL2RenderingContext&&probe.getContext("webgl2",{powerPreference:"low-power"});
      pigGLAvailable=!!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }catch{ pigGLAvailable=false; }
  }
  return pigGLAvailable;
}
