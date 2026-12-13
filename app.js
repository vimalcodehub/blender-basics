const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* Theme (dark mode) */
const root=document.documentElement;let saved=null;try{saved=localStorage.getItem('theme')}catch(e){}
root.dataset.theme=saved||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
const tb=$('#theme');function paint(){const d=root.dataset.theme==='dark';tb.innerHTML='<span aria-hidden="true">'+(d?'☀':'☾')+'</span><span class="tl"> '+(d?'Light':'Dark')+'</span>';tb.setAttribute('aria-label','Dark mode');tb.setAttribute('aria-pressed',d)}
paint();tb.onclick=()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('theme',root.dataset.theme)}catch(e){}paint();document.dispatchEvent(new Event('themechange'))};

/* Mobile menu (Escape closes it) */
const mb=$('#menu'),nv=$('#nav');
mb.onclick=()=>{const o=nv.classList.toggle('open');mb.setAttribute('aria-expanded',o)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&nv.classList.contains('open')){nv.classList.remove('open');mb.setAttribute('aria-expanded','false');mb.focus()}});

/* Tutorial progress, saved in the browser */
const progress={
  all(){try{return JSON.parse(localStorage.getItem('done')||'{}')}catch(e){return{}}},
  mark(k){const d=this.all();d[k]=1;try{localStorage.setItem('done',JSON.stringify(d))}catch(e){}}
};
const done=progress.all();
$$('[data-tut]').forEach(card=>{if(!done[card.dataset.tut])return;
  const b=document.createElement('span');b.className='badge';b.textContent='✓ Done';card.appendChild(b);
  const a=$('a.btn',card);if(a)a.textContent='Review'});

/* Shared 3D donut, used by the home page hero and the practice tools.
   Icing: a shell over the top half of the tube, slightly bigger than the dough, with a wavy drip edge.
   Built from the same torus formula, so it never cuts through the dough. */
function icingGeo(R,rad,U,V){const pos=[],idx=[];
  for(let i=0;i<=U;i++){const u=i/U*Math.PI*2,t0=.5-.55*Math.pow(Math.max(0,Math.sin(u*5+.6)),3)-.08*Math.sin(u*11+1.3),t1=Math.PI-.55+.06*Math.sin(u*7);
    for(let j=0;j<=V;j++){const t=t0+(t1-t0)*j/V;pos.push((R+rad*Math.cos(t))*Math.cos(u),(R+rad*Math.cos(t))*Math.sin(u),rad*Math.sin(t))}}
  for(let i=0;i<U;i++)for(let j=0;j<V;j++){const a=i*(V+1)+j,b=a+V+1;idx.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
/* Smoothness levels: more segments = a smoother surface, like subdivision */
const LV=[[6,10],[12,24],[32,80],[48,128]];
function makeDonut(doughCol=0xe8590c,icingCol=0xfff1e6,lv=2){
  const dough=new THREE.MeshStandardMaterial({color:doughCol,roughness:.35}),icing=new THREE.MeshStandardMaterial({color:icingCol,roughness:.55,side:THREE.DoubleSide});
  const m=new THREE.Mesh(new THREE.BufferGeometry(),dough),ic=new THREE.Mesh(new THREE.BufferGeometry(),icing);m.add(ic);
  function build(l){const[a,b]=LV[l];m.geometry.dispose();ic.geometry.dispose();
    m.geometry=new THREE.TorusGeometry(1.2,.55,a,b);ic.geometry=icingGeo(1.2,.585,Math.max(b,48),Math.max(a,16));
    dough.flatShading=icing.flatShading=l<2;dough.needsUpdate=icing.needsUpdate=true}
  build(lv);return{m,ic,dough,icing,build}}
/* A Blender-style 3D Viewport: grey background, floor grid, red X and green Y axis lines.
   Renders only while it is on screen, and calls each tick(dt, now) function every frame. */
function blenderView(box){
  const r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.setClearColor(0x3d3d3d);box.prepend(r.domElement);
  const s=new THREE.Scene(),c=new THREE.PerspectiveCamera(38,16/10,.1,100);c.position.set(6.4,4.8,7.4);c.lookAt(0,.6,0);
  s.add(new THREE.AmbientLight(0xffffff,.55));const l=new THREE.DirectionalLight(0xffffff,.85);l.position.set(4,8,5);s.add(l);
  s.add(new THREE.GridHelper(40,40,0x525252,0x4a4a4a));
  const line=(col,a,b)=>s.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a),new THREE.Vector3(...b)]),new THREE.LineBasicMaterial({color:col})));
  line(0xc8454e,[-20,.003,0],[20,.003,0]);line(0x6fa33a,[0,.003,-20],[0,.003,20]);   /* Blender's X (red) and Y (green) axes */
  function fit(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;r.setSize(w,h,false);c.aspect=w/h;c.updateProjectionMatrix()}
  fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(box);else addEventListener('resize',fit);
  let seen=true,last=performance.now();const ticks=[];
  if(window.IntersectionObserver)new IntersectionObserver(e=>{seen=e[0].isIntersecting}).observe(box);
  (function loop(now){requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;
    if(!seen||document.hidden)return;ticks.forEach(f=>f(dt,now));r.render(s,c)})(last);
  return{scene:s,camera:c,tick:f=>ticks.push(f),line}}
