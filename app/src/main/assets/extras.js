'use strict';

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
  add('Abrir ao tocar no relógio',()=>{state.clockApp=app.id; persist(); closeAppMenu();});
  add('Renomear',()=>{
    const input=document.createElement('input'); input.value=app.label; input.maxLength=30;
    input.style.cssText='width:100%;font-size:20px;padding:10px;user-select:text';
    box.replaceChildren(input);
    const save=document.createElement('button'); save.type='button'; save.textContent='Salvar';
    save.style.cssText=cancel.style.cssText;
    save.onclick=()=>{
      state.names=Object.assign({},state.names);
      const name=input.value.trim();
      if (name && name!==app.original) state.names[app.id]=name; else delete state.names[app.id];
      persist(); closeAppMenu(); Phone.refreshApps();
    };
    box.append(save); input.focus();
  });
};

// Bateria junto do relógio, e toque no relógio como atalho
const card=document.querySelector('.date-card');
const battery=document.createElement('span');
card.append(battery); card.style.pointerEvents='auto'; card.style.zIndex=20;
const showBattery=()=>{
  try { battery.textContent='Bateria '+Phone.battery()+'%'; }
  catch (e) { battery.textContent='Bateria: falta o Java'; }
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
choice('Tamanho dos nomes','nameSize',[[80,'Pequeno'],[90,'Médio'],[100,'Normal'],[112,'Grande']],100);
choice('Apps na tela','perScreen',[[5,'5'],[6,'6'],[7,'7']],7);
systemItem.label='Sistema';
applySize(); renderHome();

// Português
const words={'System':'Sistema','Back':'Voltar','‹ Back':'‹ Voltar','‹ System':'‹ Sistema','‹ Home':'‹ Início','‹ Pages':'‹ Páginas',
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
    if (node.parentElement?.closest('.drawer-tile,#appList,#appMenu,script,style')) return;
    const t=node.data.trim();
    const out=words[t] || (t.startsWith('Open ')?'Abrir '+(words[t.slice(5)]||t.slice(5)):null);
    if (out && out!==t) node.data=node.data.replace(t,out);
  } else node.childNodes.forEach(translate);
}
translate(document.body);
new MutationObserver(list=>{
  for (const m of list) if (m.type==='characterData') translate(m.target); else m.addedNodes.forEach(translate);
}).observe(document.body,{subtree:true,childList:true,characterData:true});
el('drawerSearch').placeholder=el('filter').placeholder='Buscar app';
