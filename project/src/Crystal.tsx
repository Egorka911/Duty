import React, { useEffect, useRef } from "react";
// Two linked tori and satellite beads. Shared indexed UV mesh, orthographic camera.
const vert = `
attribute vec2 angle;
uniform vec3 view;
uniform float object;
varying vec3 N,P;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 float u=angle.x,v=angle.y;
 vec3 e=vec3(cos(u),sin(u),0.);
 vec3 n=e*cos(v)+vec3(0.,0.,sin(v));
 vec3 p;
 if(object<1.5){
   float side=object*2.-1.;
   p=.81*e+.286*n;
   p.yz=rot(side*.7854)*p.yz;n.yz=rot(side*.7854)*n.yz;
   p.x+=side*.51;
 }else{
   p=object<2.5?vec3(-1.29,.94,.06)+.16*n:vec3(1.34,-.88,.2)+.113*n;
   p.y+=.08*sin(view.z*1.6+object*3.);
 }
 p.yz=rot(view.x)*p.yz; n.yz=rot(view.x)*n.yz;
 p.xz=rot(view.y)*p.xz; n.xz=rot(view.y)*n.xz;
 p.xy=rot(.36)*p.xy;n.xy=rot(.36)*n.xy;
 P=p;N=n;gl_Position=vec4(p.x/1.94,p.y/1.40,-p.z*.37,1.);
}`;
const frag = `
precision highp float;
varying vec3 N,P;
uniform float object;
uniform vec3 view;
float strip(float x,float w){return exp(-x*x/w);}
void main(){
 vec3 n=normalize(N);
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 float a=.12*sin(view.z*.8);
 float h=dot(r,vec3(-.32,.93,.12))+.12*P.x+a;
 float fres=pow(1.-abs(n.z),2.);
 float k=.5+.5*cos(h*4.8+r.x*2.+P.y*1.6);
 vec3 ice=vec3(.32,.93,1.),cobalt=vec3(.028,.22,.92),violet=vec3(.48,.27,.99);
 float band=.5+.5*sin(r.x*2.7 + r.y*1.3 + P.x*2.-view.z*.39);
 vec3 pigment=mix(cobalt,violet,band*(object==1.?1.:.55));
 vec3 col=mix(pigment,ice,k*.73);
 col=mix(col,vec3(.86,.95,1.),.58*strip(h-.34,.13)+.26*strip(h+.68,.04));
 col*=.76+.24*smoothstep(-1.,.55,n.y);
 col+=vec3(.14,.28,.46)*strip(h+.89,.022);
 col+=vec3(.84,.9,1.)*(strip(h-.72,.007)*.88+strip(h-.55,.001)*.5+strip(h+.43,.003)*.54);
 col+=vec3(.94,.64,.87)*strip(r.x+.7,.029)*smoothstep(.0,.8,r.z)*.65;
 col+=vec3(.4,.8,1.)*strip(abs(n.z)-.39,.008)*.6;
 col=mix(col,vec3(.08,.27,.86),fres*.73);
 col+=vec3(.8,.86,1.)*pow(1.-abs(n.z),8.);
 gl_FragColor=vec4(col,1.);
}`;
function setup(c: HTMLCanvasElement) {
  const gl = c.getContext("webgl", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const A = 48,
    B = 24,
    coords = [],
    indices = [];
  for (let a = 0; a <= A; a++)
    for (let b = 0; b <= B; b++) {
      coords.push((2 * Math.PI * a) / A, (2 * Math.PI * b) / B);
      if (a < A && b < B) {
        const i = a * (B + 1) + b,
          j = i + B + 1;
        indices.push(i, j, i + 1, i + 1, j, j + 1);
      }
    }
  const ringCount = indices.length;
  for (let a = 0; a < A; a += 3)
    for (let b = 0; b < B; b += 2) {
      const l = a * (B + 1) + b,
        r = l + 3 * (B + 1);
      indices.push(l, r, l + 2, l + 2, r, r + 2);
    }
  const v = gl.createBuffer(),
    i = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, v);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(coords), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i);
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(indices),
    gl.STATIC_DRAW,
  );
  const slot = gl.getAttribLocation(program, "angle");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
  const camera = gl.getUniformLocation(program, "view"),
    piece = gl.getUniformLocation(program, "object");
  gl.enable(gl.DEPTH_TEST);
  return {
    paint(x: number, y: number, t: number) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(camera, x, y, t);
      for (let j = 0; j < 4; j++) {
        gl.uniform1f(piece, j);
        gl.drawElements(
          gl.TRIANGLES,
          j < 2 ? ringCount : indices.length - ringCount,
          gl.UNSIGNED_SHORT,
          j < 2 ? 0 : ringCount * 2,
        );
      }
    },
    dispose() {
      gl.deleteBuffer(v);
      gl.deleteBuffer(i);
      gl.deleteProgram(program);
    },
  };
}
export function Crystal() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      host = canvas.parentElement!,
      reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let scene = setup(canvas),
      x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      last = 0,
      frame = 0,
      visible = true,
      start = 0,
      px = 0,
      py = 0,
      drag = false;
    host.classList.toggle("simple", !scene);
    function draw(now: number) {
      frame = 0;
      if (!visible || document.hidden) return;
      if (now - last >= (drag ? 14 : 32) || reduce.matches) {
        last = now;
        const t = reduce.matches ? 0 : now / 1000;
        if (!drag) {
          tx *= 0.954;
          ty *= 0.954;
        }
        x += (tx - x) * 0.24;
        y += (ty - y) * 0.24;
        if (scene)
          scene.paint(
            x + 0.19 * Math.sin(t * 0.87),
            y + 0.32 * Math.sin(t * 0.71 + 0.4),
            t,
          );
        else
          host.style.setProperty("--turn", y * 52 + 12 * Math.sin(t) + "deg");
      }
      if (!reduce.matches) frame = requestAnimationFrame(draw);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      refresh();
    });
    io.observe(host);
    function down(e: PointerEvent) {
      if (reduce.matches) return;
      start = performance.now();
      drag = true;
      px = e.clientX;
      py = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (!drag) return;
      ty += (e.clientX - px) * 0.032;
      tx += (e.clientY - py) * 0.032;
      px = e.clientX;
      py = e.clientY;
    }
    function up() {
      if (drag && performance.now() - start < 180) ty += 2.35;
      drag = false;
    }
    function lost(e: Event) {
      e.preventDefault();
      scene = null;
      host.classList.add("simple");
    }
    function restore() {
      scene = setup(canvas);
      host.classList.toggle("simple", !scene);
      refresh();
    }
    canvas.onpointerdown = down;
    canvas.onpointermove = move;
    canvas.onlostpointercapture = up;
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restore);
    document.addEventListener("visibilitychange", refresh);
    reduce.addEventListener("change", refresh);
    refresh();
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      scene?.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restore);
      document.removeEventListener("visibilitychange", refresh);
      reduce.removeEventListener("change", refresh);
    };
  }, []);
  return (
    <div className="crystal" aria-hidden="true">
      <div className="chain">
        <i />
        <i />
      </div>
      <canvas ref={ref} width={410} height={296} />
    </div>
  );
}