/* Blender's orange selection outline: a slightly fatter torus drawn inside-out behind the donut */
function selectOutline(){return new THREE.Mesh(new THREE.TorusGeometry(1.2,.64,24,72),new THREE.MeshBasicMaterial({color:0xffa53a,side:THREE.BackSide}))}

/* Run heavy 3D set-up just after the page has loaded and painted, so the text appears first */
const afterLoad=fn=>{const go=()=>setTimeout(()=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:800}):fn(),0);if(document.readyState==='complete')go();else addEventListener('load',go)};

/* Three.js hero: a Blender-style donut with viewer controls. Drag to rotate, click to flip it like a coin. */
const box=$('#three');
if(box){if(window.THREE)afterLoad(()=>{
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true});r.setPixelRatio(Math.min(devicePixelRatio,2));
  box.textContent='';box.appendChild(r.domElement);r.domElement.style.touchAction='pan-y';r.domElement.style.cursor='grab';
  box.tabIndex=0;box.setAttribute('role','button');box.setAttribute('aria-label','3D donut. Drag to rotate. Click, or press Enter, to flip it like a coin.');
  const s=new THREE.Scene(),c=new THREE.PerspectiveCamera(45,1,.1,100);c.position.z=5;
  /* pivot = the coin flip; m = the donut's own tumbling rotation */
  const D=makeDonut(),{m,dough,icing}=D,build=D.build,pivot=new THREE.Group();
  pivot.add(m);s.add(pivot);m.rotation.x=-.7;
  s.add(new THREE.AmbientLight(0xffffff,.6));const l=new THREE.DirectionalLight(0xffffff,.9);l.position.set(3,4,5);s.add(l);
  /* Keep the canvas sharp and undistorted when the box changes size */
  function fit(){const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;r.setSize(w,h,false);c.aspect=w/h;c.updateProjectionMatrix()}
  fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(box);else addEventListener('resize',fit);
  const wire=$('#wire'),subd=$('#subd'),spin=$('#spin');
  if(spin&&reduce)spin.checked=false;
  if(wire)wire.onchange=()=>{dough.wireframe=icing.wireframe=wire.checked};
  if(subd)subd.oninput=()=>{$('#subdv').textContent=subd.value;build(+subd.value)};
  build(subd?+subd.value:2);
  /* Coin flip in place: the donut flips end over end without moving, starts fast, and its momentum
     fades away smoothly until it stops flat, icing side up. Click again while it spins to flick it again. */
  const TAU=Math.PI*2,TURNS=reduce?1:5,BASE=reduce?1500:4200;   /* BASE = how long a fresh flick takes to stop (ms) */
  const coin={on:false,t0:0,from:0,delta:0,dur:BASE};
  const pos=t=>1-Math.pow(1-t,3);                                /* ease-out: speed falls gradually to zero */
  function angleAt(now){const t=Math.min(1,(now-coin.t0)/coin.dur);return coin.from+coin.delta*pos(t)}
  function speedAt(now){const t=Math.min(1,(now-coin.t0)/coin.dur);return 3*coin.delta*Math.pow(1-t,2)/coin.dur}
  function flip(){const now=performance.now(),cur=coin.on?angleAt(now):0,v=coin.on?speedAt(now):0;
    const end=Math.ceil((cur+TAU*TURNS)/TAU)*TAU;                  /* always stop on a whole turn, so it lands flat */
    coin.from=cur;coin.delta=end-cur;coin.t0=now;
    coin.dur=3*coin.delta/Math.max(v,3*coin.delta/BASE);           /* a new flick never makes it suddenly slower */
    coin.on=true}
  /* Drag to rotate; a short press without moving counts as a click */
  let drag=false,moved=0,px=0,py=0;
  r.domElement.onpointerdown=e=>{drag=true;moved=0;px=e.clientX;py=e.clientY;r.domElement.style.cursor='grabbing'};
  addEventListener('pointerup',()=>{if(drag&&moved<6)flip();drag=false;r.domElement.style.cursor='grab'});
  addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-px,dy=e.clientY-py;moved+=Math.abs(dx)+Math.abs(dy);
    if(moved>=6){m.rotation.y+=dx*.01;m.rotation.x+=dy*.01}px=e.clientX;py=e.clientY});
  box.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip()}});
  (function a(now){requestAnimationFrame(a);
    if(!drag&&!coin.on&&(spin?spin.checked:!reduce)){m.rotation.y+=.008;m.rotation.x+=.004}
    if(coin.on){pivot.rotation.x=-angleAt(now);
      if(now-coin.t0>=coin.dur){coin.on=false;pivot.rotation.x=0}}
    r.render(s,c)})(performance.now());
});else box.textContent='The 3D preview could not load (three.min.js is missing from the site folder).'}

