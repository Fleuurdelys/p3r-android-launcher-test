'use strict';

const english=state.lang==='en';
const T=(pt,en)=>english?en:pt;

// Renomear apps
const baseReceive=receiveApps;
receiveApps=raw=>{
  const list=JSON.parse(raw);
  for (const a of list) { a.original=a.label; a.label=(state.names||{})[a.id]||a.label; }
  baseReceive(JSON.stringify(list));
};

// Opções extras no menu de toque longo
const baseMenu=openAppMenu;
openAppMenu=app=>{
  baseMenu(app);
  const box=document.getElementById('appMenu').firstChild, cancel=box.lastChild;
  const add=(text,action)=>{
    const b=cancel.cloneNode(); b.textContent=text; b.onclick=action; box.insertBefore(b,cancel); return b;
  };
  add(T('Abrir ao tocar no relógio','Open when tapping the clock'),()=>{state.clockApp=app.id; persist(); closeAppMenu();});
  const favorite=(state.favorites||[]).includes(app.id);
  add(favorite?T('Remover dos favoritos','Remove from favorites'):T('Favoritar','Add to favorites'),()=>{
    const list=(state.favorites||[]).filter(id=>id!==app.id);
    if (!favorite) list.push(app.id);
    state.favorites=list; persist(); closeAppMenu(); renderDrawer();
  });
  add(T('Renomear','Rename'),()=>{
    const input=document.createElement('input'); input.value=app.label; input.maxLength=30;
    input.style.cssText='width:100%;font-size:20px;padding:10px;user-select:text';
    box.replaceChildren(input);
    const save=document.createElement('button'); save.type='button'; save.textContent=T('Salvar','Save');
    save.style.cssText=cancel.style.cssText;
    save.onclick=()=>{
      state.names=Object.assign({},state.names);
      const name=input.value.trim();
      if (name && name!==app.original) state.names[app.id]=name; else delete state.names[app.id];
      persist(); closeAppMenu(); Phone.refreshApps();
    };
    box.append(save); input.focus();
  });
  if (english) {
    const en={'Esconder da gaveta':'Hide from drawer','Mostrar na gaveta':'Show in drawer','Desinstalar':'Uninstall','Informações do app':'App info','Cancelar':'Cancel'};
    for (const b of box.querySelectorAll('button')) b.textContent=en[b.textContent]||b.textContent;
  }
};

// Bateria junto do relógio, e toque no relógio como atalho
const card=document.querySelector('.date-card');
const battery=document.createElement('span');
card.append(battery); card.style.pointerEvents='auto'; card.style.zIndex=20;
const showBattery=()=>{
  try { battery.textContent=T('Bateria ','Battery ')+Phone.battery()+'%'; }
  catch (e) { battery.textContent=T('Bateria: falta o Java','Battery: Java missing'); }
};
showBattery(); setInterval(showBattery,30000);
card.addEventListener('pointerdown',e=>e.stopPropagation());
card.addEventListener('click',()=>{
  if (installedById.has(state.clockApp)) {sound('confirm'); Phone.launch(state.clockApp);}
});

// Tamanho dos nomes e quantidade na tela
const sizeStyle=document.createElement('style');
sizeStyle.textContent='.menu-stack .word>svg{scale:var(--name-scale,1)}'+
  '#custom .option select{min-width:92px;height:52px;padding:0 8px;font:italic bold 20px UI,sans-serif;color:#071440;background:#b5f8ff;border:2px solid var(--accent);border-radius:0}';
