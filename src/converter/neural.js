// Anime4K v3.2 CNN x2 S. Use the same learned matrices on the CPU and GPU.
// Each 3×3 layer maps four channels to four, splitting activations by sign.
export function readNetwork(source) {
  const numbers = text => text.split(',').map(Number);
  const layers = source.split('//!DESC').slice(1, 5).map((part, index) => {
    const bias = numbers(part.match(/result \+= vec4\(([^)]+)\)/)[1]);
    const weights = new Float32Array(9 * 32);
    const matches = [...part.matchAll(/mat4\(([^)]+)\) \* go_(\d)\(([^)]+)\)/g)];
    if (matches.length !== (index ? 18 : 9)) throw new Error('Incomplete AI model.');
    for (const [, matrix, sign, coords] of matches) {
      const [x,y] = numbers(coords);
      weights.set(numbers(matrix), ((y+1)*3 + x+1)*32 + Number(sign)*16);
    }
    return { weights, bias, hook: part.slice(part.indexOf('vec4 hook()')) };
  });
  if (layers.length !== 4) throw new Error('Incomplete AI model.');
  return layers;
}

export function cpuPass(layers, rgba, w, h) {
  let a = Float32Array.from(rgba, n => n / 255);
  let b = new Float32Array(a.length);
  for (const { bias, weights } of layers) {
    for (let y=0, i=0; y<h; y++) for (let x=0; x<w; x++, i+=4) {
      let r=bias[0], g=bias[1], blue=bias[2], d=bias[3], k=0;
      for (let dy=-1; dy<=1; dy++) {
        const row = Math.min(h-1, Math.max(0,y+dy))*w;
        for (let dx=-1; dx<=1; dx++, k+=32) {
          const offset = (row + Math.min(w-1,Math.max(0,x+dx)))*4;
          for (let c=0; c<4; c++) {
            const v = a[offset+c], base = k + c*4 + (v<0 ? 16 : 0), t=Math.abs(v);
            r+=t*weights[base]; g+=t*weights[base+1];
            blue+=t*weights[base+2]; d+=t*weights[base+3];
          }
        }
      }
      b[i]=r; b[i+1]=g; b[i+2]=blue; b[i+3]=d;
    }
    [a,b]=[b,a];
  }
  // Pixel shuffle adds a predicted luminance residual to each interpolated
  // subpixel. Preserve the interpolated alpha, including fully transparent edges.
  const out = new Uint8ClampedArray(w*h*16);
  for (let y=0, j=0; y<h*2; y++) for (let x=0; x<w*2; x++, j+=4) {
    const xx=x>>1, yy=y>>1;
    const nx=Math.max(0,Math.min(w-1,xx+(x%2 ? 1 : -1)));
    const ny=Math.max(0,Math.min(h-1,yy+(y%2 ? 1 : -1)));
    const p=(yy*w+xx)*4, q=(yy*w+nx)*4, shift=(ny-yy)*w*4;
    const delta = a[p+(y%2)*2+x%2]*255;
    for (let c=0; c<4; c++) {
      const base=(9*rgba[p+c]+3*rgba[q+c]+3*rgba[p+shift+c]+rgba[q+shift+c])/16;
      out[j+c]=base+(c===3 ? 0 : delta);
    }
  }
  return out;
}

// The overlap covers four convolutions per pass, plus interpolation. Only the
// center of each tile enters the final output, including at non-even sizes.
export function enhance(pass, rgba, width, height, scale, onProgress) {
  const tile = scale === 2 ? 512 : 256;
  const factor = scale === 2 ? 2 : 4;
  const out = new Uint8ClampedArray(width * height * scale * scale * 4);
  let done=0;
  for (let y=0; y<height; y+=tile) for (let x=0; x<width; x+=tile) {
    const left=Math.max(x-8,0), top=Math.max(y-8,0);
    const tw=Math.min(width-x,tile), th=Math.min(height-y,tile);
    const w=Math.min(width,x+tw+8)-left, h=Math.min(height,y+th+8)-top;
    const pixels=new Uint8ClampedArray(w*h*4);
    for (let row=0; row<h; row++) {
      const base=((top+row)*width+left)*4;
      pixels.set(rgba.subarray(base,base+w*4),row*w*4);
    }
    let data=pass(pixels,w,h);
    if (factor===4) data=pass(data,w*2,h*2);
    for (let row=0; row<th*scale; row++) {
      const start=((y*scale+row)*width+x)*scale*4;
      const srcY=(y-top)*factor;
      if (scale===factor) {
        const i=((srcY+row)*w+x-left)*factor*4;
        out.set(data.subarray(i,i+tw*scale*4),start);
      } else {
        // Exact 4:3 area reduction after two neural passes.
        const sy=srcY+Math.floor(row*4/3), fy=(row%3+1)/4, stride=w*16;
        for (let col=0; col<tw*3; col++) {
          const sx=(x-left)*4+Math.floor(col*4/3), fx=(col%3+1)/4;
          for (let c=0; c<4; c++) {
            const i=sy*stride+sx*4+c;
            out[start+col*4+c]=(1-fy)*((1-fx)*data[i]+fx*data[i+4])
              +fy*((1-fx)*data[i+stride]+fx*data[i+stride+4]);
          }
        }
      }
    }
    done+=tw*th;
    onProgress?.(done/(width*height));
  }
  return out;
}