/* Clickable infographic: the 3D animation pipeline */
const fl=$('#flow');if(fl){const d={
  'Model':'Build shapes from vertices, edges and faces in Edit Mode. Covered in Tutorial 2.',
  'Materials':'Give surfaces colour, shine and texture in the Shading workspace, so the dough looks like dough and the icing looks like icing.',
  'Rig':'Add an armature (bones) so a character can bend and pose. Not covered in these beginner tutorials.',
  'Animate':'Set keyframes on the Timeline; Blender fills in the motion between them. Covered in Tutorial 3.',
  'Light & camera':'Place lights to set the mood and a camera to frame the shot. The camera decides what the final video shows.',
  'Render':'Choose Eevee (fast, real-time) or Cycles (slower, realistic) and export a video. Covered in Tutorial 3.'};
Object.keys(d).forEach((k,i)=>{const b=document.createElement('button');b.textContent=(i+1)+'. '+k;b.setAttribute('aria-pressed','false');b.onclick=()=>{$$('button',fl).forEach(x=>x.setAttribute('aria-pressed','false'));b.setAttribute('aria-pressed','true');$('#flowinfo').textContent=d[k]};fl.appendChild(b)})}

/* Multiple-choice helper */
function mcq(host,q,cb){host.innerHTML='';const p=document.createElement('p');p.innerHTML='<b></b>';p.firstChild.textContent=q.q;host.appendChild(p);let pick=-1;
const bs=q.o.map((t,i)=>{const b=document.createElement('button');b.className='opt';b.textContent=t;b.setAttribute('aria-pressed','false');b.onclick=()=>{pick=i;bs.forEach((x,j)=>{x.setAttribute('aria-pressed',j===i);x.style.outline=j===i?'3px solid var(--acc)':''})};host.appendChild(b);return b});
const sub=document.createElement('button');sub.textContent='Submit answer';const fb=document.createElement('p');fb.className='fb';fb.setAttribute('role','status');host.append(sub,fb);
sub.onclick=()=>{if(pick<0){fb.textContent='Pick an option first.';return}bs.forEach((b,i)=>{b.disabled=true;b.classList.toggle('ok',i===q.a);b.classList.toggle('bad',i===pick&&i!==q.a)});sub.disabled=true;
const ok=pick===q.a;fb.className='fb '+(ok?'ok-ink':'bad-ink');fb.textContent=(ok?'✓ Correct! ':'✗ Not quite. ')+q.e;cb&&cb(ok,pick)}}

/* Tutorial step media: a screenshot, or a short slideshow of frames, with captions and labels.
   m = {a: alt text, f: [[file, caption, [[label, x%, y%], ...]], ...]}  (a plain string = placeholder text) */
