/* Practice tools: the keyframe animator (Tutorial 3), the shortcut trainer (Tutorial 1) and the certificate (quiz page).
   Uses helpers from app.js: $, $$, reduce, progress, makeDonut, blenderView, selectOutline. */
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const noGL=box=>{box.classList.add('off');box.insertAdjacentHTML('beforeend','<p class="nogl">The 3D preview needs WebGL, which this browser has turned off. Everything else still works.</p>')};
/* Is WebGL available? (checked once, so a page with no 3D support still gets the rest of the tool) */
const glOK=()=>!!(window.THREE&&window.WebGLRenderingContext);
/* build a 3D view when it nears the screen; if WebGL fails there, show the note instead */
const build3D=(el,fn)=>whenNear(el,()=>{try{fn()}catch(e){const c=el.querySelector("canvas");if(c)c.remove();noGL(el)}});
/* Build a 3D view only when it is about to scroll into sight, so the page itself opens fast */
const whenNear=(el,fn)=>afterLoad(()=>{if(!window.IntersectionObserver)return fn();const io=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){io.disconnect();fn()}},{rootMargin:'300px 0px'});io.observe(el)});
/* One donut object in a Blender viewport: a pivot (the object's transform) holding the mesh, lying flat on the grid */
function viewportDonut(v){const D=makeDonut(0xc98a4a,0xf3a6c8,2),pivot=new THREE.Group(),ol=selectOutline();
  D.m.rotation.x=-Math.PI/2;D.m.add(ol);pivot.add(D.m);v.scene.add(pivot);pivot.position.y=.62;
  /* sprinkles on the icing, so you can see the donut turn */
  const geo=new THREE.CylinderGeometry(.028,.028,.13,6),cols=[0xffffff,0xffd43b,0x4dabf7,0x69db7c,0x9775fa,0xff6b6b];
  let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<70;i++){const u=rnd()*Math.PI*2,t=.75+rnd()*1.6,R=1.2+.6*Math.cos(t),s=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:cols[i%cols.length],roughness:.5}));
    s.position.set(R*Math.cos(u),R*Math.sin(u),.6*Math.sin(t));s.rotation.set(rnd()*3,rnd()*3,rnd()*3);D.m.add(s)}
  return{pivot,ol,D}}

