/* Reproductor: ±10 s, volumen (deslizar a la izquierda) y brillo (a la derecha) */
(function(){
 const cont=document.getElementById('videoContainer'); if(!cont) return;
 const css=document.createElement('style');
 css.textContent=`#svGestos{position:absolute;inset:0 0 60px;z-index:20;touch-action:none;color:#fff;user-select:none}
 #svDim{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;z-index:19}
 #svGestos div{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:16%;opacity:0;pointer-events:none;transition:opacity .2s}
 #svGestos.on div{opacity:1;background:#0006}#svGestos.on button{pointer-events:auto}
 #svGestos button{width:60px;height:60px;display:grid;place-items:center}#svGestos svg{width:48px;height:48px}
 #svGestos output{position:absolute;top:14%;bottom:14%;width:44px;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:16px}
 #svGestos output[hidden]{display:none}
 #svGestos output i{flex:1;width:5px;border-radius:3px;background:linear-gradient(to top,#fff var(--n),#fff4 var(--n))}`;
 document.head.appendChild(css);
 const salto=(giro,txt)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><g ${giro}><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M7 2v4h4"/></g><text x="12" y="15.5" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor" stroke="none">${txt}</text></svg>`;
 const PAUSA='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>', PLAY='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg>';
 cont.parentElement.insertAdjacentHTML('beforeend',`<i id="svDim" hidden></i><section id="svGestos" hidden><div><button aria-label="Retroceder 10 segundos" data-s="-10">${salto('','10')}</button><button aria-label="Pausar o reproducir" data-p>${PAUSA}</button><button aria-label="Adelantar 10 segundos" data-s="10">${salto('transform="matrix(-1 0 0 1 24 0)"','10')}</button></div><output hidden><b></b><i></i><small></small></output></section>`);
 const g=document.getElementById('svGestos'),dim=document.getElementById('svDim'),out=g.querySelector('output'),bp=g.querySelector('[data-p]');
 const video=()=>cont.querySelector('video');
 const yt=()=>ytPlayer&&ytPlayer.getCurrentTime?ytPlayer:null;
 const pausado=()=>video()?video().paused:yt()?.getPlayerState()!==1;
 const icono=p=>bp.innerHTML=p?PLAY:PAUSA;
 setInterval(()=>{const no=cont.classList.contains('hidden')||!!cont.querySelector('#svSkin')||!(video()||yt());g.hidden=dim.hidden=no;if(!no)icono(pausado());},500);
 let ini=null,t1,t2,brillo=1;
 const barra=(izq,n)=>{out.hidden=false;out.style.left=izq?'12px':'auto';out.style.right=izq?'auto':'12px';
  out.querySelector('b').innerHTML=izq?iconoVol(n):'☀';out.querySelector('i').style.setProperty('--n',n+'%');out.querySelector('small').textContent=n+'%';
  clearTimeout(t1);t1=setTimeout(()=>out.hidden=true,900);};
 const ocultar=()=>{clearTimeout(t2);t2=setTimeout(()=>g.classList.remove('on'),3000);};
 g.onpointerdown=e=>{if(e.target.closest('button'))return;const r=g.getBoundingClientRect();
  const rot=!!document.fullscreenElement&&!!g.closest('.force-landscape-rotate')&&innerHeight>innerWidth;
  ini={x:e.clientX,y:e.clientY,rot,izq:rot?e.clientY<r.top+r.height/2:e.clientX<r.left+r.width/2,alto:rot?r.width:r.height,v:video()?video().volume*100:yt().getVolume(),b:brillo,movio:false};
  g.setPointerCapture(e.pointerId);};
 g.onpointermove=e=>{if(!ini)return;const d=(ini.rot?e.clientX-ini.x:ini.y-e.clientY)/ini.alto;
  if(!ini.movio&&Math.abs(d)<.04)return;ini.movio=true;
  if(ini.izq){const v=Math.round(Math.max(0,Math.min(100,ini.v+d*100)));
   if(video()){video().muted=!v;video().volume=v/100;}else{yt().unMute();yt().setVolume(v);}barra(true,v);}
  else{brillo=Math.max(.2,Math.min(1,ini.b+d));dim.style.opacity=1-brillo;barra(false,Math.round(brillo*100));}};
 g.onpointerup=()=>{if(ini&&!ini.movio){g.classList.toggle('on');ocultar();}ini=null;};
 g.onpointercancel=()=>ini=null;
 g.onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=video(),y=yt();ocultar();
  if(b.dataset.s){const n=+b.dataset.s;v?v.currentTime+=n:y.seekTo(Math.max(0,y.getCurrentTime()+n),true);}
  else{const p=pausado();v?(p?v.play():v.pause()):(p?y.playVideo():y.pauseVideo());icono(!p);}};
})();