let mediaTimer=0;
/* Screenshot pop-up: opens the full-size image on the same page, closes with X, Esc or a click outside */
let zoomBox=null;
function zoom(src,alt,cap,opener){
  if(!zoomBox){zoomBox=document.createElement('dialog');zoomBox.className='zoom';zoomBox.setAttribute('aria-label','Full-size screenshot');
    zoomBox.innerHTML='<button type="button" class="zoom-x" aria-label="Close">✕</button><img alt=""><p class="zoom-cap"></p>';
    document.body.append(zoomBox);
    $('.zoom-x',zoomBox).onclick=()=>zoomBox.close();
    zoomBox.addEventListener('click',e=>{if(e.target===zoomBox)zoomBox.close()});
    zoomBox.addEventListener('close',()=>{document.body.style.overflow='';zoomBox._from&&zoomBox._from.focus()})}
  const i=$('img',zoomBox);i.src=src;i.alt=alt;$('.zoom-cap',zoomBox).textContent=cap;zoomBox._from=opener;
  document.body.style.overflow='hidden';zoomBox.showModal();$('.zoom-x',zoomBox).focus()}
function media(box,m){clearInterval(mediaTimer);box.innerHTML='';box.className='media';
  if(typeof m==='string'){box.setAttribute('role','img');box.setAttribute('aria-label',m);box.textContent=m;return}
  box.removeAttribute('role');box.removeAttribute('aria-label');box.classList.add('has-img');
  let k=0,paused=false;const F=m.f;
  const a=document.createElement('a');a.className='shot';let stop=null;
  const img=document.createElement('img');img.width=1280;img.height=720;a.append(img);
  const tags=document.createElement('div');tags.className='tags';tags.setAttribute('aria-hidden','true');
  const cap=document.createElement('p');cap.className='cap';cap.setAttribute('aria-live','polite');
  /* the labels sit beside the link, not inside it, so the link is named only by its screenshot */
  box.append(a,tags,cap);
  a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;e.preventDefault();if(stop)stop();zoom(a.href,img.alt,cap.textContent,a)};
  /* small screens get the 640px copies; the pop-up always shows the full 1280px screenshot */
  const SUF=box.clientWidth*(window.devicePixelRatio||1)<=760?'-640':'';
  /* preload every frame so the slideshow never flashes */
  F.forEach(f=>{const i=new Image();i.src='images/tut/'+f[0]+SUF+'.webp'});
  let dots=null;
  if(F.length>1){dots=document.createElement('div');dots.className='dots';
    F.forEach((f,i)=>{const d=document.createElement('button');d.type='button';d.setAttribute('aria-label','Frame '+(i+1)+' of '+F.length+': '+f[1]);d.onclick=()=>{k=i;stop();show()};dots.append(d)});
    const pp=document.createElement('button');pp.type='button';pp.className='pp';
    stop=()=>{paused=true;clearInterval(mediaTimer);pp.textContent='▶';pp.setAttribute('aria-label','Play the frames')};
    const play=()=>{paused=false;clearInterval(mediaTimer);mediaTimer=setInterval(()=>{k=(k+1)%F.length;show()},2600);pp.textContent='❚❚';pp.setAttribute('aria-label','Pause the frames')};
    pp.onclick=()=>paused?play():stop();dots.prepend(pp);box.append(dots);
    if(reduce)stop();else play()}
  function show(){const f=F[k];img.src='images/tut/'+f[0]+SUF+'.webp';a.href='images/tut/'+f[0]+'.webp';
    img.alt=(m.a?m.a+'. ':'')+f[1];a.setAttribute('aria-label','Enlarge screenshot: '+f[1]);
    cap.textContent=(F.length>1?(k+1)+'/'+F.length+' · ':'')+f[1];
    tags.innerHTML='';(f[2]||[]).forEach(t=>{const s=document.createElement('span');s.className='tag';s.textContent=t[0];s.style.left=t[1]+'%';s.style.top=t[2]+'%';tags.append(s)});
    if(dots)[...dots.querySelectorAll('button:not(.pp)')].forEach((d,i)=>d.setAttribute('aria-current',i===k))}
  show()}
