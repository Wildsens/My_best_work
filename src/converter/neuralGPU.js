// Run the four trained convolution hooks as fragment shaders. Use full float
// feature maps so that negative activations are not clipped between layers.
export function gpuPass(layers) {
  const gl = new OffscreenCanvas(1,1).getContext('webgl2', { antialias:false, depth:false });
  if (!gl?.getExtension('EXT_color_buffer_float')) throw new Error('Use CPU');
  function shader(type, source) {
    const s=gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\n'+source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const vertex=shader(gl.VERTEX_SHADER, `
    void main(){
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(p*2.0-1.0,0.,1.);
    }`);
  function program(body) {
    const p=gl.createProgram();
    gl.attachShader(p,vertex);
    gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      precision highp sampler2D;
      uniform sampler2D features;
      uniform sampler2D original;
      out vec4 color;
      ${body}`));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p,'features'),0);
    gl.uniform1i(gl.getUniformLocation(p,'original'),1);
    return p;
  }
  const passes=layers.map(({hook})=>program(`
    vec4 sampleAt(float x, float y) {
      ivec2 p=ivec2(gl_FragCoord.xy)+ivec2(x,y);
      return texelFetch(features,clamp(p,ivec2(0),textureSize(features,0)-1),0);
    }
    #define go_0(x,y) max(sampleAt(x,y),0.0)
    #define go_1(x,y) max(-sampleAt(x,y),0.0)
    ${hook}
    void main() { color=hook(); }`));
  const combine=program(`
    void main() {
      ivec2 xy=ivec2(gl_FragCoord.xy);
      vec4 base=texture(original,gl_FragCoord.xy/(2.0*vec2(textureSize(original,0))));
      float residual=texelFetch(features,xy/2,0)[(xy.y%2)*2+xy.x%2];
      color=vec4(base.rgb+residual,base.a);
    }`);
  const target=gl.TEXTURE_2D;
  const textures=Array.from({length:4},(_,i)=>{
    const t=gl.createTexture();
    gl.bindTexture(target,t);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,i===0 ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,i===0 ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return t;
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer());
  gl.disable(gl.DITHER);
  let previous='';
  return (data,w,h)=>{
    gl.activeTexture(gl.TEXTURE0);
    if (previous!==w+'x'+h) {
      textures.forEach((t,i)=>{
        const f=i===1||i===2, s=i===3?2:1;
        gl.bindTexture(target,t);
        gl.texImage2D(target,0,f ? gl.RGBA32F : gl.RGBA8,w*s,h*s,0,gl.RGBA,f?gl.FLOAT:gl.UNSIGNED_BYTE,null);
      });
      previous=w+'x'+h;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(target,textures[0]);
    gl.texSubImage2D(target,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.activeTexture(gl.TEXTURE0);
    let input=textures[0];
    function draw(p,dest) {
      gl.useProgram(p);
      gl.bindTexture(target,input);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,textures[dest],0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      input=textures[dest];
    }
    gl.viewport(0,0,w,h);
    passes.forEach((p,i)=>draw(p,1+i%2));
    gl.viewport(0,0,w*2,h*2);
    draw(combine,3);
    const out=new Uint8Array(w*h*16);
    gl.readPixels(0,0,w*2,h*2,gl.RGBA,gl.UNSIGNED_BYTE,out);
    if (gl.isContextLost() || gl.getError()!==gl.NO_ERROR) throw new Error('Use CPU');
    return out;
  };
}