/* ---------- Keyframe animator (Tutorial 3) ---------- */
const kf=$('#kf');if(kf){
  const FPS=24,END=120,CH={rot:{el:$('#kfRot'),fmt:v=>Math.round(v)+'°'},loc:{el:$('#kfLoc'),fmt:v=>v.toFixed(2)+' m'},scl:{el:$('#kfScl'),fmt:v=>v.toFixed(2)}};
  /* a slider can only show values on its step, so 'changed' means more than half a step away from the animation */
  Object.values(CH).forEach(c=>c.eps=c.el.step/2+1e-6);
  const fr=$('#kfFrame'),track=$('#kfTrack'),sel=$('#kfInt'),playB=$('#kfPlay'),hint=$('#kfHint');
  let keys={rot:[],loc:[],scl:[]},mode='bezier',playing=false,frame=1,acc=0,played=false;
  /* Value of a channel at a frame. Bezier uses Blender-like auto-clamped handles: flat at the first and last key
     and at any peak or dip, so motion eases in and out and never overshoots. */
  function ev(K,f){if(!K.length)return null;if(f<=K[0].f)return K[0].v;const L=K[K.length-1];if(f>=L.f)return L.v;
    let i=0;while(K[i+1].f<f)i++;const a=K[i],b=K[i+1],t=(f-a.f)/(b.f-a.f);
    if(mode==='constant')return t<1?a.v:b.v;if(mode==='linear')return a.v+(b.v-a.v)*t;
    const slope=j=>{if(j===0||j===K.length-1)return 0;const p=K[j-1],q=K[j+1],c=K[j];return(c.v-p.v)*(q.v-c.v)<=0?0:(q.v-p.v)/(q.f-p.f)};
    const h=b.f-a.f,m0=slope(i)*h,m1=slope(i+1)*h,t2=t*t,t3=t2*t;
    return(2*t3-3*t2+1)*a.v+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b.v+(t3-t2)*m1}
  const val=k=>+CH[k].el.value;
  /* Field colours, exactly like Blender: yellow = keyframe on this frame, green = animated, orange = changed but not keyed */
  function paint(){Object.keys(CH).forEach(k=>{const c=CH[k],K=keys[k],e=ev(K,frame),fld=c.el.closest('.fld');let st='';
      if(K.length){st=Math.abs(e-val(k))>c.eps?'o':K.some(x=>x.f===frame)?'y':'g'}
      fld.dataset.st=st;c.el.nextElementSibling.textContent=c.fmt(val(k))});
    const fs=new Set();Object.values(keys).forEach(K=>K.forEach(x=>fs.add(x.f)));
    $$('.dia',track).forEach(d=>d.remove());
    [...fs].forEach(f=>{const d=document.createElement('i');d.className='dia'+(f===frame?' on':'');d.style.setProperty('--p',(f-1)/(END-1));track.append(d)});
    $('#kfF').textContent=frame;$('#kfSec').textContent=((frame-1)/FPS).toFixed(1)+' s';fr.value=frame;
    fr.setAttribute('aria-valuetext','Frame '+frame+(fs.has(frame)?', keyframe':''));
    $('#kfDel').disabled=!fs.has(frame);check()}
  /* Moving the playhead re-reads every animated value, so unkeyed (orange) changes are lost, as in Blender */
  function goto(f){frame=Math.max(1,Math.min(END,Math.round(f)));Object.keys(CH).forEach(k=>{const e=ev(keys[k],frame);if(e!==null)CH[k].el.value=e});paint()}
  function insert(){Object.keys(CH).forEach(k=>{keys[k]=keys[k].filter(x=>x.f!==frame);keys[k].push({f:frame,v:val(k)});keys[k].sort((a,b)=>a.f-b.f)});
    paint();say('◆ Keyframe inserted on frame '+frame+'. '+next())}
  function remove(){Object.keys(CH).forEach(k=>keys[k]=keys[k].filter(x=>x.f!==frame));goto(frame);say('Keyframe on frame '+frame+' deleted. '+next())}
  function play(on){playing=on;if(on){played=true;acc=frame}playB.innerHTML=on?'❚❚ Pause <kbd>Space</kbd>':'▶ Play <kbd>Space</kbd>';playB.setAttribute('aria-pressed',on);check();if(on)say(next())}
  const say=t=>{hint.textContent=t};
  /* what to try next: guides a beginner through the four challenges in order */
  function next(){const r=keys.rot;
    if(!C[1])return r.some(x=>x.f===1&&x.v===0)?'Now drag the playhead to frame 120, set Rotation Z to 360° and press I.':'Go to frame 1, leave Rotation Z at 0° and press I.';
    if(!C[2])return'Press Space (or Play) and watch Blender fill in every frame between your two keys.';
    if(!C[3])return'Make it hop: go to frame 60, set Location Z to 1 m and press I.';
    if(!C[4])return'See how it slows down at the start and end? That is Bezier easing. Choose Linear for a steady spin.';
    return'All done! Try Constant interpolation to see why it is used for robots and stop-motion looks.'}
  fr.oninput=()=>{if(playing)play(false);goto(+fr.value)};
  Object.values(CH).forEach(c=>c.el.oninput=paint);
  $('#kfKey').onclick=insert;$('#kfDel').onclick=remove;playB.onclick=()=>play(!playing);
  sel.onchange=()=>{mode=sel.value;goto(frame);say('Interpolation set to '+sel.options[sel.selectedIndex].text+' for every keyframe. '+next())};
  $('#kfReset').onclick=()=>{play(false);keys={rot:[],loc:[],scl:[]};CH.rot.el.value=0;CH.loc.el.value=0;CH.scl.el.value=1;say('All keyframes cleared.');goto(1)};
  /* Blender shortcuts while the animator has focus: I inserts, Alt + I deletes, Space plays */
  kf.addEventListener('keydown',e=>{if(e.target.closest('select')||e.ctrlKey||e.metaKey)return;const k=e.key.toLowerCase();
    if(k==='i'){e.preventDefault();e.altKey?remove():insert()}
    else if(e.key===' '&&!e.target.closest('button')){e.preventDefault();play(!playing)}});
  /* Challenges tick themselves off as you go, and are remembered */
  const C=store.get('kfChal',{}),cs=$$('#kfChal li');
  function check(){const r=keys.rot,l=keys.loc,has=(K,f,v,eps)=>K.some(x=>x.f===f&&Math.abs(x.v-v)<=eps);
    const turn=has(r,1,0,.5)&&has(r,END,360,.5);
    const ok={1:turn,2:turn&&played,3:has(l,60,1,.05)&&ev(l,1)<.05&&ev(l,END)<.05,4:turn&&mode==='linear'};
    cs.forEach(li=>{const n=li.dataset.c;if(ok[n]&&!C[n]){C[n]=1;store.set('kfChal',C);li.classList.add('pop')}li.classList.toggle('ok',!!C[n])});
    if(cs.every(li=>C[li.dataset.c])){if(!C.all){C.all=1;store.set('kfChal',C);say('All four challenges done. That is exactly how animators work in Blender!')}progress.mark('keyframes')}}
  /* 3D preview */
  const box=$('#kfView');
  if(glOK())build3D(box,()=>{const v=blenderView(box),{pivot}=viewportDonut(v);
    v.tick(dt=>{if(playing){acc+=dt*FPS;if(acc>END+.999)acc=1;const f=Math.floor(acc);if(f!==frame)goto(f)}
      pivot.rotation.y=val('rot')*Math.PI/180;pivot.position.y=.62+val('loc');pivot.scale.setScalar(val('scl'))})})
  else noGL(box);
  goto(1);say(next())}