/* Tutorial stepper: buttons, arrow keys, step counter, saves progress */
if(window.TUT){const T=TUT,page=location.pathname.split('/').pop().replace('.html','');let n=0;const pr=$('#prog');
T.steps.forEach((s,i)=>{const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=s[0];b.title='Go to step '+(i+1);b.onclick=()=>{n=i;show()};li.append(b);pr.appendChild(li)});
const sno=document.createElement('p');sno.className='stepno';$('#st').before(sno);const tip=document.createElement('p');tip.className='tip';$('#sx').after(tip);
function show(){$$('li',pr).forEach((li,i)=>{li.className=i<n?'done':i===n?'on':'';const b=li.firstChild;i===n?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current')});
sno.textContent='Step '+(n+1)+' of '+T.steps.length;
$('#st').textContent=T.steps[n][0];$('#sx').textContent=T.steps[n][1];tip.hidden=!T.steps[n][3];tip.innerHTML='<b>Tip: </b><span></span>';tip.lastChild.textContent=T.steps[n][3]||'';media($('#md'),T.steps[n][2]);$('#prev').disabled=n===0;$('#next').disabled=n===T.steps.length-1;
if(n===T.steps.length-1)progress.mark(page)}
const go=d=>{const k=n+d;if(k>=0&&k<T.steps.length){n=k;show()}};
$('#prev').onclick=()=>go(-1);$('#next').onclick=()=>go(1);
addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea,dialog'))return;
  if(e.key==='ArrowRight'){go(1);e.preventDefault()}else if(e.key==='ArrowLeft'){go(-1);e.preventDefault()}});
show();mcq($('#mcq'),T.q)}

/* Easing demo (Tutorial 3): linear vs eased interpolation */
const ezBtn=$('#play');if(ezBtn){
  const E={linear:t=>t,ease:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,in:t=>t*t*t,out:t=>1-Math.pow(1-t,3),const:t=>t<1?0:1,
    bounce:t=>{const n=7.5625,d=2.75;if(t<1/d)return n*t*t;if(t<2/d)return n*(t-=1.5/d)*t+.75;if(t<2.5/d)return n*(t-=2.25/d)*t+.9375;return n*(t-=2.625/d)*t+.984375}};
  const b1=$('#b1'),b2=$('#b2'),sel=$('#ez'),cv=$('#curve'),cx=cv.getContext('2d');
  const css=v=>getComputedStyle(root).getPropertyValue(v).trim();
  function place(t){const tr=b1.parentElement,max=tr.clientWidth-56;b1.style.transform='translateX('+E.linear(t)*max+'px)';b2.style.transform='translateX('+E[sel.value](t)*max+'px)'}
  function draw(t){const W=cv.width,H=cv.height,p=28,f=E[sel.value];cx.clearRect(0,0,W,H);
    cx.strokeStyle=css('--line');cx.lineWidth=2;cx.strokeRect(p,p,W-2*p,H-2*p);
    const X=u=>p+u*(W-2*p),Y=v=>H-p-v*(H-2*p);
    cx.setLineDash([6,6]);cx.strokeStyle=css('--mute');cx.beginPath();cx.moveTo(X(0),Y(0));cx.lineTo(X(1),Y(1));cx.stroke();cx.setLineDash([]);
    cx.strokeStyle=css('--acc');cx.lineWidth=4;cx.beginPath();for(let i=0;i<=100;i++){const u=i/100;i?cx.lineTo(X(u),Y(f(u))):cx.moveTo(X(u),Y(f(u)))}cx.stroke();
    cx.fillStyle=css('--ink');[[0,0],[1,1]].forEach(([u,v])=>{cx.beginPath();cx.arc(X(u),Y(v),7,0,7);cx.fill()});
    if(t!=null){cx.fillStyle=css('--acc');cx.beginPath();cx.arc(X(t),Y(f(t)),9,0,7);cx.fill()}}
  let raf=0;
  ezBtn.onclick=()=>{cancelAnimationFrame(raf);const t0=performance.now(),dur=1800;ezBtn.disabled=true;
    (function step(now){const t=Math.min(1,(now-t0)/dur);place(t);draw(t);if(t<1)raf=requestAnimationFrame(step);else ezBtn.disabled=false})(t0)};
  sel.onchange=()=>{$('#b2l').textContent='Ball 2: '+sel.options[sel.selectedIndex].text;place(0);draw()};
  addEventListener('resize',()=>place(0));document.addEventListener('themechange',()=>draw());
  place(0);draw()}

