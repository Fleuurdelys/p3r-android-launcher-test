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
'ON':'ATIVADO','OFF':'DESATIVADO','No matching apps.':'Nenhum app encontrado.'};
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
  lockPanel.style.background='linear-gradient(160deg,#1668d8,#0a1a8c 45%,#05092f)';
  const back=lockButton(T('‹ Voltar','‹ Back'),closeLock); back.style.width='auto'; back.style.margin='0 0 20px';
  const h=document.createElement('h2'); h.textContent=title;
  h.style.cssText='display:inline-block;margin:0 0 24px;padding:10px 28px 10px 18px;background:#fff;color:#071052;font:italic 900 26px UI,sans-serif;border-bottom:5px solid var(--accent);clip-path:polygon(0 0,100% 0,92% 100%,0 100%)';
  lockPanel.append(document.createElement('br'),h,document.createElement('br'));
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
  const make=(tag,css,text)=>{const n=document.createElement(tag); n.style.cssText=css; if (text!==undefined) n.textContent=text; return n;};
  const small=(text,color,action)=>{
    const b=make('button','flex:1;padding:11px;border:0;color:#fff;font:italic 900 16px UI,sans-serif;background:'+color,text);
    b.type='button'; b.onclick=action; return b;
  };
  if (!list.length) lockPanel.append(make('p','text-align:center',T('Nenhum app escondido. Segure um app na gaveta para esconder.','No hidden apps. Hold an app in the drawer to hide it.')));
  for (const app of list) {
    const item=make('div','margin:0 0 14px;padding:14px;background:#071052cc;border-left:5px solid var(--accent)');
    const top=make('div','display:flex;align-items:center;gap:14px;margin-bottom:12px');
    const icon=make('img','width:48px;height:48px'); icon.src=iconURL(app.id); icon.alt='';
    top.append(icon,make('b','font:italic 900 18px UI,sans-serif',app.label));
    const row=make('div','display:flex;gap:10px');
    row.append(small(T('Abrir','Open'),'#1d3fc4',()=>Phone.launch(app.id)),small(T('Mostrar','Unhide'),'#0d8fb8',()=>confirmUnhide(app)));
    item.append(top,row); lockPanel.append(item);
  }
  function confirmUnhide(app) {
    const shade=make('div','position:fixed;inset:0;display:flex;align-items:center;padding:24px;background:#000b');
    const box=make('div','width:100%;padding:20px;background:#071052;border-top:5px solid var(--accent)');
    const row=make('div','display:flex;gap:10px');
    box.append(make('p','font:italic 900 19px UI,sans-serif;margin:0 0 18px',T('Mostrar "'+app.label+'" de novo na gaveta?','Show "'+app.label+'" in the drawer again?')),row);
    row.append(small(T('Cancelar','Cancel'),'#3a4070',()=>shade.remove()),small(T('Sim, mostrar','Yes, show'),'#0d8fb8',()=>{
      state.hiddenApps=state.hiddenApps.filter(id=>id!==app.id); persist(); renderDrawer(); showHiddenList();
    }));
    shade.append(box); lockPanel.append(shade);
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
    const today=new Date(), locale=english?'en-US':'pt-BR', y=month.getFullYear(), m=month.getMonth();
    cal.style.background='radial-gradient(circle at 25% 42%,#1f7fe0 0,#0a3fc0 45%,#04168a 68%,#35d8ff 68.5%,#eafaff 74%)';
    const make=(tag,css,text)=>{const n=document.createElement(tag); n.style.cssText=css; if (text!==undefined) n.textContent=text; return n;};
    const head=make('div','position:relative;height:170px;text-shadow:3px 3px 0 #06105a');
    head.append(make('div','position:absolute;left:0;top:0;font-size:34px;font-weight:900','CALENDAR'),
      make('div','position:absolute;left:0;right:0;top:4px;text-align:center;font-size:150px;line-height:1;font-weight:900;color:#06157a;text-shadow:none',m+1),
      make('div','position:absolute;left:96px;top:36px;letter-spacing:6px;font-weight:900',y));
    for (const [n,side,arrow] of [[-1,'left','◁'],[1,'right','▷']]) {
      const b=make('button','position:absolute;top:86px;'+side+':0;background:none;border:0;color:#fff;font:italic 900 46px UI,sans-serif;text-shadow:3px 3px 0 #06105a');
      const num=String((m+n+12)%12+1);
      b.textContent=n<0?num+' '+arrow:arrow+' '+num;
      b.onclick=()=>{month=new Date(y,m+n,1); sound('confirm'); draw();};
      head.append(b);
    }
    const grid=make('div','display:grid;grid-template-columns:repeat(7,1fr);row-gap:10px;text-align:center');
    const color=w=>w===0?'#ff3b52':w===6?'#35f0f5':'#fff';
    for (let i=0;i<7;i++) grid.append(make('b','font-size:13px;color:'+color(i),
      new Date(2023,0,1+i).toLocaleDateString(locale,{weekday:'short'}).replace('.','').toUpperCase()));
    for (let i=0;i<month.getDay();i++) grid.append(make('span',''));
    const info=make('div','text-align:center;font-size:17px;margin:14px 0');
    const describe=d=>editDay(d,info,d.toLocaleDateString(locale,{day:'numeric',month:'long'})+' · '+moonName(phase(d)));
    const days=new Date(y,m+1,0).getDate();
    for (let n=1;n<=days;n++) {
      const d=new Date(y,m,n,12), event=eventOn(d), isToday=d.toDateString()===today.toDateString();
      const cell=make('button','position:relative;height:44px;padding:0;border:0;background:none;font:italic 700 24px UI,sans-serif;color:'+color(d.getDay()));
      if (event) cell.append(make('i','position:absolute;left:50%;top:1px;width:42px;height:42px;margin-left:-21px;border-radius:50%;background:'+['#e8a23acc','#ff4fd0cc','#9fc4ffaa'][event.kind]));
      if (isToday) cell.append(make('i','position:absolute;left:50%;top:-4px;width:52px;height:50px;margin-left:-26px;background:#ff3fd0;clip-path:polygon(62% 0,100% 80%,0 100%)'),
        make('i','position:absolute;left:50%;top:2px;width:36px;height:36px;margin-left:-20px;border:2px solid #ffd84a;border-radius:50%'));
      cell.append(make('span','position:relative',n));
      if (event) cell.append(make('i','position:absolute;left:50%;bottom:2px;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:#fff'));
      cell.onclick=()=>describe(d); grid.append(cell);
    }
    describe(m===today.getMonth() && y===today.getFullYear()?today:month);
    const close=button(T('‹ Fechar','‹ Close'),closeCal); close.style.display='block';
    cal.replaceChildren(head,grid,info,close);
    if (!state.reduced) {
      head.animate([{opacity:0,translate:'0 -30px'},{opacity:1,translate:'0 0'}],{duration:380,easing:'ease-out'});
      [...grid.children].forEach((c,i)=>c.animate([{opacity:0,translate:'-18px 8px'},{opacity:1,translate:'0 0'}],
        {duration:300,delay:i*9,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));
    }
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
    if (!state.reduced) {
      [...strip.children].forEach((n,i)=>n.animate([{opacity:0,scale:.2},{opacity:1,scale:1}],
        {duration:420,delay:250+i*40,easing:'cubic-bezier(.2,1.6,.4,1)',fill:'backwards'}));
      for (let n=0;n<14;n++) {
        const a=n/14*Math.PI*2, size=8+n%3*5;
        const piece=add(screen,'left:'+(cx-30)+'px;top:'+(cy-20)+'px;width:'+size+'px;height:'+size+'px;opacity:0;background:'+['#3d86e6','#35f0f5','#ffd84a'][n%3]+';clip-path:polygon(50% 0,100% 100%,0 100%)');
        piece.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translate('+Math.cos(a)*w*.45+'px,'+Math.sin(a)*w*.45+'px) rotate(320deg)'}],
          {duration:1100,delay:1700,easing:'cubic-bezier(.15,.7,.3,1)'});
      }
      screen.animate([{scale:1},{scale:1.06}],{duration:5000,easing:'ease-out',fill:'forwards'});
    }
    sound('confirm');
    setTimeout(()=>{if (!done) wipe('diagonal',()=>{done=true; screen.remove();});},state.reduced?2500:4800);
  }
  const checkDay=()=>{
    const today=new Date().toDateString();
    if (state.lastDay===today) return;
    const first=!state.lastDay;
    state.lastDay=today; persist(); update();
    if (!first && state.dayChange!==1) playDay();
  };
  const dayForeground=setForeground;
  setForeground=active=>{dayForeground(active); if (active) setTimeout(checkDay,350);};
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) checkDay();});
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
    const event=eventOn(today), dark=now.getHours()===0;
    let left=0, next=null;
    for (let n=1;n<=366 && !next;n++) {
      const d=new Date(today); d.setDate(d.getDate()+n);
      if (eventOn(d)) {next=eventOn(d); left=n;}
    }
    if (!next) left=Math.ceil(((0.5-phase(today)+1)%1)*29.53);
    const add=(css,content,parent=hud)=>{const d=document.createElement('div'); d.style.cssText='position:absolute;white-space:nowrap;'+css; d.textContent=content??''; parent.append(d); return d;};
    hud.replaceChildren(); hud.style.background='none';
    const back=add('inset:0;background:linear-gradient(transparent,'+(dark?'#2f9a10ee':'#0b2fd0ee')+' 30%,'+(dark?'#2f9a10ee':'#0b2fd0ee')+' 70%,transparent)');
    back.style.webkitMaskImage='linear-gradient(90deg,transparent,#000 22%,#000 90%,transparent)';
    const wave=(color,top,period,height,time,dir,shift=0)=>{
      const points=[];
      for (let x=0;x<=520;x+=10) points.push(x+'px '+(height+height*Math.sin(2*Math.PI*(x+shift)/period)).toFixed(1)+'px');
      points.push('520px '+(height*2+14)+'px','0 '+(height+14)+'px');
      const w=add('left:'+(-period)+'px;top:'+top+'px;width:520px;height:'+(height*2+16)+'px;background:'+color,'',back);
      w.style.clipPath='polygon('+points.join(',')+')';
      if (!state.reduced) w.animate([{transform:'translateX('+(dir<0?period:0)+'px)'},{transform:'translateX('+(dir<0?0:period)+'px)'}],{duration:time,iterations:Infinity});
    };
    wave(dark?'#8fe33a99':'#1d7bff99',12,200,13,5200,-1);
    const word=dark?T('Hora Sombria','Dark Hour'):event?(event.kind===0?T('Feriado','Holiday'):event.name):day%6===0?T('Final de Semana','Weekend'):T('Dia da Semana','Weekday');
    add('left:0;top:4px','',hud).innerHTML='<svg width="232" height="64"><text x="6" y="54" textLength="220" lengthAdjust="spacingAndGlyphs" style="font:900 58px UI,sans-serif" fill="'+(dark?'#2c8a14':'#0a1a8a')+'"></text></svg>';
    hud.lastChild.querySelector('text').textContent=word.toUpperCase();
    const front=add('inset:0;overflow:hidden;opacity:.6');
    front.style.webkitMaskImage=back.style.webkitMaskImage;
    const hold=back.append.bind(back); back.append=n=>front.append(n);
    wave(dark?'#b6f25a':'#2fb4ff',12,200,13,5200,-1,100);
    back.append=hold;
    add('left:12px;top:10px;font-size:36px;line-height:1',today.getDate()+'/'+(today.getMonth()+1));
    add('left:112px;top:14px;width:40px;height:34px;clip-path:polygon(0 0,100% 0,50% 100%);background:'+(day===0||dark?'#e3203f':day===6?'#e3503f':'#06103f'));
    add('left:118px;top:15px;font-size:16px',today.toLocaleDateString(english?'en-US':'pt-BR',{weekday:'short'}).replace('.','').replace(/^./,c=>c.toUpperCase()));
    add('left:4px;width:150px;top:52px;text-align:center;font-size:19px;color:'+(dark?'#7dff6a':'#35f0f5'),dark?T('Hora Sombria','Dark Hour'):period(now.getHours())+' · '+el('time').textContent);
    add('left:156px;top:10px;width:38px;text-align:center;font-size:9px;letter-spacing:2px;color:'+(dark?'#ffe52e':'#fff'),next?T('LIMITE','LIMIT'):T('CHEIA','FULL'));
    add('left:156px;top:22px;width:38px;text-align:center;font-size:27px;color:#ffe52e',left);
    const orb=add('right:3px;top:18px;line-height:0;border-radius:50%');
    orb.innerHTML=moon(phase(today),34,dark?'#22231f':'#4a4530');
    if (!state.reduced) orb.animate([{boxShadow:'0 0 3px #ffe52e'},{boxShadow:'0 0 16px #ffe52e'}],{duration:1500,iterations:Infinity,direction:'alternate'});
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
  showHud(); paint(); setInterval(paint,20000);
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