/* ---------- Shortcut trainer (Tutorial 1) ---------- */
const tr=$('#trainer');if(tr){
  /* Each task lists the key sequences that complete it (some have two correct answers, as in Blender) */
  const T=[
    {t:'Move the donut',s:[['G','Enter']],h:'G grabs (moves) the selected object. Press Enter, or click, to confirm.'},
    {t:'Move it straight up, along the Z axis',s:[['G','Z','Enter']],h:'Press G, then Z to lock the move to the Z axis, then Enter.'},
    {t:'Spin it around the Z axis',s:[['R','Z','Enter']],h:'R rotates. Press Z straight after R to lock the rotation to Z, then Enter.'},
    {t:'Scale the donut',s:[['S','Enter']],h:'S scales. Press Enter to confirm.'},
    {t:'Start a move, then cancel it',s:[['G','Esc']],h:'Press G, then Esc (or right-click) to cancel. The donut jumps back.'},
    {t:'Switch to Edit Mode',s:[['Tab']],h:'Tab switches between Object Mode and Edit Mode.'},
    {t:'Go back to Object Mode',s:[['Tab']],h:'Press Tab again.'},
    {t:'Delete the donut',s:[['X','Enter'],['Delete']],h:'Press X and confirm with Enter, or press the Delete key.'},
    {t:'Oops! Undo the delete',s:[['Ctrl+Z']],h:'Ctrl + Z undoes the last action.'},
    {t:'Duplicate the donut',s:[['Shift+D','Enter']],h:'Shift + D makes a copy that follows your mouse. Press Enter to place it.'}];
  const view=$('#trView'),taskEl=$('#trTask'),hintEl=$('#trHint'),list=$('#trList'),startB=$('#trStart'),feed=$('#trKeys'),modeEl=$('#trMode'),opEl=$('#trOp');
  T.forEach(x=>{const li=document.createElement('li');li.textContent=x.t;list.append(li)});
  let run=false,i=0,buf=[],miss=0,t0=0,idleT=0,best=store.get('trainerBest',null);
  const fmt=s=>s.toFixed(1)+' s';const showBest=()=>$('#trBest').textContent=best?fmt(best.t)+(best.m?' ('+best.m+' mistake'+(best.m>1?'s':'')+')':''):'–';showBest();
  /* --- the 3D scene and what each key does to it --- */
  let S=null;
  if(glOK())build3D(view,()=>{const v=blenderView(view);v.camera.position.set(8.4,6.2,9.6);v.camera.lookAt(1,.6,0);const A=viewportDonut(v),B=viewportDonut(v);B.pivot.visible=false;
    /* Edit Mode overlay: the mesh's edges and vertices */
    const lowT=new THREE.TorusGeometry(1.2,.55,10,24),wire=new THREE.LineSegments(new THREE.WireframeGeometry(lowT),new THREE.LineBasicMaterial({color:0x111111,transparent:true,opacity:.75}));
    const dots=new THREE.Points(lowT,new THREE.PointsMaterial({color:0x111111,size:.07}));const edit=new THREE.Group();edit.add(wire,dots);edit.visible=false;A.D.m.add(edit);
    /* axis guide line shown while a move or rotation is locked to an axis */
    const axisMat=new THREE.LineBasicMaterial({color:0x3b82f6}),axisLine=new THREE.Line(new THREE.BufferGeometry(),axisMat);axisLine.visible=false;v.scene.add(axisLine);
    S={v,A,B,edit,axisLine,axisMat};
    v.tick((dt,now)=>tick(now))})
  else noGL(view);
  /* state: the object's confirmed transform, plus the operation in progress */
  let op=null,axis=null,opT=0,editMode=false,deleted=false,dup=false,delMenu=false;
  const home={x:0,y:0,z:0,ry:0,rx:0,s:1};let obj={...home},prevObj=null;
  function preview(now){const t=(now-opT)/1000,o={...obj};if(!op)return o;
    if(op==='G'){if(axis==='Z')o.y+=1.1*(.5-.5*Math.cos(t*2.4));else if(axis==='X')o.x+=1.6*Math.sin(t*1.8);else if(axis==='Y')o.z-=1.6*Math.sin(t*1.8);else{o.x+=1.4*Math.sin(t*1.7);o.z+=.9*Math.sin(t*1.2)}}
    if(op==='R'){if(axis==='Z')o.ry+=t*2.2;else o.rx+=.7*Math.sin(t*2)}
    if(op==='S')o.s*=1+.4*Math.sin(t*2.2);
    return o}
  function apply(P,o){P.pivot.position.set(o.x,.62+o.y,o.z);P.pivot.rotation.set(o.rx,o.ry,0);P.pivot.scale.setScalar(o.s)}
  function tick(now){const o=preview(now);apply(S.A,o);
    /* the copy slides out to the side while Shift + D is "following the mouse", and stays where it is placed */
    if(dup){const d=op==='D'?1-Math.pow(1-Math.min(1,(now-opT)/700),3):1;apply(S.B,{...obj,x:obj.x+3.9*d})}
    S.A.pivot.visible=!deleted;S.B.pivot.visible=dup;S.A.ol.visible=!editMode&&!dup;S.B.ol.visible=dup;S.edit.visible=editMode;
    if(axis&&op){const p=S.A.pivot.position,L=10,pts=axis==='Z'?[[p.x,-L,p.z],[p.x,L,p.z]]:axis==='X'?[[-L,p.y,p.z],[L,p.y,p.z]]:[[p.x,p.y,-L],[p.x,p.y,L]];
      S.axisLine.geometry.setFromPoints(pts.map(a=>new THREE.Vector3(...a)));S.axisMat.color.set(axis==='Z'?0x3b82f6:axis==='X'?0xe5484d:0x7cc33f);S.axisLine.visible=true}
    else S.axisLine.visible=false}
  /* what a key does in "Blender", whatever the task is */
  const OPN={G:'Move',R:'Rotate',S:'Scale',D:'Duplicate'};
  function hud(){modeEl.textContent=editMode?'Edit Mode':'Object Mode';
    opEl.textContent=delMenu?'Delete? Press Enter to confirm':op?OPN[op]+(axis?' along '+axis:'')+' · Enter to confirm · Esc to cancel':''}
  function act(k){const now=performance.now();
    if(delMenu){delMenu=false;if(k==='Enter'){prevObj='del';deleted=true}hud();return}
    if(op){if((k==='X'||k==='Y'||k==='Z')&&op!=='S'&&op!=='D'){axis=k;opT=now}
      else if(k==='Enter'){if(op==='D'){/* the copy stays */}else obj=preview(now);op=null;axis=null}
      else if(k==='Esc'){if(op==='D')dup=false;op=null;axis=null}
      hud();return}
    if(k==='G'||k==='R'||k==='S'){if(!deleted){op=k;axis=null;opT=now}}
    else if(k==='Shift+D'){if(!deleted){op='D';dup=true;opT=now}}
    else if(k==='Tab')editMode=!editMode;
    else if(k==='X')delMenu=!deleted;
    else if(k==='Delete'){if(!deleted){deleted=true;prevObj='del'}}
    else if(k==='Ctrl+Z'){if(prevObj==='del'){deleted=false;prevObj=null}}
    hud()}
  /* --- task checking --- */
  function show(){taskEl.innerHTML='<b>Task '+(i+1)+' of '+T.length+':</b> ';taskEl.append(T[i].t);
    $$('li',list).forEach((li,k)=>{li.className=k<i?'ok':k===i?'on':''});hintEl.textContent='';idleT=performance.now()}
  function key(k){if(!run){if(i>=T.length)return;start()}
    feed.insertAdjacentHTML('beforeend','<kbd>'+k.replace('+',' + ')+'</kbd>');while(feed.children.length>4)feed.firstChild.remove();
    act(k);buf.push(k);const task=T[i],okPre=task.s.some(q=>buf.every((x,j)=>q[j]===x));
    if(!okPre){miss++;$('#trMiss').textContent=miss+' mistake'+(miss===1?'':'s');hintEl.textContent='Not quite. '+task.h;
      view.classList.remove('shake');void view.offsetWidth;view.classList.add('shake');
      /* undo the half-finished action so the task can be tried again */
      if(op){if(op==='D')dup=false;op=null;axis=null}delMenu=false;
      editMode=i===6;deleted=i===8;   /* put the scene back the way this task expects it */
      buf=[];hud();return}
    if(task.s.some(q=>q.length===buf.length&&q.every((x,j)=>x===buf[j]))){buf=[];i++;
      if(i===T.length)finish();else{show();feed.classList.add('good');setTimeout(()=>feed.classList.remove('good'),400)}}}
  function start(){run=true;i=0;buf=[];miss=0;t0=performance.now();op=null;axis=null;editMode=false;deleted=false;dup=false;delMenu=false;obj={...home};prevObj=null;
    $('#trMiss').textContent='0 mistakes';startB.textContent='Restart';tr.classList.add('running');show();hud();view.focus({preventScroll:true})}
  function finish(){run=false;tr.classList.remove('running');const t=(performance.now()-t0)/1000;$('#trTime').textContent=fmt(t);
    $$('li',list).forEach(li=>li.className='ok');
    const nb=!best||t<best.t;if(nb){best={t,m:miss};store.set('trainerBest',best);showBest()}
    taskEl.innerHTML='<b>Done!</b> ';taskEl.append('All '+T.length+' tasks in '+fmt(t)+' with '+miss+' mistake'+(miss===1?'':'s')+'.'+(nb?' That is your best time!':''));
    hintEl.textContent='Those are the shortcuts you will use most in Blender. Press Restart to beat your time.';progress.mark('trainer')}
  /* timer, and a gentle hint if someone is stuck for 8 seconds */
  setInterval(()=>{if(!run)return;const now=performance.now();$('#trTime').textContent=fmt((now-t0)/1000);
    if(now-idleT>8000&&!hintEl.textContent)hintEl.textContent='Hint: '+T[i].h},100);
  /* keyboard: only while the viewport has focus, so the rest of the page keeps working normally */
  function tok(e){const k=e.key;if(e.metaKey||e.altKey)return null;
    if(e.ctrlKey)return k.toLowerCase()==='z'?'Ctrl+Z':null;
    if(e.shiftKey&&k.toLowerCase()==='d')return'Shift+D';
    if(k==='Escape')return'Esc';if(k==='Enter'||k==='Tab'||k==='Delete')return k;
    return/^[a-z]$/i.test(k)?k.toUpperCase():null}
  view.addEventListener('keydown',e=>{const k=tok(e);if(!k)return;
    /* Tab normally moves focus; capture it only when it is the answer, so keyboard users can still leave */
    if(k==='Tab'&&!(run&&T[i].s.some(q=>q[buf.length]==='Tab')))return;
    e.preventDefault();key(k)});
  /* mouse: left-click confirms and right-click cancels, like Blender */
  view.addEventListener('pointerdown',e=>{if(!run){view.focus();return}if(op||delMenu){e.preventDefault();key(e.button===2?'Esc':'Enter')}else view.focus()});
  view.addEventListener('contextmenu',e=>{if(run)e.preventDefault()});
  /* on-screen keys for touch screens */
  $$('#trPad button').forEach(b=>b.onclick=()=>key(b.dataset.k));
  startB.onclick=start;hud()}