/* YouTube lessons: show a thumbnail first; load the privacy-enhanced player only when someone presses play */
$$('.yt').forEach(y=>{$('button',y).onclick=()=>{
  if(location.protocol==='file:'){window.open('https://www.youtube.com/watch?v='+y.dataset.id,'_blank','noopener');return} /* YouTube refuses embeds on local files */
  const f=document.createElement('iframe');
  f.src='https://www.youtube-nocookie.com/embed/'+y.dataset.id+'?autoplay=1&rel=0';
  f.title=y.dataset.title;f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';
  y.innerHTML='';y.append(f);f.focus()}});
/* Gallery lightbox: no autoplay, friendly message if a video is missing */
const lb=$('#lb');if(lb){const v=$('video',lb),msg=document.createElement('p');msg.className='vidmsg';msg.hidden=true;msg.setAttribute('role','status');v.after(msg);
v.onerror=()=>{if(v.getAttribute('src')){msg.hidden=false;msg.textContent='Sorry, this video is not available yet.'}};
$$('.thumb').forEach(t=>t.onclick=()=>{$('#lbt').textContent=t.dataset.t;const d=$('#lbd');if(d)d.textContent=t.dataset.d||'';const im=$('img',t);if(im)v.poster=im.src;msg.hidden=true;v.src='videos/'+t.dataset.v;lb.showModal()});
$('#close').onclick=()=>lb.close();lb.onclose=()=>{v.pause();v.removeAttribute('src');v.load()};lb.onclick=e=>{if(e.target===lb)lb.close()}}

/* Quiz: shuffled questions and options, score, and a review of every answer */
const qz=$('#quiz');if(qz){
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
let Q,i,sc,log;
const prep=()=>shuffle(QUIZ).map(q=>{const order=shuffle(q.o.map((_,k)=>k));return{...q,o:order.map(k=>q.o[k]),a:order.indexOf(q.a)}});
const go=()=>{$('#res').hidden=true;qz.hidden=false;$('#qn').textContent='Question '+(i+1)+' of '+Q.length+' · Score '+sc;
mcq(qz,Q[i],(ok,pick)=>{if(ok)sc++;log.push({q:Q[i],pick,ok});$('#qn').textContent='Question '+(i+1)+' of '+Q.length+' · Score '+sc;
  const b=document.createElement('button');b.className='ghost';b.textContent=i<Q.length-1?'Next question':'See my score';b.onclick=()=>{i++;i<Q.length?go():end()};qz.appendChild(b);b.focus()})};
const end=()=>{qz.hidden=true;$('#qn').textContent='Quiz complete';const r=$('#res');r.hidden=false;$('#score').textContent='You scored '+sc+' / '+Q.length;
document.dispatchEvent(new CustomEvent('quizdone',{detail:{s:sc,n:Q.length}}));const pct=sc/Q.length;$('#msg').textContent=pct===1?'Perfect! You are ready to animate.':pct>=.6?'Good work. Check the answers you missed below.':'Keep going: review the tutorials linked below and try again.';
let ul=$('.review',r);if(!ul){ul=document.createElement('ol');ul.className='review';$('#again').before(ul)}ul.innerHTML='';
const names={1:'Tutorial 1: Interface',2:'Tutorial 2: Modeling',3:'Tutorial 3: Animation'};
log.forEach((x,k)=>{const li=document.createElement('li');
  const h=document.createElement('p');h.innerHTML='<b></b>';h.firstChild.textContent=(k+1)+'. '+x.q.q;
  const y=document.createElement('p');y.className=x.ok?'ok-ink':'bad-ink';y.textContent=(x.ok?'✓ ':'✗ ')+'Your answer: '+x.q.o[x.pick];li.append(h,y);
  if(!x.ok){const c=document.createElement('p');c.innerHTML='<b></b>';c.firstChild.textContent='Correct answer: '+x.q.o[x.q.a];const ex=document.createElement('p');ex.textContent=x.q.e;li.append(c,ex);
    if(x.q.t){const a=document.createElement('a');a.href='tutorial'+x.q.t+'.html';a.textContent='Review '+names[x.q.t];li.append(a)}}
  ul.append(li)});$('#score').focus()};
$('#score').tabIndex=-1;
const start=()=>{Q=prep();i=0;sc=0;log=[];go()};$('#again').onclick=start;start()}
/* Liquid paint background: WebGL shader. The cursor drags the paint; a click sends out a ripple.
   Smoothness: the cursor is eased before it touches the paint, every trail point fades out over time
   (so nothing pops when it is replaced), and all motion is time-based so it feels the same at any frame rate. */