document.head.append(sizeStyle);
function choice(title,key,options,fallback) {
  const label=document.createElement('label'); label.className='option';
  const span=document.createElement('span'); span.textContent=title;
  const select=document.createElement('select');
  for (const [value,text] of options) select.add(new Option(text,value));
  select.value=state[key]||fallback;
  select.onchange=()=>{state[key]=Number(select.value); persist(); applySize(); renderHome();};
  label.append(span,select); el('custom').append(label);
}
function applySize() {
  document.documentElement.style.setProperty('--name-scale',(state.nameSize||100)/100);
  document.documentElement.style.setProperty('--icon-radius',(state.iconShape||0)+'%');
  clock();
}
sizeStyle.textContent+='img[src^="https://icons.reload.invalid"]{border-radius:var(--icon-radius,0)!important}';
choice(T('Tamanho dos nomes','Name size'),'nameSize',[[80,T('Pequeno','Small')],[90,T('Médio','Medium')],[100,'Normal'],[112,T('Grande','Large')]],100);
choice(T('Formato dos ícones','Icon shape'),'iconShape',[[0,T('Quadrado','Square')],[22,T('Arredondado','Rounded')],[50,T('Círculo','Circle')]],0);
// Pacote de ícones
{
  const label=document.createElement('label'); label.className='option';
  const span=document.createElement('span'); span.textContent=T('Pacote de ícones','Icon pack');
  const select=document.createElement('select'); select.style.maxWidth='45%';
  select.add(new Option(T('Original','Default'),''));
  try {
    for (const [pkg,name] of Object.entries(JSON.parse(Phone.iconPacks()))) select.add(new Option(name,pkg));
    select.value=Phone.iconPack();
  } catch (e) {}
  select.onchange=()=>{Phone.setIconPack(select.value); location.reload();};
  label.append(span,select); el('custom').append(label);
}
choice(T('Formato da hora','Time format'),'hourFormat',[[24,'24h (22:24)'],[12,'12h (10:24 PM)']],24);
choice(T('Apps na tela','Apps on screen'),'perScreen',[[5,'5'],[6,'6'],[7,'7']],7);
systemItem.label=T('Sistema','System');
applySize(); renderHome();

// Idioma
{
  const label=document.createElement('label'); label.className='option';
  const span=document.createElement('span'); span.textContent='Idioma / Language';
  const select=document.createElement('select');
  select.add(new Option('PT-BR','pt')); select.add(new Option('English','en'));
  select.value=english?'en':'pt';
  select.onchange=()=>{state.lang=select.value; persist(); location.reload();};
  label.append(span,select); el('custom').append(label);
}

