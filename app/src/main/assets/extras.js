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
player.style.cssText="position:absolute;left:18px;right:18px;height:60px;z-index:20;display:none;padding:8px 12px;color:#fff;background:linear-gradient(90deg,#08209ee0 45%,#08209e00 75%),url(player.jpg) center 35%/cover;border-bottom:4px solid var(--accent)";
const song=document.createElement('div'), artist=document.createElement('div');
for (const line of [song,artist]) line.style.cssText='width:calc(100% - 138px);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:italic bold 17px UI,sans-serif';
artist.style.fontSize='13px';
player.append(song,artist);
const ICONS={
  previous:'M6 5h3v14H6zM20 5v14L9.5 12z', next:'M15 5h3v14h-3zM4 5l10.5 7L4 19z',
  play:'M7 4l13 8-13 8z', pause:'M6 5h4v14H6zM14 5h4v14h-4z'
};
const svg=(name,size)=>'<svg viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="#fff" style="pointer-events:none"><path d="'+ICONS[name]+'"/></svg>';
const control=(icon,command)=>{
  const b=document.createElement('button'); b.type='button'; b.innerHTML=svg(icon,24);
  b.style.cssText='position:absolute;top:8px;right:'+({previous:92,toggle:48,next:4}[command])+'px;width:44px;height:42px;padding:0;background:none;border:0';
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
  player.style.top=(state.dateStyle===1?140:card.offsetTop+card.offsetHeight+14)+'px';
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
    if (node.parentElement?.closest('.drawer-tile,#appList,#appMenu,#player,#full,#lock,#cal,#hud,script,style')) return;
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

  const line=document.createElement('span'); line.id='period'; card.append(line);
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
    const info=document.createElement('div'); info.style.cssText='text-align:center;font-size:18px;margin-top:14px';
    const describe=d=>editDay(d,info,d.toLocaleDateString(locale,{day:'numeric',month:'long'})+' · '+moonName(phase(d)));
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
      if (eventOn(d)) cell.style.boxShadow='inset 0 -5px #ffd84a';
      cell.onclick=()=>describe(d); grid.append(cell);
    }
    describe(month.getMonth()===today.getMonth() && month.getFullYear()===today.getFullYear()?today:month);
    cal.replaceChildren(nav,title,grid,info);
    if (!state.reduced) [...grid.children].forEach((cell,i)=>cell.animate(
      [{opacity:0,transform:'translateY(14px) scale(.85)'},{opacity:1,transform:'none'}],
      {duration:320,delay:i*9,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));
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

  // Passagem de dia, como no jogo
  function playDay() {
    const now=new Date(), locale=english?'en-US':'pt-BR', w=innerWidth, h=innerHeight;
    const cx=w*0.53, cy=h*0.55, dx=w*0.22, dy=h*0.15;
    const screen=document.createElement('div');
    screen.style.cssText='position:fixed;inset:0;z-index:400;overflow:hidden;background:#1a1b29;color:#fff;font-family:UI,sans-serif;font-weight:900';
    const add=(parent,css,html)=>{const d=document.createElement('div'); d.style.cssText='position:absolute;'+css; if (html) d.innerHTML=html; parent.append(d); return d;};
    const band=add(screen,'left:-20%;width:140%;top:'+(cy-h*0.09)+'px;height:'+(h*0.18)+'px;background:#004a9f;transform:rotate(17deg)');
    add(screen,'left:6%;top:'+(h*0.16)+'px;font-size:96px;line-height:1',String(now.getMonth()+1));
    add(screen,'left:28%;top:'+(h*0.18)+'px;font-size:26px',now.getFullYear()+'<br><small>'+now.toLocaleDateString(locale,{month:'long'})+'</small>');
    const strip=add(screen,'inset:0');
    const angle=-Math.atan2(dy,dx)*180/Math.PI;
    add(screen,'left:'+(cx-w)+'px;width:'+(2*w)+'px;top:'+(cy+14)+'px;height:3px;background:#fff;transform:rotate('+angle+'deg)');
    for (let k=-4;k<=4;k++) {
      const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+k,12), x=cx+k*dx, y=cy-k*dy, weekday=d.getDay();
      const mark=weekday===0?'#e8432b':weekday===6?'#2aa8e0':'transparent';
      add(strip,'right:'+(w-x+10)+'px;top:'+(y-44)+'px;font-size:44px;white-space:nowrap',
        d.getDate()+' <small style="font-size:16px;border-bottom:5px solid '+mark+'">'+d.toLocaleDateString(locale,{weekday:'short'}).replace('.','').toUpperCase()+'</small>');
      add(strip,'left:'+(x+18)+'px;top:'+(y+14)+'px;border-radius:50%;line-height:0;padding:2px;border:2px solid '+(k===0?'#fff':'transparent'),
        moon(phase(d),40,'#8d8d99'));
    }
    const rings=[60,100].map(r=>add(screen,'left:'+(cx-40-r)+'px;top:'+(cy-20-r)+'px;width:'+(2*r)+'px;height:'+(2*r)+'px;border-radius:50%;border:'+(r===60?16:8)+'px solid #3d86e6;opacity:0;box-sizing:border-box'));
    document.body.append(screen);
    let done=false;
    const close=()=>{
      if (done) return; done=true;
      screen.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}).onfinish=()=>screen.remove();
    };
    screen.onclick=close;
    // Número grande apagado atrás da lua: dias até a próxima data ou a lua cheia
    let left=0;
    for (let n=1;n<=366 && !left;n++) if (eventOn(new Date(now.getFullYear(),now.getMonth(),now.getDate()+n,12))) left=n;
    if (!left) left=Math.ceil(((0.5-phase(now)+1)%1)*29.53);
    const big=add(screen,'left:'+(cx+dx*0.5)+'px;top:'+(cy-46)+'px;font-size:110px;line-height:1;color:#ffffff1f;rotate:17deg',String(left));
    screen.insertBefore(big,strip);
    if (!state.reduced) {
      const line=add(screen,'left:0;width:100%;top:'+(h*0.45)+'px;height:2px;background:#fff');
      line.animate([{transform:'scaleX(0)',opacity:1},{transform:'scaleX(1)',opacity:1},{transform:'rotate('+angle+'deg)',opacity:0}],{duration:450,fill:'forwards'});
      for (const node of screen.children) if (node!==line) node.animate([{opacity:0},{opacity:1}],{duration:350,delay:200,fill:'backwards'});
      band.animate([{translate:'-30% 0'},{translate:'0 0'}],{duration:500,easing:'ease-out'});
      strip.animate([{transform:'translate('+dx+'px,'+(-dy)+'px)'},{transform:'none'}],
        {duration:380,delay:1050,easing:'cubic-bezier(.45,0,.15,1)',fill:'both'});
      // No fim a faixa cresce, some, e a tela escurece
      band.animate([{transform:'rotate(17deg) scaleY(1)',opacity:1},{transform:'rotate(17deg) scaleY(2.2)',opacity:0}],{duration:450,delay:3700,fill:'forwards'});
      big.animate([{opacity:1},{opacity:0}],{duration:300,delay:3800,fill:'forwards'});
      strip.animate([{opacity:1},{opacity:0}],{duration:350,delay:4200,fill:'forwards'});
    }
    rings.forEach((ring,i)=>ring.animate([{opacity:0,transform:'scale(.3)'},{opacity:.9,transform:'scale(1)',offset:.4},{opacity:0,transform:'scale(1.3)'}],
      {duration:900,delay:1600+i*140,fill:'both'}));
    sound('confirm');
    setTimeout(()=>{if (!done) wipe('diagonal',()=>{done=true; screen.remove();});},state.reduced?2500:4500);
  }
  const checkDay=()=>{
    const today=new Date().toDateString();
    if (document.hidden || state.lastDay===today) return;
    const first=!state.lastDay;
    state.lastDay=today; persist(); update();
    if (!first && state.dayChange!==1) playDay();
  };
  const dayForeground=setForeground;
  setForeground=active=>{dayForeground(active); if (active) checkDay();};
  choice(T('Calendário na 1ª abertura do dia','Calendar on first open of the day'),'dayChange',[[0,T('Sim','On')],[1,T('Não','Off')]],0);
  const preview=document.createElement('button'); preview.type='button'; preview.className='option';
  preview.textContent=T('Ver passagem de dia','Preview day change'); preview.onclick=playDay;
  el('custom').append(preview);

  // Datas marcadas e o painel do dia
  const kinds=[T('Feriado','Holiday'),T('Aniversário','Birthday'),T('Evento','Event')];
  const two=n=>String(n).padStart(2,'0');
  const yearly=d=>two(d.getMonth()+1)+'-'+two(d.getDate());
  const eventOn=d=>(state.events||{})[d.getFullYear()+'-'+yearly(d)] || (state.events||{})[yearly(d)];
  function editDay(d,box,title) {
    const current=eventOn(d);
    const text=document.createElement('p'); text.textContent=title+(current?' · '+current.name:'');
    const name=document.createElement('input'); name.placeholder=T('Nome da data','Name this date'); name.maxLength=24; name.value=current?current.name:'';
    name.style.cssText='width:100%;padding:10px;font-size:18px;user-select:text';
    const kind=document.createElement('select'); kinds.forEach((k,i)=>kind.add(new Option(k,i))); kind.value=current?current.kind:0;
    kind.style.cssText='padding:10px;font-size:16px;margin:8px 8px 0 0';
    const save=value=>{
      const events=Object.assign({},state.events);
      delete events[yearly(d)]; delete events[d.getFullYear()+'-'+yearly(d)];
      // Feriado e aniversário repetem todo ano; evento é só naquele dia
      if (value) events[value.kind===2?d.getFullYear()+'-'+yearly(d):yearly(d)]=value;
      state.events=events; persist(); paint(); draw();
    };
    box.replaceChildren(text,name,kind,
      button(T('Salvar','Save'),()=>{if (name.value.trim()) save({name:name.value.trim(),kind:Number(kind.value)});}));
    if (current) box.append(button(T('Apagar','Delete'),()=>save(null)));
  }
  const hud=document.createElement('div'); hud.id='hud';
  hud.style.cssText='position:absolute;right:0;top:44px;width:232px;height:86px;z-index:20;overflow:hidden;color:#fff;font-family:UI,sans-serif;font-weight:900;text-shadow:0 2px 6px #001a;background:linear-gradient(transparent,#0b2fd0dd 45%,#0b2fd0dd 75%,transparent)';
  card.parentElement.append(hud);
  for (const type of ['pointerdown','pointerup']) hud.addEventListener(type,e=>e.stopPropagation());
  hud.onclick=e=>{e.stopPropagation(); openCal();};
  function paint() {
    const now=new Date(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12), day=today.getDay();
    const event=eventOn(today);
    let left=0, next=null;
    for (let n=1;n<=366 && !next;n++) {
      const d=new Date(today); d.setDate(d.getDate()+n);
      if (eventOn(d)) {next=eventOn(d); left=n;}
    }
    if (!next) left=Math.ceil(((0.5-phase(today)+1)%1)*29.53);
    const add=(css,content)=>{const d=document.createElement('div'); d.style.cssText='position:absolute;white-space:nowrap;'+css; d.textContent=content||''; hud.append(d); return d;};
    hud.replaceChildren();
    const word=event?(event.kind===2?event.name:kinds[event.kind]):(day===0?T('Feriado','Holiday'):'');
    add('left:4px;top:4px;font:italic 900 52px/1 UI,sans-serif;color:#0a1466aa;text-shadow:none',word.toUpperCase());
    add('left:12px;top:12px;font-size:38px;line-height:1',two(today.getDate())+'/'+two(today.getMonth()+1));
    add('left:112px;top:18px;width:36px;height:30px;clip-path:polygon(0 0,100% 0,50% 100%);background:'+(day===0?'#e3203f':day===6?'#1fa6e8':'#0a1466'));
    add('left:115px;top:18px;font-size:17px',today.toLocaleDateString(english?'en-US':'pt-BR',{weekday:'short'}).replace('.',''));
    add('left:12px;right:80px;top:56px;text-align:center;font-size:19px;color:#35f0f5',period(now.getHours())+' · '+el('time').textContent);
    add('left:158px;top:12px;width:34px;text-align:center;font-size:9px;letter-spacing:2px',next?T('LIMITE','LIMIT'):T('CHEIA','FULL'));
    add('left:158px;top:24px;width:34px;text-align:center;font-size:26px;color:#ffe52e',left);
    const orb=add('right:2px;top:24px;line-height:0;border:3px solid #ffd84a;border-radius:50%');
    orb.innerHTML=moon(phase(today),30,'#4a4530');
    if (!state.reduced) {
      const loop={iterations:Infinity,direction:'alternate',easing:'ease-in-out'};
      orb.animate([{boxShadow:'0 0 2px #ffd84a'},{boxShadow:'0 0 18px #ffd84a'}],{duration:1400,...loop});
      const run={iterations:Infinity,easing:'linear'};
      // A palavra fica parada: só as ondas passam por cima dela, como água
      const word=hud.children[0];
      const waves=[['#22b8ff66',24,7,80,2600],['#35e0ff44',34,5,120,4200],['#0a2fd0aa',48,6,60,3400]].map(([color,top,height,period,time])=>{
        const points=[];
        for (let x=0;x<=400;x+=10) points.push(x+'px '+(height+height*Math.sin(2*Math.PI*x/period)).toFixed(1)+'px');
        points.push('400px 100%','0 100%');
        const wave=add('left:'+(-period)+'px;width:400px;top:'+top+'px;height:'+(height*2+10)+'px;background:'+color);
        wave.style.clipPath='polygon('+points.join(',')+')';
        wave.animate([{transform:'translateX(0)'},{transform:'translateX('+period+'px)'}],{duration:time,...run});
        return wave;
      });
      word.after(...waves);
      for (let n=0;n<4;n++) {
        const tri=add('left:0;top:'+(14+n*13)+'px;width:'+(7+n)+'px;height:'+(9+n)+'px;background:#fffc;clip-path:polygon(50% 0,100% 100%,0 100%)');
        tri.animate([{transform:'translateX(-20px) rotate(0)'},{transform:'translateX(250px) rotate(200deg)'}],{duration:4000+n*900,delay:-n*1300,...run});
      }
    }
  }
  const showHud=()=>{
    const reload=state.dateStyle===1;
    hud.style.display=reload?'block':'none'; card.style.display=reload?'none':'';
  };
  choice(T('Data','Date'),'dateStyle',[[0,'Launcher'],[1,'Reload']],0);
  el('custom').lastChild.querySelector('select').addEventListener('change',showHud);
  const enter=()=>{
    if (!state.reduced) hud.animate([{opacity:0,transform:'translateX(100%)'},{opacity:1,transform:'none'}],{duration:550,easing:'cubic-bezier(.2,.8,.2,1)'});
  };
  const hudForeground=setForeground;
  setForeground=active=>{hudForeground(active); if (active) {paint(); enter();}};
  showHud(); paint(); setInterval(paint,60000);
  checkDay(); // só depois que as datas marcadas já existem
}

