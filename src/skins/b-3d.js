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
    out vec4 pixel;
    void main(){
      vec3 N=normalize(n);
      vec3 base=colour.rgb;
      int finish=int(colour.a);
      if(finish==1 || finish==2){
        // The blaze narrows between the eyes and widens again at the muzzle.
        float side=finish==1 ? -local.x : local.x;
        float marking=length((vec2(side,local.y)-vec2(.66,.61))*vec2(1.88,1.16));
        vec3 fur=finish==1 ? vec3(.39,.42,.49) : vec3(.46,.26,.16);
        base=mix(base,fur,1.-smoothstep(.98,1.02,marking+.028*sin(16.*local.y)));
        if(finish==1) base=mix(base,vec3(1.),1.-smoothstep(.06,.16,abs(local.x)));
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
      vec3 shade=mix(vec3(.76,.68,.75),vec3(1.07,1.045,1.),light);
      vec3 lit=base*shade+vec3(.055,.018,.035)*(1.-light);
      lit+=vec3(1.,.82,.62)*(rim*.14+smoothstep(.91,1.,sun)*.045);
      if(finish==5) lit=base;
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
  const large=sphere(28,18,96), small=sphere(10,7,1024), cube=block(), shade=sphere(16,6,100);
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
    const batch=finish===4?shade:Math.max(w,h,d)>=12?large:small;
    add(batch,col,x,y,z,w,h,d,roll,yaw,pitch,finish);
  }
  function box(col,x,y,z,w,h,d,roll=0,yaw=0,pitch=0,finish=0){
    add(cube,col,x,y,z,w,h,d,roll,yaw,pitch,finish);
  }
  function shadow(x,y,z,w,d){
    ball(0x4e3041,x,y+.25,z,w,.2,d,0,0,0,4);
  }
  function render(){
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