// Player de música
const access=document.createElement('button'); access.type='button'; access.className='option';
access.textContent=T('Liberar player (notificações)','Allow player (notification access)');
access.onclick=()=>Phone.openNotificationAccess(); el('custom').append(access);
const player=document.createElement('div'); player.id='player';
player.style.cssText="position:absolute;left:18px;right:18px;height:92px;z-index:20;display:none;padding:8px 12px;color:#fff;background:linear-gradient(90deg,#08209ee0 45%,#08209e00 75%),url(player.jpg) center 35%/cover;border-bottom:4px solid var(--accent)";
const song=document.createElement('div'), artist=document.createElement('div');
for (const line of [song,artist]) line.style.cssText='width:62%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:italic bold 17px UI,sans-serif';
artist.style.fontSize='13px';
player.append(song,artist);
const ICONS={
  previous:'M6 5h3v14H6zM20 5v14L9.5 12z', next:'M15 5h3v14h-3zM4 5l10.5 7L4 19z',
  play:'M7 4l13 8-13 8z', pause:'M6 5h4v14H6zM14 5h4v14h-4z'
};
const svg=(name,size)=>'<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="#fff" style="pointer-events:none"><path d="'+ICONS[name]+'"/></svg>';
const control=(icon,command)=>{
  const b=document.createElement('button'); b.type='button'; b.innerHTML=svg(icon,24);
  b.style.cssText='width:48px;height:40px;background:none;border:0;color:#fff;font-size:22px';
  b.onclick=()=>{Phone.mediaControl(command); setTimeout(showMedia,300);};
  player.append(b); return b;
};
control('previous','previous'); const toggle=control('play','toggle'); control('next','next');
for (const type of ['pointerdown','pointerup','click']) player.addEventListener(type,e=>e.stopPropagation());
card.parentElement.append(player);
function showMedia() {
  if (document.hidden) return;
  let data=null;
  try { data=JSON.parse(Phone.media()||'null'); } catch (e) {}
  player.style.display=data?'block':'none';
  if (!data) return;
  player.style.top=(card.offsetTop+card.offsetHeight+14)+'px';
  song.textContent=data.title||''; artist.textContent=data.artist||'';
  toggle.innerHTML=svg(data.playing?'pause':'play',24);
  updateFull(data);
}
// Player em tela cheia
const full=document.createElement('div'); full.id='full';
full.style.cssText='position:fixed;inset:0;z-index:200;display:none;overflow:hidden;background:#0011a8;color:#fff;touch-action:none';
// A arte e a capa usam as mesmas medidas da imagem (1080 x 1636).
const stage=document.createElement('div');
stage.style.cssText='position:relative;width:100%;aspect-ratio:1080/1636';
// A capa fica atrás do desenho e aparece pelo recorte transparente.
const cover=document.createElement('div'), art=document.createElement('div');
cover.style.cssText='position:absolute;left:16%;top:23%;width:68%;height:23.5%;background:#fff center/cover';
art.style.cssText='position:absolute;inset:0;background:url(full.png) top/100% 100%';
stage.append(cover,art);
const info=document.createElement('div');
info.style.cssText='position:absolute;left:0;right:0;bottom:40px;padding:0 24px;text-align:center;font-family:UI,sans-serif;font-style:italic;text-shadow:0 2px 8px #000a';
const bigSong=document.createElement('h2'), bigArtist=document.createElement('p'), buttons=document.createElement('div');
buttons.style.cssText='display:flex;justify-content:center;gap:40px';
const bigButton=(icon,size,action)=>{
  const b=document.createElement('button'); b.type='button'; b.innerHTML=svg(icon,size);
  b.style.cssText='width:64px;height:64px;padding:0;background:none;border:0';
  b.onclick=action; buttons.append(b); return b;
};
const send=command=>()=>{Phone.mediaControl(command); setTimeout(showMedia,300);};
bigButton('previous',34,send('previous'));
const bigToggle=bigButton('play',48,send('toggle'));
bigButton('next',34,send('next'));
info.append(bigSong,bigArtist,buttons);
const back=document.createElement('button'); back.type='button';
back.style.cssText='position:absolute;top:36px;left:20px;background:#071052;color:#fff;border:0;border-bottom:3px solid var(--accent);padding:10px 18px;font:italic bold 18px UI,sans-serif';
full.append(stage,info,back);
document.body.append(full);

let lastSong=null;
function updateFull(data) {
  if (full.style.display==='none') return;
  bigSong.textContent=data.title||''; bigArtist.textContent=data.artist||'';
  bigToggle.innerHTML=svg(data.playing?'pause':'play',48);
  const key=data.title+'|'+data.artist;
  if (key!==lastSong) {
    lastSong=key;
    let image=''; try { image=Phone.mediaArt(); } catch (e) {}
    cover.style.backgroundImage=image?'url('+image+')':'none';
  }
}

