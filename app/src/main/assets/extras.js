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
function applySize() { document.documentElement.style.setProperty('--name-scale',(state.nameSize||100)/100); }
choice(T('Tamanho dos nomes','Name size'),'nameSize',[[80,T('Pequeno','Small')],[90,T('Médio','Medium')],[100,'Normal'],[112,T('Grande','Large')]],100);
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
const control=(icon,command)=>{
  const b=document.createElement('button'); b.type='button'; b.textContent=icon;
  b.style.cssText='width:48px;height:40px;background:none;border:0;color:#fff;font-size:22px';
  b.onclick=()=>{Phone.mediaControl(command); setTimeout(showMedia,300);};
  player.append(b); return b;
};
control('⏮\uFE0E','previous'); const toggle=control('▶\uFE0E','toggle'); control('⏭\uFE0E','next');
for (const type of ['pointerdown','pointerup','click']) player.addEventListener(type,e=>e.stopPropagation());
card.parentElement.append(player);
function showMedia() {
  let data=null;
  try { data=JSON.parse(Phone.media()||'null'); } catch (e) {}
  player.style.display=data?'block':'none';
  if (!data) return;
  player.style.top=(card.offsetTop+card.offsetHeight+14)+'px';
  song.textContent=data.title||''; artist.textContent=data.artist||'';
  toggle.textContent=data.playing?'⏸\uFE0E':'▶\uFE0E';
}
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
    if (node.parentElement?.closest('.drawer-tile,#appList,#appMenu,#player,script,style')) return;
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