/* ---------- Certificate (quiz page) ---------- */
const cert=$('#cert');if(cert){
  const PASS=7,done=()=>progress.all(),bestQ=()=>store.get('quizBest',null);
  const names=[['tutorial1','Tutorial 1: Interface','tutorial1.html'],['tutorial2','Tutorial 2: Modeling','tutorial2.html'],['tutorial3','Tutorial 3: Animation','tutorial3.html']];
  function render(){const d=done(),q=bestQ(),ul=$('#certChecks');ul.innerHTML='';
    const row=(ok,txt,href)=>{const li=document.createElement('li');li.className=ok?'ok':'';li.innerHTML='<span aria-hidden="true">'+(ok?'✓':'○')+'</span> ';
      if(href&&!ok){const a=document.createElement('a');a.href=href;a.textContent=txt;li.append(a)}else li.append(txt);
      li.append(ok?' (done)':' (not yet)');ul.append(li)};
    names.forEach(n=>row(!!d[n[0]],'Finish '+n[1],n[2]));
    row(q&&q.s>=PASS,'Score at least '+PASS+' / 10 in the quiz'+(q?' (best so far: '+q.s+' / '+q.n+')':''),'#main');
    const ok=names.every(n=>d[n[0]])&&q&&q.s>=PASS;$('#certMake').hidden=!ok;$('#certLock').hidden=ok;
    const nm=$('#certName');if(ok&&!nm.value)nm.value=store.get('certName','')}
  document.addEventListener('quizdone',e=>{const b=bestQ();if(!b||e.detail.s>b.s)store.set('quizBest',e.detail);render()});
  render();
  /* Draw the certificate on a canvas, so it can be saved as a PNG image or printed */
  const cv=$('#certCv'),g=cv.getContext('2d');
  function donut(x,y,R){const r=R*.36;   /* a top-down iced donut with sprinkles, drawn with shapes (no image needed) */
    g.save();g.translate(x,y);g.fillStyle='rgba(0,0,0,.12)';g.beginPath();g.ellipse(8,R*.95,R*.9,R*.18,0,0,7);g.fill();
    let gr=g.createRadialGradient(0,0,r,0,0,R);gr.addColorStop(0,'#b8742f');gr.addColorStop(.55,'#d9994f');gr.addColorStop(1,'#a8652a');
    const TAU=Math.PI*2;g.fillStyle=gr;g.beginPath();g.arc(0,0,R,0,TAU);g.moveTo(r,0);g.arc(0,0,r,0,TAU,true);g.fill('evenodd');
    g.fillStyle='#f4a3c6';g.beginPath();for(let i=0;i<=72;i++){const a=i/72*Math.PI*2,w=R*(.86+.06*Math.sin(a*7)+.05*Math.max(0,Math.sin(a*5+1)));i?g.lineTo(Math.cos(a)*w,Math.sin(a)*w):g.moveTo(Math.cos(a)*w,Math.sin(a)*w)}
    g.closePath();g.moveTo(r*1.12,0);g.arc(0,0,r*1.12,0,TAU,true);g.fill('evenodd');
    g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.ellipse(-R*.35,-R*.45,R*.22,R*.08,-.6,0,7);g.fill();
    const col=['#fff','#ffd43b','#4dabf7','#69db7c','#f76707','#9775fa'];let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<46;i++){const a=rnd()*Math.PI*2,d=r*1.25+rnd()*(R*.78-r*1.25);g.save();g.translate(Math.cos(a)*d,Math.sin(a)*d);g.rotate(rnd()*3);g.fillStyle=col[i%col.length];
      g.beginPath();g.roundRect?g.roundRect(-R*.05,-R*.013,R*.1,R*.026,R*.013):g.rect(-R*.05,-R*.013,R*.1,R*.026);g.fill();g.restore()}
    g.restore()}
  async function draw(name){const F='"Bricolage Grotesque",system-ui,sans-serif';
    try{await Promise.all([document.fonts.load('800 80px "Bricolage Grotesque"'),document.fonts.load('400 30px "Bricolage Grotesque"')])}catch(e){}
    const W=cv.width,H=cv.height,q=bestQ(),day=new Date();
    g.fillStyle='#fffaf3';g.fillRect(0,0,W,H);
    g.strokeStyle='#c2410c';g.lineWidth=16;g.strokeRect(40,40,W-80,H-80);g.lineWidth=2;g.strokeRect(68,68,W-136,H-136);
    donut(W-300,290,150);
    g.textAlign='left';g.fillStyle='#c2410c';g.font='700 30px '+F;g.fillText('CERTIFICATE OF COMPLETION',140,200);
    g.fillStyle='#1b1830';g.font='800 92px '+F;g.fillText('Blender Basics',134,300);
    g.fillStyle='#5d5878';g.font='400 34px '+F;g.fillText('Learn 3D Animation with Blender',140,355);
    g.fillText('This certifies that',140,500);
    let size=110;g.fillStyle='#1b1830';do{g.font='800 '+size+'px '+F;size-=4}while(g.measureText(name).width>W-300&&size>40);
    g.fillText(name,134,620);g.fillStyle='#c2410c';g.fillRect(140,650,Math.min(W-280,Math.max(420,g.measureText(name).width)),6);
    g.fillStyle='#1b1830';g.font='400 34px '+F;
    g.fillText('has completed all three tutorials (Interface, Modeling and Animation)',140,740);
    g.fillText('and scored '+q.s+' out of '+q.n+' on the 3D animation knowledge quiz.',140,790);
    const extra=[];if(done().trainer)extra.push('Shortcut trainer');if(done().keyframes)extra.push('Keyframe challenges');
    if(extra.length){g.fillStyle='#c2410c';g.font='700 28px '+F;g.fillText('★ Also completed: '+extra.join(' and '),140,860)}
    g.fillStyle='#5d5878';g.font='400 26px '+F;
    g.fillText(day.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}),140,H-150);g.fillStyle='#1b1830';g.fillRect(140,H-190,360,2);
    g.fillStyle='#5d5878';g.fillText('Date',140,H-115);
    g.textAlign='right';g.fillText('Blender Basics · IM22103 Multimedia Web Programming',W-140,H-150);g.fillStyle='#1b1830';g.fillRect(W-640,H-190,500,2);
    g.fillStyle='#5d5878';let h=0;for(const c of name+day.toDateString())h=(h*31+c.charCodeAt(0))>>>0;
    g.fillText('Certificate ID BB-'+day.getFullYear()+'-'+h.toString(36).toUpperCase().slice(0,6),W-140,H-115);
    cv.setAttribute('aria-label','Certificate of completion for '+name+': Blender Basics, all three tutorials completed, quiz score '+q.s+' out of '+q.n+'.')}
  $('#certForm').onsubmit=async e=>{e.preventDefault();const name=$('#certName').value.trim().replace(/\s+/g,' ');
    if(!name){$('#certMsg').textContent='Please type your name first.';$('#certName').focus();return}
    $('#certMsg').textContent='';store.set('certName',name);await draw(name);$('#certOut').hidden=false;
    const dl=$('#certDl');try{dl.href=cv.toDataURL('image/png');dl.hidden=false}catch(err){dl.hidden=true}
    $('#certOut').scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'});$('#certPrint').focus({preventScroll:true})};
  $('#certPrint').onclick=()=>print()}