// Transições: a seta abre, o corte diagonal fecha
let moving=false;
function wipe(kind,swap) {
  if (moving) return;
  if (state.reduced) {swap(); return;}
  moving=true;
  const arrow=kind==='arrow';
  const layer=document.createElement('div'), shape=document.createElement('div');
  layer.style.cssText='position:fixed;inset:0;z-index:300;overflow:hidden;filter:drop-shadow(0 0 0 var(--accent)) drop-shadow('+(arrow?'0 -14px':'-14px 0')+' 0 #35d6ff88)';
  shape.style.cssText='position:absolute;background:#071052;'+(arrow
    ?'left:0;width:100%;top:-25%;height:150%;clip-path:polygon(0 12%,50% 0,100% 12%,100% 88%,50% 100%,0 88%)'
    :'top:0;height:100%;left:-40%;width:180%;clip-path:polygon(22% 0,100% 0,78% 100%,0 100%)');
  layer.append(shape); document.body.append(layer);
  const axis=arrow?'translateY(':'translateX(';
  const move=(from,to)=>shape.animate([{transform:axis+from+')'},{transform:axis+to+')'}],{duration:280,easing:'ease-in-out',fill:'forwards'});
  move('100%','0%').onfinish=()=>{swap(); move('0%','-100%').onfinish=()=>{layer.remove(); moving=false;};};
}
function openFull() {
  sound('confirm');
  wipe('arrow',()=>{full.style.display='block'; lastSong=null; back.textContent=T('‹ Início','‹ Home'); showMedia();});
}
function closeFull() { sound('back'); wipe('diagonal',()=>{full.style.display='none';}); }
back.onclick=closeFull;
player.addEventListener('click',e=>{if (!e.target.closest('button')) openFull();});
const baseBack=goBack;
goBack=()=>{if (full.style.display!=='none') closeFull(); else baseBack();};
const baseHome=goHome;
goHome=()=>{full.style.display='none'; baseHome();};

showMedia(); setInterval(showMedia,1500);

// Português
const words=english?{}:{'System':'Sistema','Back':'Voltar','‹ Back':'‹ Voltar','‹ System':'‹ Sistema','‹ Home':'‹ Início','‹ Pages':'‹ Páginas',
'Customization':'Personalizar','Apps':'Apps','App drawer':'Gaveta','Default home app':'Launcher padrão','Find an app':'Buscar app',
'Recently used':'Usados há pouco','Accent color':'Cor de destaque','Custom hex':'Cor personalizada','Enable app drawer':'Ativar gaveta',
'Show app drawer button on Home':'Botão da gaveta no início','Swipe up to open app drawer':'Deslizar para cima abre a gaveta',
'Show recently used apps':'Mostrar recentes','Number of recent apps':'Quantidade de recentes','Android usage access':'Acesso de uso do Android',
'Home pages':'Páginas iniciais','+ Add page':'+ Nova página','Show on this page':'Mostrar nesta página','Remove page':'Remover página',
'Keep page':'Manter página','Remove':'Remover','Command':'Comando','Hold for System':'Segure para Sistema','Open System':'Abrir Sistema',
'Swipe up for apps · Down to select':'Deslize: cima abre, baixo seleciona','Swipe to select · Tap to open':'Deslize e toque para abrir',
'Background animation':'Animação de fundo','Reduced motion':'Menos movimento','App icons':'Ícones','Navigation sounds':'Sons do menu',
'Background sound':'Música de fundo','App icons on home':'Ícones no início',
'Android usage access is on.':'O acesso de uso do Android está ativado.',
'Recents use launches from Reload Home. Enable Android usage access to include apps opened elsewhere.':'Os recentes mostram o que você abre por aqui. Ative o acesso de uso do Android para incluir apps abertos por fora.',
'ON':'SIM','OFF':'NÃO','No matching apps.':'Nenhum app encontrado.'};
function translate(node) {
  if (node.nodeType===3) {
    if (node.parentElement?.closest('.drawer-tile,#appList,#appMenu,#player,#full,#lock,#cal,script,style')) return;
    const t=node.data.trim();
    const hidden=english && t.match(/^Ver escondidos \((\d+)\)$/);
    const out=hidden?'Show hidden ('+hidden[1]+')':english&&t==='Ocultar escondidos'?'Hide hidden apps':words[t] || (!english && t.startsWith('Open ')?'Abrir '+(words[t.slice(5)]||t.slice(5)):null);
    if (out && out!==t) node.data=node.data.replace(t,out);
  } else node.childNodes.forEach(translate);
}
translate(document.body);
new MutationObserver(list=>{
  for (const m of list) if (m.type==='characterData') translate(m.target); else m.addedNodes.forEach(translate);
}).observe(document.body,{subtree:true,childList:true,characterData:true});
if (!english) el('drawerSearch').placeholder=el('filter').placeholder='Buscar app';

