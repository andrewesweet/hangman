"use strict";

/* A 3:1 goal with the keeper just over half as tall as the crossbar. */
const ARCADE_GOAL={halfWidth:12.5,height:8.3,depth:4.5};

/* Keep the pitch's left and right. Turn in from the touchline near either
   end so the keeper, goal mouth and last pass fit in the same shot. */
function arcadeCamera([x,y,z],secondsToGoal=Infinity,arsenalScored=false){
  const nearGoal=Math.max(0,Math.abs(x-52.5)-34);
  // Hold the whole mouth below the banner as the ball goes to either post.
  const pan=nearGoal*.7;
  // Turn during the last pass so even a long shot starts with both posts in view.
  const aim=secondsToGoal>0?Math.max(0,Math.min(1,2-secondsToGoal)):0;
  const maxTurn=1.05, turn=Math.max(-maxTurn,Math.min(maxTurn,(52.5-x)*.02));
  return {
    x:Math.max(6,Math.min(99,x)),
    y:Math.max(10,Math.min(59,y+Math.max(-pan,Math.min(pan,34-y)))),
    turn:turn+((arsenalScored?maxTurn:-maxTurn)-turn)*aim,
    lift:Math.max(z*.45+.47*nearGoal,5*aim)
  };
}

function arcadeStadium(gl){
  const {program,block,sphere,group,add,render,dispose}=sceneMeshes(gl,`
    uniform vec4 camera;
    uniform float aspect;
    vec4 project(vec3 p){
      vec2 ground=p.xz-camera.xy;
      vec2 forward=vec2(sin(camera.z),cos(camera.z));
      float across=dot(ground,vec2(forward.y,-forward.x));
      float along=dot(ground,forward), up=p.y-camera.w;
      float depth=34.-.84*along-.54*up;
      // The oversized ball stays readable even behind a defender or post.
      float clip=(paint.a==6. ? .51 : 1.01)*depth-2.;
      return vec4(2.15*across/aspect,2.15*(.84*up-.54*along)-.28*depth,clip,depth);
    }`,`
    float boxLine(vec2 p,vec2 size){
      vec2 d=abs(p)-size;
      return abs(max(d.x,d.y));
    }
    vec3 grass(vec2 p){
      vec2 q=abs(p-vec2(52.5,34.));
      vec2 end=vec2(52.5-q.x,q.y);
      float stripe=mod(floor(p.x/7.5),2.);
      vec3 turf=mix(vec3(.025,.57,.36),vec3(.045,.66,.42),stripe);
      turf*=1.-.38*smoothstep(26.,39.,q.y);
      float line=min(q.x,abs(length(q)-9.15));
      line=min(line,boxLine(q,vec2(52.5,34.)));
      line=min(line,boxLine(end,vec2(16.5,20.16)));
      line=min(line,boxLine(end,vec2(5.5,${ARCADE_GOAL.halfWidth+5.5})));
      float spot=length(end-vec2(11.,0.));
      if(end.x>16.5) line=min(line,abs(spot-9.15));
      line=min(line,min(spot,length(q))-.32);
      if(end.x<0.||q.y>34.) turf=vec3(.035,.31,.27);
      float aa=max(.04,fwidth(line)*.6);
      return mix(turf,vec3(.86,1.,.93),1.-smoothstep(.15-aa,.15+aa,line));
    }
    vec3 stands(float x,float y){
      vec3 pink=vec3(1.,.12,.53), blue=vec3(.16,.74,1.);
      vec3 team=mix(pink,blue,mod(floor(x/16.),2.));
      if(y<2.2){
        float arrow=fract((x-abs(y-1.1))*.38);
        return team*(arrow<.42?1.:.53)+.15;
      }
      vec2 row=vec2(x*.94,y*.77);
      row.x+=.5*floor(row.y);
      float fan=fract(sin(dot(floor(row),vec2(9.37,13.17)))*421.13);
      float dotSize=length(fract(row)-.5);
      vec3 seats=vec3(.085,.03,.19)+mix(pink,blue,fan)*(.15+.85*fan)*(1.-smoothstep(.18,.46,dotSize));
      float rail=min(abs(y-2.35),abs(y-9.));
      vec2 lamp=vec2(mod(x,17.)-8.5,y-12.);
      float glow=length(lamp*vec2(.6,1.));
      seats+=team*(1.1/(1.+rail*rail*9.)+1.5/(1.+glow*glow));
      if(abs(lamp.x)<3.&&abs(lamp.y)<1.&&length(fract(lamp)-.5)<.44) return vec3(1.);
      return seats;
    }
    void main(){
      int material=int(colour.a);
      vec3 base=colour.rgb;
      if(material==1) base=grass(point.xz);
      if(material==2) base=stands(point.x+point.z,point.y);
      if(material==3){
        float r=length(local.xz);
        pixel=vec4(base,.6*(1.-smoothstep(.3,1.,r)));
        return;
      }
      if(material==4 && length(local.xz)<.83) discard;
      if(material==6){
        vec3 p=abs(normalize(local));
        if(max(p.x,max(p.y,p.z))>.93 || p.x+p.y+p.z>1.63) base=vec3(.07,.04,.16);
      }
      if(material==0 || material==6){
        vec3 N=normalize(n);
        float light=dot(N,normalize(vec3(-.45,.84,.52)));
        base*=mix(vec3(.58,.53,.7),vec3(1.12,1.09,1.05),smoothstep(-.65,.85,light));
        base+=vec3(.14,.11,.19)*smoothstep(.25,.95,-N.z);
      }
      pixel=vec4(base,1.);
    }`);
  const camera=gl.getUniformLocation(program,"camera"), aspect=gl.getUniformLocation(program,"aspect");
  const cubes=block(440), flat=block(160,0), balls=sphere(16,10,10), shadows=sphere(16,4,24,true);
  const {sin,cos,abs,PI,min}=Math, white=0xffffff, ink=0x170f32, gold=0xffe536;
  const sides=[-1,1];
  const box=(...args)=>add(cubes,...args);
  const ball=(colour,x,y,z,r)=>add(balls,colour,x,y,z,r,r,r);
  const bar=(colour,x,y,z,w,h,d,roll=0)=>add(flat,colour,x,y,z,w,h,d,roll,0,0,5);
  function shadow(x,z,r){
    add(shadows,0x031632,x,.035,z,r,.025,r*.83,0,0,0,3);
  }
  function ground(ripple,conceded){
    add(flat,0,52.5,-.5,34,65,.5,52,0,0,0,1);
    add(flat,0,52.5,16,-6,65,16,1,0,0,0,2);
    for(const s of sides){
      const x=52.5+s*52.5;
      add(flat,0,x+s*7,16,34,1,16,41,0,0,0,2);
      const {halfWidth:w,height:h,depth:d}=ARCADE_GOAL, back=x+s*(d+(s===conceded?ripple:0));
      const net=0xacf3fa;
      for(const z of [34-w,34+w]){
        bar(white,x,h/2,z,.19,h/2,.19);
        bar(net,(x+back)/2,h,z,abs(back-x)/2,.09,.09);
        bar(net,back,h/2,z,.09,h/2,.09);
      }
      bar(white,x,h,34,.19,.19,w+.19);
      for(let i=-7;i<=7;i++){
        const z=34+w*i/8;
        bar(net,back,h/2,z,.055,h/2,.055);
        if(i%2===0) bar(net,(x+back)/2,h,z,abs(back-x)/2,.055,.055);
      }
      for(let i=1;i<=6;i++) bar(net,back,h*i/6,34,.055,.055,w);
      for(const z of [0,68]){
        bar(white,x,1.65,z,.085,1.65,.085);
        bar(gold,x+.68*s,2.9,z,.72,.46,.1);
      }
    }
  }

  const faces=[0xffbb80,0x9d5037,0xffd19d,0xcf794b,0x703c2c];
  const hair=[0x261531,0x54272a,0xffbf40,0x21132b,0x361b23];
  function player(a,owns){
    const {x,y:z,dir,pose,i,phase,speed}=a;
    const red=a.team==="ars", id=i+(red?2:0);
    const skin=faces[id%5], cut=hair[(id*3)%5];
    const shirt=i?(red?0xff183c:0x53cfff):(red?0xffca19:0xff438c);
    const socks=i&&red?white:shirt;
    const stride=sin(phase)*min(1,speed/4);
    const cheer=a.fx?.kind==="celebrate" && pose.hop>0;
    const tilt=-pose.rot*PI/180;
    shadow(x,z,1.8);
    function body(){
      box(shirt,0,2.12,0,.77,.79,.54);
      box(i?white:ink,0,1.32,0,.72,.35,.53);
      box(white,0,2.84,.25,.42,.09,.34);
      for(const s of sides){
        group(s*.36,1.15,0,()=>{
          box(socks,0,-.5,0,.255,.49,.28);
          box(ink,0,-.98,.13,.31,.2,.48);
        },0,0,pose.legAngle?-pose.legAngle(-s):stride*s*.76);
        group(s*.89,2.58,0,()=>{
          box(red&&i?white:shirt,0,-.22,0,.26,.4,.34);
          box(i?skin:white,0,-.76,0,.245,.32,.26);
        },s*(cheer?2.3:.2),0,-stride*s*.64);
      }
      box(skin,0,3.6,0,.9,.81,.84);
      box(cut,0,4.24,-.06,.98,.36,.94);
      box(cut,0,3.71,-.66,.91,.53,.27);
      if(id%3===0) box(cut,.24,4.58,0,.62,.22,.69,-.23);
      for(const s of sides) box(ink,.4*s,3.58,.84,.105,.17,.055);
    }
    if(a.fx?.kind==="bicycle"){
      // Turn away from goal and tip back, keeping the raised boot on the cross.
      group(x,.55+.42*pose.hop,z,()=>group(0,-.55,0,body),
        0,dir*(.85-pose.hop),-abs(tilt));
    }else group(x,.32*pose.hop,z,body,tilt,dir*.85);
    if(owns){
      add(balls,gold,x,.085,z,2,.055,2,0,0,0,4);
      for(const s of sides) bar(gold,x+s*.33,5.84,z,.48,.2,.16,s*.66);
    }
  }
  function football([x,z,height],owner){
    if(owner) z+=.85;
    shadow(x,z,1.1);
    add(balls,white,x,height+1,z,1.04,1.04,1.04,-x,z,.3,6);
  }
  function burst(arsenal,q){
    const x=arsenal?0:105, colours=[white,gold,arsenal?0xff2864:0x45dfff];
    for(let i=0;i<72;i++){
      const speed=5+i%11, a=i*2.4, h=2+q*(14+i%7)-15*q*q;
      if(h>0) bar(colours[i%3],
        x+(arsenal?1:-1)*speed*q,h,34+sin(a)*q*2.5*ARCADE_GOAL.halfWidth,.18,.46,.14,a+q*9);
    }
  }
  const canvas=gl.canvas;
  let view=null, settled=null;
  function draw(scene,b,owner,t,dt,ballAt){
    const dpr=min(devicePixelRatio,2);
    const w=Math.round(canvas.clientWidth*dpr), h=Math.round(canvas.clientHeight*dpr);
    if(!w||!h) return;
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w; canvas.height=h;
      settled=null;
    }
    // Reduced motion skips each move to its end. Only a new script or
    // canvas size can change that frame.
    if(scene.reduced && settled===scene.busyUntil) return;
    settled=scene.reduced?scene.busyUntil:null;
    const arsenalScored=scene.conceded===scene.city;
    const target=arcadeCamera(b,scene.netHit-t,arsenalScored);
    if(!view||scene.reduced) view=target;
    else for(const key in view) view[key]+=(target[key]-view[key])*(1-Math.exp(-9*dt));
    const q=scene.reduced?-1:t-scene.netHit;
    const kick=q>=0&&q<.4 ? .6*Math.exp(-q*8):0;
    gl.uniform4f(camera,view.x+kick*sin(q*55),view.y,view.turn,view.lift+kick*cos(q*50));
    gl.uniform1f(aspect,w/h);
    ground(kick,arsenalScored?-1:1);
    for(const a of scene.actors) player(a,a===owner);
    if(!scene.reduced && !owner){
      for(let i=1;i<=7;i++){
        const [x,z,height]=ballAt(t-i*.022);
        ball(i<4?gold:0xff5b72,x,height+.87,z,.72-i*.09);
      }
    }
    football(b,owner);
    if(q>=0&&q<1.6) burst(arsenalScored,q);
    render();
  }
  return {canvas,draw,dispose};
}