(function(){
/* phones get a still painted background (style.css) instead of the live shader: it saves battery */
if(innerWidth<760)return;
const startPaint=()=>{const cv=document.createElement('canvas');cv.id='fluid';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);
const gl=cv.getContext('webgl',{antialias:false,alpha:false});if(!gl){cv.remove();return}
const N=32,RIP=4;
const vs='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const fs=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
/* full precision where the GPU has it; the hash below also avoids sin() of big numbers,
   which many graphics chips round coarsely and which showed up as square patches */
uniform vec2 R;uniform float T,D;uniform vec4 P[${N}];uniform vec4 C[${RIP}];
float h(vec2 p){p=mod(p,289.);vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
vec3 fld(vec2 p){vec2 q=vec2(fbm(p+T*.035),fbm(p+vec2(5.2,1.3)-T*.028));vec2 r=vec2(fbm(p+3.*q+vec2(1.7,9.2)+T*.045),fbm(p+3.*q+vec2(8.3,2.8)-T*.038));return vec3(fbm(p+3.*r),q.x,r.y);}
void main(){vec2 p=gl_FragCoord.xy/R.y*2.;
/* cursor trail: each point pushes the paint along its velocity and adds a gentle swirl */
for(int i=0;i<${N};i++){vec2 d=p-P[i].xy;float g=exp(-dot(d,d)*18.);vec2 v=P[i].zw;p-=(v*1.7+vec2(-d.y,d.x)*length(v)*5.)*g;}
/* click ripples: a soft ring that spreads out and fades */
for(int i=0;i<${RIP};i++){vec2 d=p-C[i].xy;float r=length(d)+1e-4,age=C[i].z,front=age*.75;float w=exp(-pow((r-front)*7.,2.))*C[i].w;p-=d/r*w*.07;}
vec3 f=fld(p);float e=.015;float s=(fld(p+vec2(e,e)).x-f.x)/e;
vec3 base=mix(vec3(.969,.961,.984),vec3(.078,.071,.122),D);
vec3 c1=mix(vec3(1.,.87,.77),vec3(.42,.2,.1),D),c2=mix(vec3(.98,.82,.91),vec3(.36,.1,.2),D),c3=mix(vec3(.86,.82,1.),vec3(.2,.14,.42),D),c4=mix(vec3(.8,.96,.93),vec3(.06,.28,.3),D);
vec3 c=mix(c1,c2,smoothstep(.2,.8,f.y));c=mix(c,c3,smoothstep(.3,.9,f.z));c=mix(c,c4,smoothstep(.55,.85,f.x)*.7);
float m=mix(.5,.6,D)*smoothstep(.25,.75,f.x);
c=mix(base,c,m);c+=smoothstep(.0,.9,s)*mix(.035,.04,D);c-=smoothstep(.0,.9,-s)*.015;
c+=(h(mod(gl_FragCoord.xy,256.)+fract(T)*17.)-.5)/255.;  /* tiny dither: removes colour banding in the soft gradients */
gl_FragColor=vec4(c,1.);}`;
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pg);
if(!gl.getProgramParameter(pg,gl.LINK_STATUS)){cv.remove();return}
gl.useProgram(pg);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const a=gl.getAttribLocation(pg,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
const uR=gl.getUniformLocation(pg,'R'),uT=gl.getUniformLocation(pg,'T'),uD=gl.getUniformLocation(pg,'D'),uP=gl.getUniformLocation(pg,'P'),uC=gl.getUniformLocation(pg,'C');
let H=1;
const small=innerWidth<760;
function size(){const sc=Math.min(devicePixelRatio,1)*(small?.36:.55);cv.width=Math.max(2,innerWidth*sc|0);cv.height=Math.max(2,innerHeight*sc|0);H=innerHeight;gl.viewport(0,0,cv.width,cv.height);gl.uniform2f(uR,cv.width,cv.height)}
size();addEventListener('resize',size);
const g=(cx,cy)=>[cx/H*2,(1-cy/H)*2];
/* Trail points: position, velocity and birth time. Weight fades to zero before a slot is reused. */
const trail=[],LIFE=.8,GAP=.025;for(let i=0;i<N;i++)trail.push({x:0,y:0,vx:0,vy:0,t:-9});
const pts=new Float32Array(N*4);let slot=0,lastAdd=-9;
const rip=[];for(let i=0;i<RIP;i++)rip.push({x:0,y:0,t:-9});const rp=new Float32Array(RIP*4);let rslot=0;
/* Pointer: target from events, eased position follows it each frame */
let tx=null,ty=null,sx=0,sy=0,ox=0,oy=0;
addEventListener('pointermove',e=>{const[x,y]=g(e.clientX,e.clientY);if(tx===null){sx=ox=x;sy=oy=y}tx=x;ty=y},{passive:true});
addEventListener('pointerdown',e=>{const[x,y]=g(e.clientX,e.clientY);const r=rip[rslot];r.x=x;r.y=y;r.t=clock;rslot=(rslot+1)%RIP;wake()},{passive:true});
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let clock=0,prev=performance.now(),dk=root.dataset.theme==='dark'?1:0,running=false;
function frame(now){if(small&&!still&&now-prev<30){requestAnimationFrame(frame);return}
  const dt=Math.min(.05,(now-prev)/1000);prev=now;clock+=dt;
  /* theme fade, time-based */
  const tg=root.dataset.theme==='dark'?1:0;dk+=(tg-dk)*(1-Math.exp(-dt*6));
  /* ease the cursor, then add a trail point at most every GAP seconds */
  if(tx!==null){const k=1-Math.exp(-dt*14);sx+=(tx-sx)*k;sy+=(ty-sy)*k;
    let vx=sx-ox,vy=sy-oy;const sp=Math.hypot(vx,vy);
    if(sp>.0015&&clock-lastAdd>=GAP){const cap=Math.min(1,.035/sp);const p=trail[slot];p.x=sx;p.y=sy;p.vx=vx*cap*1.1;p.vy=vy*cap*1.1;p.t=clock;slot=(slot+1)%N;lastAdd=clock;ox=sx;oy=sy}
    else if(sp<=.0015){ox=sx;oy=sy}}
  /* each point fades smoothly: quick decay, then a soft tail that reaches exactly zero at LIFE */
  for(let i=0;i<N;i++){const p=trail[i],age=clock-p.t,w=age>=LIFE?0:Math.exp(-age*3.2)*(1-age/LIFE)*(1-age/LIFE);
    pts[i*4]=p.x;pts[i*4+1]=p.y;pts[i*4+2]=p.vx*w;pts[i*4+3]=p.vy*w}
  for(let i=0;i<RIP;i++){const r=rip[i],age=clock-r.t,w=age>=2.4?0:Math.exp(-age*1.4)*(1-age/2.4);rp[i*4]=r.x;rp[i*4+1]=r.y;rp[i*4+2]=age;rp[i*4+3]=w}
  gl.uniform1f(uT,still?12:clock);gl.uniform1f(uD,dk);gl.uniform4fv(uP,pts);gl.uniform4fv(uC,rp);gl.drawArrays(gl.TRIANGLES,0,3);
  if(!still)requestAnimationFrame(frame);else running=false}
/* With reduced motion the paint stays still and only redraws on demand */
function wake(){if(still&&!running){running=true;prev=performance.now();requestAnimationFrame(frame)}}
if(still){running=true;requestAnimationFrame(frame);document.addEventListener('themechange',()=>{dk=root.dataset.theme==='dark'?1:0;wake()})}
else requestAnimationFrame(frame);
/* pause when the tab is hidden, so it doesn't jump when you come back */
document.addEventListener('visibilitychange',()=>{prev=performance.now()})};
/* the still background shows first; the live paint fades in the first time you move, scroll or press a key */
const EV=['pointermove','pointerdown','wheel','scroll','keydown','touchstart'];let begun=false;
const go=()=>{if(begun)return;begun=true;EV.forEach(e=>removeEventListener(e,go));startPaint()};
EV.forEach(e=>addEventListener(e,go,{passive:true}))})();