// Apps escondidos, protegidos por digital ou senha
let lockPanel=null, lockChoosing=false, lockListOpen=false;
function closeLock() { lockPanel?.remove(); lockPanel=null; lockListOpen=false; }
function lockScreen(title) {
  closeLock();
  lockPanel=document.createElement('div'); lockPanel.id='lock';
  lockPanel.style.cssText='position:fixed;inset:0;z-index:150;overflow:auto;padding:48px 24px;background:#071052;color:#fff;font-family:UI,sans-serif';
  const h=document.createElement('h2'); h.textContent=title; lockPanel.append(h);
  lockButton(T('‹ Voltar','‹ Back'),closeLock);
  document.body.append(lockPanel);
}
function lockButton(text,action) {
  const b=document.createElement('button'); b.type='button'; b.textContent=text; b.onclick=action;
  b.style.cssText='display:block;width:100%;margin:10px 0;padding:14px;background:#17246f;color:#fff;border:0;border-bottom:3px solid var(--accent);font:italic bold 18px UI,sans-serif';
  lockPanel.append(b); return b;
}
function lockInput(hint) {
  const i=document.createElement('input'); i.type='password'; i.placeholder=hint;
  i.style.cssText='width:100%;margin:8px 0;padding:12px;font-size:20px;user-select:text';
  lockPanel.append(i); return i;
}
function createPassword() {
  lockScreen(T('Criar senha','Create password'));
  const first=lockInput(T('Senha (4 ou mais)','Password (4 or more)')), again=lockInput(T('Repita a senha','Repeat password'));
  const save=lockButton(T('Salvar','Save'),()=>{
    if (first.value.length<4 || first.value!==again.value) {save.textContent=T('Senhas curtas ou diferentes','Too short or different'); return;}
    Phone.setPassword(first.value); showHiddenList();
  });
}
function openHidden() {
  const mode=Phone.lockMode();
  if (mode==='device' && Phone.hasDeviceLock()) {lockChoosing=false; lockScreen(T('Apps escondidos','Hidden apps')); lockButton(T('Desbloquear','Unlock'),()=>Phone.unlockDevice()); Phone.unlockDevice();}
  else if (mode==='password') {
    lockScreen(T('Digite a senha','Enter password'));
    const input=lockInput(T('Senha','Password'));
    const enter=lockButton(T('Entrar','Unlock'),()=>{
      if (Phone.checkPassword(input.value)) showHiddenList(); else {input.value=''; enter.textContent=T('Senha errada','Wrong password');}
    });
  } else if (mode==='' && Phone.hasDeviceLock()) {
    lockScreen(T('Como proteger?','How to protect?'));
    lockButton(T('Digital / bloqueio do celular','Fingerprint / screen lock'),()=>{lockChoosing=true; Phone.unlockDevice();});
    lockButton(T('Criar uma senha','Create a password'),createPassword);
  } else if (mode==='') createPassword();
  else {lockScreen(T('Ative o bloqueio de tela do celular','Turn on your screen lock'));}
}
function unlocked() {
  if (!lockPanel) return;
  if (lockChoosing) {Phone.useDeviceLock(); lockChoosing=false;}
  showHiddenList();
}
function showHiddenList() {
  lockScreen(T('Apps escondidos','Hidden apps')); lockListOpen=true;
  const list=apps.filter(isHidden);
  if (!list.length) lockPanel.append(T('Nenhum app escondido. Segure um app na gaveta para esconder.','No hidden apps. Hold an app in the drawer to hide it.'));
  for (const app of list) {
    lockButton(app.label+' · '+T('mostrar','unhide'),()=>{
      state.hiddenApps=state.hiddenApps.filter(id=>id!==app.id); persist(); renderDrawer(); showHiddenList();
    });
    lockButton(T('Abrir ','Open ')+app.label,()=>Phone.launch(app.id)).style.background='none';
  }
}
{
  const entry=document.createElement('button'); entry.type='button'; entry.className='option';
  entry.textContent=T('Apps escondidos','Hidden apps'); entry.onclick=openHidden;
  el('drawerSettings').append(entry);
  const lockBack=goBack;
  goBack=()=>{if (lockPanel) closeLock(); else lockBack();};
  const lockHome=goHome;
  goHome=()=>{closeLock(); lockHome();};
  const lockForeground=setForeground;
  setForeground=active=>{if (!active && lockListOpen) closeLock(); lockForeground(active);};
}

