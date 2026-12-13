"use strict";

/* Each look supplies a projection and a fragment shader. Instances carry a
   model matrix, RGB and a material number, batched by mesh in creation order. */
function sceneMeshes(gl,projection,fragment){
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
    ${projection}
    void main(){
      vec3 a=model[0].xyz, b=model[1].xyz, c=model[2].xyz;
      n=normalize(mat3(cross(b,c),cross(c,a),cross(a,b))*normal);
      colour=paint;
      local=vertex;
      point=(model*vec4(vertex,1.)).xyz;
      gl_Position=project(point);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    in vec3 point, local, n;
    flat in vec4 colour;
    out vec4 pixel;
    ${fragment}`);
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
  function sphere(sides,rings,limit,blend=false){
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
    const batch=mesh(v,f,limit);
    batch.blend=blend;
    return batch;
  }
  function block(limit,bevel=.17){
    const v=[],f=[];
    const steps=bevel?[-1,bevel-1,1-bevel,1]:[-1,1], row=steps.length;
    for(let axis=0;axis<3;axis++) for(const s of [-1,1]){
      const start=v.length/6;
      for(const y of steps) for(const x of steps){
        const p=[x,y,s], n=[bevel&&Math.abs(x)===1?x:0,bevel&&Math.abs(y)===1?y:0,s];
        const len=Math.hypot(...n);
        for(let k=0;k<3;k++) if(n[k]) p[k]=n[k]*(1-bevel+bevel/len);
        for(const a of [p,n]) v.push(a[axis],a[(axis+1)%3],a[(axis+2)%3]);
      }
      for(let j=0;j<row-1;j++) for(let i=0;i<row-1;i++){
        const k=start+j*row+i;
        if(s===1) f.push(k,k+1,k+row,k+row,k+1,k+row+1);
        else f.push(k,k+row,k+1,k+row,k+row+1,k+1);
      }
    }
    return mesh(v,f,limit);
  }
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
  function add(batch,col,x,y,z,w,h,d,roll=0,yaw=0,pitch=0,finish=0){
    const m=batch.data,i=batch.count++*20;
    transform(m,i,x,y,z,w,h,d,roll,yaw,pitch);
    m[i+16]=(col>>16)/255;
    m[i+17]=((col>>8)&255)/255;
    m[i+18]=(col&255)/255;
    m[i+19]=finish;
  }
  function render(){
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const b of meshes){
      if(!b.count) continue;
      if(b.blend) gl.enable(gl.BLEND);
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
  return {program,sphere,block,add,group,render,dispose};
}

// Browsers can expose WebGL2RenderingContext even with acceleration disabled.
let sceneGLAvailable;
function sceneSupports3D(){
  if(sceneGLAvailable===undefined){
    const probe=document.createElement("canvas");
    probe.width=probe.height=1;
    try{
      const gl=window.WebGL2RenderingContext&&probe.getContext("webgl2",{powerPreference:"low-power"});
      sceneGLAvailable=!!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }catch{ sceneGLAvailable=false; }
  }
  return sceneGLAvailable;
}