// Player "Social Link": personagem em camadas e a capa do álbum flutuando
{
  const scene=document.createElement('div');
  scene.style.cssText='position:absolute;inset:0;display:none';
  const layer=css=>{const d=document.createElement('div'); d.style.cssText='position:absolute;'+css; scene.append(d); return d;};
  const loop=(node,frames,time)=>{
    if (!state.reduced) node.animate(frames,{duration:time,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  };
  const water=layer('inset:-4%;background:url(agua.webp) center top/cover');
  const body=layer('left:-23.3%;top:-2.5%;width:120.7%;height:82.2%;background:url(corpo.webp) center/100% 100%');
  // Esconde o corte de baixo do desenho
  layer('left:0;right:0;top:64%;height:40%;background:linear-gradient(transparent,#0a0fa6 40%)');
  // Mão em 11 quadros: 0 segura a carta, 7 aberta, 8 a 10 mexem os dedos
  const hand=layer('left:37%;top:0;width:62.2%;height:41.1%;background:url(maos.webp) 0 0/1100% 100%;pointer-events:none');
  if (!state.reduced) hand.style.transition='left .65s ease,top .65s ease';
  let frame=0, step=1, timer;
  const show=()=>{hand.style.backgroundPositionX=(frame*10)+'%';};
  const pose=open=>{
    clearInterval(timer);
    hand.style.left=open?'49.1%':'37%'; hand.style.top=open?'8.1%':'0';
    hand.style.zIndex=open?1:3;
    if (state.reduced) {frame=open?7:0; show(); return;}
    timer=setInterval(()=>{
      if (!open) {if (frame>0) frame=Math.max(0,Math.min(frame,7)-1); else clearInterval(timer);}
      else if (frame<7) frame++;
      else {if (frame>=10) step=-1; else if (frame<=7) step=1; frame+=step; clearInterval(timer); timer=setInterval(idle,220);}
      show();
    },75);
  };
  const idle=()=>{if (frame>=10) step=-1; else if (frame<=7) step=1; frame+=step; show();};
  const card=layer('left:27.8%;top:20.2%;width:33.3%;height:22%;rotate:-8deg;perspective:700px;display:none;cursor:pointer');
  const picture=document.createElement('div');
  picture.style.cssText='position:absolute;inset:0;border:4px solid #fff;box-shadow:0 10px 28px #0008;background:center/cover';
  card.append(picture); stage.append(scene);
  loop(water,[{transform:'translateX(-2%)'},{transform:'translateX(2%)'}],4200);
  loop(body,[{translate:'-0.3% -0.35%'},{translate:'0.3% 0.35%'}],1600);
  loop(hand,[{translate:'0 -5px'},{translate:'0 5px'}],1900);
  loop(card,[{translate:'0 -10px'},{translate:'0 10px'}],2100);
  const spin=()=>{
    if (!state.reduced) picture.animate(
      [{transform:'rotateY(-720deg) scale(.3)',opacity:0},{transform:'rotateY(0) scale(1.08)',opacity:1,offset:.8},{transform:'none'}],
      {duration:900,easing:'cubic-bezier(.2,.75,.25,1)'});
  };
  card.onclick=()=>{sound('confirm'); spin();};
  let shown=null, wasPlaying=null;
  if (!state.reduced) card.style.transition='left .6s cubic-bezier(.3,.8,.3,1),top .6s cubic-bezier(.3,.8,.3,1),width .6s,height .6s,rotate .6s';
  const base=updateFull;
  updateFull=data=>{
    base(data);
    if (full.style.display==='none') {wasPlaying=null; return;}
    const social=state.playerStyle===1;
    scene.style.display=social?'block':'none';
    cover.style.display=art.style.display=social?'none':'block';
    if (!social) {shown=null; wasPlaying=null; return;}
    card.style.display='block';
    const key=data.title+'|'+data.artist;
    if (data.playing===wasPlaying && key===shown) return;
    wasPlaying=data.playing; shown=key;
    Object.assign(card.style,data.playing
      ?{left:'27.8%',top:'20.2%',width:'33.3%',height:'22%',rotate:'-8deg'}
      :{left:'46.3%',top:'12.2%',width:'22.2%',height:'20.2%',rotate:'-6deg'});
    card.style.zIndex=2; pose(data.playing);
    let image=''; if (data.playing) try { image=Phone.mediaArt(); } catch (e) {}
    picture.style.backgroundImage='url('+(image||'carta.png')+')';
    spin();
  };
}

// Mostrar ou esconder partes da tela inicial
{
  battery.id='battery';
  const style=document.createElement('style');
  style.textContent='.no-time #time,.no-date #date,.no-battery #battery,.no-period #period,.no-player #player,.no-time.no-date.no-battery.no-period .date-card{display:none!important}';
  document.head.append(style);
  const parts=[['time','Mostrar hora','Show time'],['date','Mostrar data','Show date'],['battery','Mostrar bateria','Show battery'],
    ['period','Mostrar lua e período','Show moon and time of day'],['player','Mostrar player','Show player']];
  const apply=()=>{for (const [name] of parts) document.body.classList.toggle('no-'+name,state['hide_'+name]===1);};
  for (const [name,pt,en] of parts) {
    choice(T(pt,en),'hide_'+name,[[0,T('Sim','Yes')],[1,T('Não','No')]],0);
    el('custom').lastChild.querySelector('select').addEventListener('change',apply);
  }
  choice(T('Estilo do player','Player style'),'playerStyle',[[0,'Status'],[1,'Social Link']],0);
  apply();
}