// Fluidez: a busca espera você parar de digitar, e a gaveta entra suavemente
{
  const search=el('drawerSearch'), type=search.oninput; let wait;
  search.oninput=e=>{clearTimeout(wait); wait=setTimeout(()=>type.call(search,e),120);};
  const style=document.createElement('style');
  style.textContent='.touch-fx :is(.drawer-tile,#player button,#full button){transition:transform .12s ease-out}.touch-fx :is(.drawer-tile,#player button,#full button):active{transform:scale(.9)}';
  document.head.append(style);
  const open=openDrawer;
  openDrawer=()=>{
    open();
    if (!state.reduced) el('drawerGroups').animate(
      [{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
  };
}

// Reação ao toque: desligada por padrão, ainda em teste
{
  const apply=()=>document.body.classList.toggle('touch-fx',state.touchFx===1);
  choice(T('Reação ao toque (TESTE)','Touch feedback (TEST)'),'touchFx',[[0,T('Não','Off')],[1,T('Sim','On')]],0);
  el('custom').lastChild.querySelector('select').addEventListener('change',apply);
  apply();
}

// Tempo da música na tela cheia, no espaço abaixo dos botões
{
  const bar=document.createElement('div');
  bar.style.cssText='position:absolute;left:24px;right:24px;bottom:12px;display:flex;align-items:center;gap:10px;font:bold 12px UI,sans-serif';
  const now=document.createElement('span'), end=document.createElement('span');
  const track=document.createElement('div'), fill=document.createElement('div');
  track.style.cssText='flex:1;height:4px;background:#ffffff40';
  fill.style.cssText='width:0;height:100%;background:var(--accent)';
  track.append(fill); bar.append(now,track,end); full.append(bar);
  const clockText=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
  const tick=()=>{
    if (full.style.display==='none' || document.hidden) return;
    let data=null; try { data=JSON.parse(Phone.media()||'null'); } catch (e) {}
    bar.style.visibility=data&&data.duration>0?'visible':'hidden';
    if (!data || !(data.duration>0)) return;
    const at=Math.min(data.position,data.duration);
    now.textContent=clockText(at); end.textContent=clockText(data.duration);
    fill.style.width=(at/data.duration*100)+'%';
  };
  setInterval(tick,500);
}

// Calendário com fases da lua e período do dia
{
  // 0 = nova, 0.5 = cheia
  const phase=d=>{const p=((d-Date.UTC(2000,0,6,18,14))/86400000/29.530588853)%1; return p<0?p+1:p;};
  const moonName=p=>[T('Lua nova','New moon'),T('Crescente','Waxing crescent'),T('Quarto crescente','First quarter'),T('Crescente gibosa','Waxing gibbous'),
    T('Lua cheia','Full moon'),T('Minguante gibosa','Waning gibbous'),T('Quarto minguante','Last quarter'),T('Minguante','Waning crescent')][Math.round(p*8)%8];
  const moon=(p,size,dark)=>{
    const q=p<0.5?p:1-p, rx=Math.abs(Math.cos(2*Math.PI*q))*10;
    return '<svg viewBox="-11 -11 22 22" width="'+size+'" height="'+size+'" style="vertical-align:middle"><circle r="10" fill="'+dark+'"/>'+
      '<path transform="scale('+(p<0.5?1:-1)+',1)" d="M0,-10A10,10 0 0 1 0,10A'+rx+',10 0 0 '+(q<0.25?0:1)+' 0,-10Z" fill="#ffd84a"/></svg>';
  };
  const period=h=>h<5?T('Madrugada','Late night'):h<12?T('Manhã','Morning'):h<18?T('Tarde','Afternoon'):T('Noite','Evening');

  const line=document.createElement('span'); card.append(line);
  const update=()=>{const d=new Date(); line.innerHTML=moon(phase(d),14,'#071440')+' '+period(d.getHours());};
  update(); setInterval(update,60000);

  const cal=document.createElement('div'); cal.id='cal';
  cal.style.cssText='position:fixed;inset:0;z-index:180;display:none;overflow:auto;padding:40px 14px;background:linear-gradient(#1668d8,#061a8c 60%,#030a4a);color:#fff;font-family:UI,sans-serif;font-style:italic';
  document.body.append(cal);
  let month;
  const button=(text,action)=>{
    const b=document.createElement('button'); b.type='button'; b.textContent=text; b.onclick=action;
    b.style.cssText='background:#071052;color:#fff;border:0;border-bottom:3px solid var(--accent);padding:10px 18px;font:italic bold 18px UI,sans-serif';
    return b;
  };
  function draw() {
    const today=new Date(), locale=english?'en-US':'pt-BR';
    const title=document.createElement('h2'); title.textContent=month.toLocaleDateString(locale,{month:'long',year:'numeric'});
    const nav=document.createElement('div'); nav.style.cssText='display:flex;justify-content:space-between';
    const go=n=>()=>{month=new Date(month.getFullYear(),month.getMonth()+n,1); sound('confirm'); draw();};
    nav.append(button('‹',go(-1)),button(T('Fechar','Close'),closeCal),button('›',go(1)));
    const grid=document.createElement('div'); grid.style.cssText='display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center';
    const info=document.createElement('p'); info.style.cssText='text-align:center;font-size:18px';
    const describe=d=>{info.textContent=d.toLocaleDateString(locale,{day:'numeric',month:'long'})+' · '+moonName(phase(d));};
    for (let i=0;i<7;i++) {
      const head=document.createElement('b'); head.textContent=new Date(2023,0,1+i).toLocaleDateString(locale,{weekday:'narrow'});
      head.style.color=i===0?'#ff6b9d':'#7ff3ff'; grid.append(head);
    }
    for (let i=0;i<month.getDay();i++) grid.append(document.createElement('span'));
    const days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
    for (let n=1;n<=days;n++) {
      const d=new Date(month.getFullYear(),month.getMonth(),n,12), cell=document.createElement('button');
      cell.type='button'; cell.innerHTML=n+'<br>'+moon(phase(d),16,'#1d2a6e');
      const isToday=d.toDateString()===today.toDateString();
      cell.style.cssText='padding:8px 0;border:0;color:'+(d.getDay()===0?'#ff6b9d':'#fff')+';font:italic bold 17px UI,sans-serif;background:'+(isToday?'var(--accent)':'#07105299');
      cell.onclick=()=>describe(d); grid.append(cell);
    }
    describe(month.getMonth()===today.getMonth() && month.getFullYear()===today.getFullYear()?today:month);
    cal.replaceChildren(nav,title,grid,info);
  }
  function openCal() {
    const d=new Date(); month=new Date(d.getFullYear(),d.getMonth(),1);
    sound('confirm'); wipe('arrow',()=>{draw(); cal.style.display='block';});
  }
  function closeCal() { sound('back'); wipe('diagonal',()=>{cal.style.display='none';}); }
  // Tocar na data abre o calendário; a hora continua abrindo o atalho
  for (const target of [el('date'),line]) target.addEventListener('click',e=>{e.stopPropagation(); openCal();});
  const calBack=goBack;
  goBack=()=>{if (cal.style.display!=='none') closeCal(); else calBack();};
  const calHome=goHome;
  goHome=()=>{cal.style.display='none'; calHome();};
}