// Sim/Não viram um botão de ligar e desligar
for (const select of el('custom').querySelectorAll('select')) {
  const texts=[...select.options].map(o=>o.text);
  if (texts.length!==2 || !texts.every(t=>['Sim','Não','Yes','No','On','Off'].includes(t))) continue;
  const button=document.createElement('button'); button.type='button';
  const isOn=()=>['Sim','Yes','On'].includes(select.selectedOptions[0].text);
  const paint=()=>{
    button.textContent=isOn()?T('ATIVADO','ON'):T('DESATIVADO','OFF');
    button.style.cssText='flex:none;min-width:120px;padding:10px 12px;border:0;font:italic 900 15px UI,sans-serif;transform:skewX(-8deg);'+
      (isOn()?'background:#9ffcff;color:#071052;border-right:5px solid var(--accent)':'background:#ffffff22;color:#fff');
  };
  button.onclick=e=>{
    e.preventDefault(); select.selectedIndex=1-select.selectedIndex;
    select.dispatchEvent(new Event('change')); sound('confirm'); paint();
  };
  select.style.display='none'; select.after(button); paint();
}

// Menu do toque longo organizado em blocos
{
  const paths=['M3 3l18 18M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z','M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13','M12 11v6M12 7h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
    'M12 7v5l4 2M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z','M12 3l3 6 6 1-4.500 4.500 1 6.500-5.500-3-5.500 3 1-6.500L3 10l6-1z','M4 20h4L20 8l-4-4L4 16z'];
  const base=openAppMenu;
  openAppMenu=app=>{
    base(app);
    const box=document.getElementById('appMenu').firstChild, buttons=[...box.querySelectorAll('button')], cancel=buttons.pop();
    const head=document.createElement('div'); head.style.cssText='display:flex;align-items:center;gap:14px;margin-bottom:16px';
    const icon=document.createElement('img'); icon.src=iconURL(app.id); icon.alt=''; icon.style.cssText='width:52px;height:52px';
    const title=box.querySelector('h2'); title.style.cssText='margin:0;font:italic 900 22px UI,sans-serif'; head.append(icon,title);
    const grid=document.createElement('div'); grid.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:8px';
    buttons.forEach((b,i)=>{
      const text=b.textContent;
      b.style.cssText='display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 4px;border:0;border-bottom:3px solid var(--accent);color:#fff;font:italic bold 13px UI,sans-serif;text-align:center;background:'+(i===1?'#7a1438':'#17246f');
      b.innerHTML='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2"><path d="'+paths[i]+'"/></svg>';
      b.append(text); grid.append(b);
    });
    cancel.style.cssText='display:block;width:100%;margin-top:12px;padding:13px;border:0;background:#fff;color:#071052;font:italic 900 17px UI,sans-serif';
    box.replaceChildren(head,grid,cancel);
    if (!state.reduced) box.animate([{transform:'translateY(100%)'},{transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'});
  };
}
