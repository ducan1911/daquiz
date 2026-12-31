// Decorative geometry stays inside the illustration, away from form controls.
const host = document.querySelector('.hero-illustration, .brand-panel-illustration');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (host && !navigator.connection?.saveData) {
  import('./three-module.js').then(draw).catch(() => { /* Keep the original SVG. */ });
}

function draw(T) {
  if (!host.clientWidth) return;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha:true, antialias:true, powerPreference:'low-power' });
  if (!gl) return;
  const renderer = new T.WebGLRenderer({ canvas, context:gl, alpha:true, antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  host.style.position = 'relative';
  host.append(canvas);
  canvas.style.filter = "drop-shadow(8px 18px 12px #30238b2b)";
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5,5,5,-5,0.1,40);
  camera.position.z = 14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene.add(new T.HemisphereLight(0xfffaff,0xc7c4ff,1.9));
  const light = new T.DirectionalLight(0xfff6eb,2.1);
  light.position.set(-5,8,12);
  light.castShadow = true;
  light.shadow.mapSize.set(1024,1024);
  Object.assign(light.shadow.camera,{left:-6,right:6,top:6,bottom:-6});
  light.shadow.normalBias=0.024;
  scene.add(light);


  const book = new T.Group(), pen = new T.Group(), medallion = new T.Group();
  scene.add(book,pen,medallion);
  function piece(parent,geometry,color,x,y,z) {
    const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:0.43}));
    mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  function tile(parent,w,h,d,r,color,x,y,z,b=0.035) {
    const shape=new T.Shape();
    shape.moveTo(r,0);
    shape.lineTo(w-r,0);shape.quadraticCurveTo(w,0,w,r);
    shape.lineTo(w,h-r);shape.quadraticCurveTo(w,h,w-r,h);
    shape.lineTo(r,h);shape.quadraticCurveTo(0,h,0,h-r);
    shape.lineTo(0,r);shape.quadraticCurveTo(0,0,r,0);
    const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:b,bevelSize:b,bevelSegments:5});
    geo.center();
    return piece(parent,geo,color,x,y,z);
  }
  const violet=0x4439e4,ink=0x212052,mint=0x06bf91,white=0xfffdf6;
  tile(book,4.75,5.95,.31,.42,violet,0,0,0,.14);
  tile(book,4.28,5.45,.27,.26,0xc7c6ef,0,0,.36,.08);
  tile(book,4.31,5.47,.10,.26,white,0,0,.58,.065);
  for(let i=-2;i<=2;i++){
    const x=i*.75;
    piece(book,new T.TorusGeometry(.38,.092,16,48),ink,x,2.64,.49).rotation.y=Math.PI/2;
  }
  tile(book,2.58,.23,.05,.11,ink,-.36,1.82,.696);
  tile(book,1.51,.10,.04,.05,0x9698c9,-.89,1.37,.69,.02);
  function tick(group,x,y,z,color){
    tile(group,.36,.122,.068,.06,color,x-.15,y-.056,z,.018).rotation.z=-.79;
    tile(group,.61,.122,.068,.06,color,x+.12,y+.03,z,.018).rotation.z=.82;
  }
  for(let i=0;i<3;i++){
    const y=.54-i*1.13;
    tile(book,.66,.66,.08,.16,i===1?mint:0xdadbf9,-1.29,y,.74);
    if (i===1) tick(book,-1.29,y,.855,white);
    else tile(book,.46,.46,.024,.088,white,-1.29,y,.813,.012);
    tile(book,2.12,.16,.035,.08,i===1?violet:0x8b8cbd,.62,y+.13,.70,.018);
    tile(book,1.38,.10,.03,.05,0xc8caea,.25,y-.15,.70,.015);
  }
  function shaft(top,bottom,h,color,y,n=32){
    piece(pen,new T.CylinderGeometry(top,bottom,h,n),color,0,y,0);
  }
  shaft(.315,.315,3.5,0xffac19,0,8);
  shaft(.32,0,.83,0xffcb8b,-2.16,8);
  shaft(.116,0,.30,ink,-2.43,8);
  shaft(.34,.34,.36,0x8986dc,1.9);
  shaft(.34,.34,.33,0xff5770,2.24);
  piece(pen,new T.SphereGeometry(.34,32,16),0xff5770,0,2.38,0).scale.y=.52;
  pen.rotation.z=-.62;
  pen.position.set(2.36,.54,2.08);
  const coin=piece(medallion,new T.CylinderGeometry(.81,.81,.26,64),mint,0,0,0);
  coin.rotation.x=Math.PI/2;
  piece(medallion,new T.TorusGeometry(.756,.058,16,64),mint,0,0,.116);
  tick(medallion,0,0,.125,white);
  for(const bar of medallion.children.slice(-2)){
    bar.scale.setScalar(1.54);bar.position.x*=1.54;bar.position.y*=1.54;
  }
  medallion.position.set(-2.79,-1.55,1.9);
  medallion.rotation.set(.12,-.38,.12);
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=i%2?.28:.5;
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  const starMesh=piece(scene,new T.ExtrudeGeometry(star,{depth:.15,bevelThickness:.067,bevelSize:.065,bevelSegments:5}),0xffb318,-3.27,2.55,1);
  const dot=piece(scene,new T.SphereGeometry(.245,32,16),0xff627a,2.9,-2.46,1);
  let mx=0,my=0,px=0,py=0,last=-100,visible=false,frame;
  const resize=()=>{
    if(!host.clientWidth)return;
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    render(0);
    host.classList.add('ready');
  };
  function render(t){
    px+=(mx-px)*.09;py+=(my-py)*.09;
    book.rotation.set(-.24-py*.28,-.32+px*.35,-.20+.02*Math.sin(t));
    book.position.set(-.15,.11*Math.sin(t),0);
    pen.position.y=.57+.16*Math.sin(t+.3)+py*.24;
    pen.rotation.y=.18+px*.18;
    medallion.position.y=-1.55+.14*Math.cos(t);
    starMesh.rotation.set(.1,.32*Math.cos(t),-.22+.18*Math.sin(t));
    dot.position.y=-2.46+.13*Math.sin(t);
    renderer.render(scene,camera);
  }
  new ResizeObserver(resize).observe(host);
  host.addEventListener('pointermove',e=>{
    const b=host.getBoundingClientRect();
    mx=(e.clientX-b.left)/b.width-.5;
    my=.5-(e.clientY-b.top)/b.height;
  });
  host.addEventListener('pointerleave',()=>{mx=my=0});
  function animate(now){
    frame=requestAnimationFrame(animate);
    if(now-last<32)return;
    last=now;render(now/1000);
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(visible&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(animate);
  }
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(host);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  canvas.addEventListener('webglcontextlost',()=>host.classList.remove('ready'));
  resize();
}
