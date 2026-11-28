(function(){
"use strict";
var KEY = "variante3d.v2";
var $ = function(s){ return document.querySelector(s); };
var uid = function(){ return Math.random().toString(36).slice(2,9); };
var brl = function(v){ return (Number(v)||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}); };
var esc = function(s){ return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); };
var todayISO = function(){ return new Date().toISOString().slice(0,10); };
function shift(n){ var t=new Date(); t.setDate(t.getDate()-n); return t.toISOString().slice(0,10); }
function dbr(d){ if(!d) return ""; var p=d.split("-"); return p[2]+"/"+p[1]; }
function monthOf(d){ return String(d||"").slice(0,7); }
var STATUS = ["Pedido feito","Pago sinal","Pago completo","Produzido","Enviado"];
function statusTone(s){
  return {"Pedido feito":"dim","Pago sinal":"wa","Pago completo":"cy","Produzido":"vi","Enviado":"ok"}[s] || "dim";
}
function seed(){
  return { clients:[], items:[], moves:[], fin:[], lojas:[], remessas:[], cfg:{},
    perfis:[{id:"p1",nome:"Mayara",inicial:"M",papel:"Dona",cor:"a"},
            {id:"p2",nome:"Marido",inicial:"J",papel:"Sócio",cor:"b"}], autorAtual:null };
}
var db;
try { db = JSON.parse(localStorage.getItem(KEY) || "null"); } catch(e){ db = null; }
if(!db || !db.clients) db = seed();
if(!db.fin) db.fin = [];
if(!db.lojas) db.lojas = [];
if(!db.remessas) db.remessas = [];
if(!db.cfg) db.cfg = {};
if(!db.perfis) db.perfis = [];
if(db.autorAtual === undefined) db.autorAtual = null;
function save(){ try { localStorage.setItem(KEY, JSON.stringify(db)); } catch(e){} }
function clientById(id){ for(var i=0;i<db.clients.length;i++) if(db.clients[i].id===id) return db.clients[i]; return null; }
function itemById(id){ for(var i=0;i<db.items.length;i++) if(db.items[i].id===id) return db.items[i]; return null; }
function moveTotal(m){ return (Number(m.qtd)||0)*(Number(m.valor)||0) + (Number(m.frete)||0); }
function sortedMoves(){
  return db.moves.slice().sort(function(a,b){
    if(a.data!==b.data) return a.data<b.data?1:-1;
    return String(b.id)<String(a.id)?-1:1;
  });
}
function autorPorId(id){
  for(var i=0;i<(db.perfis||[]).length;i++) if(db.perfis[i].id===id) return db.perfis[i];
  return null;
}
function autorAtualObj(){ return autorPorId(db.autorAtual); }
function marcaAutor(id){
  var p = autorPorId(id);
  if(!p) return "";
  return '<span class="who '+(p.cor||"a")+'">'+esc(p.inicial||"?")+'</span>';
}
function nomeAutor(id){ var p=autorPorId(id); return p?p.nome:""; }
function comprimeFoto(file, cb){
  var reader = new FileReader();
  reader.onload = function(e){
    var img = new Image();
    img.onload = function(){
      var max = 640, w = img.width, h = img.height;
      if(w > max || h > max){ var r = Math.min(max/w, max/h); w = Math.round(w*r); h = Math.round(h*r); }
      var cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      cb(cv.toDataURL("image/jpeg", 0.72));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}
var CAT_DESP = ["Assinaturas","Filamento","Insumos e peças","Energia","Internet","Manutenção","Ferramentas","Kit de entrega","Embalagem","Marketing","Taxas e frete","Outros"];
var CAT_REC  = ["Venda de peça","Serviço","Frete recebido","Venda consignada","Outros"];
function mesAtual(){ return monthOf(todayISO()); }
function mesLabel(m){
  var p = m.split("-");
  var nomes = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  return nomes[Number(p[1])-1] + "/" + p[0].slice(2);
}
function mesSoma(m, delta){
  var p = m.split("-"), y = Number(p[0]), mo = Number(p[1]) - 1 + delta;
  y += Math.floor(mo/12); mo = ((mo % 12) + 12) % 12;
  return y + "-" + String(mo+1).padStart(2,"0");
}
function ultimosMeses(n){
  var out = [], m = mesAtual();
  for(var i=n-1;i>=0;i--) out.push(mesSoma(m, -i));
  return out;
}
function recebida(m){
  var t = moveTotal(m);
  if(m.tipo==="saida") return t;
  if(m.tipo!=="atendimento") return 0;
  if(m.status==="Pago completo" || m.status==="Enviado") return t;
  if(m.status==="Pago sinal") return t * 0.5;
  return 0;
}
function aReceber(m){
  var t = moveTotal(m);
  if(m.tipo!=="atendimento") return 0;
  if(m.status==="Pago completo" || m.status==="Enviado") return 0;
  if(m.status==="Pago sinal") return t * 0.5;
  return t;
}
function kitCfg(){
  var k = (db.cfg||{}).kit || {};
  return {
    brindeQtd:  k.brindeQtd!=null ? k.brindeQtd : 1,
    brindeCusto:k.brindeCusto!=null ? k.brindeCusto : 0,
    papelQtd:   k.papelQtd!=null ? k.papelQtd : 1,
    papelCusto: k.papelCusto!=null ? k.papelCusto : 0,
    plastico:   k.plastico!=null ? k.plastico : 0,
    embalagem:  k.embalagem!=null ? k.embalagem : 0,
    usarNoPreco:k.usarNoPreco!==false
  };
}
function kitTotal(){
  var k = kitCfg();
  return (k.brindeQtd*k.brindeCusto) + (k.papelQtd*k.papelCusto) + k.plastico + k.embalagem;
}
function kitDetalhe(){
  var k = kitCfg(), out = [];
  if(k.brindeQtd>0 && k.brindeCusto>0) out.push("brinde "+brl(k.brindeQtd*k.brindeCusto));
  if(k.papelQtd>0 && k.papelCusto>0) out.push("papel "+brl(k.papelQtd*k.papelCusto));
  if(k.plastico>0) out.push("plástico "+brl(k.plastico));
  if(k.embalagem>0) out.push("embalagem "+brl(k.embalagem));
  return out.join(" + ");
}
function entregasDoMes(mes){
  return db.moves.filter(function(m){ return m.tipo==="atendimento" && monthOf(m.data)===mes; }).length;
}
function lancamentos(mes){
  var out = [];
  db.moves.forEach(function(m){
    if(monthOf(m.data) !== mes) return;
    if(m.tipo==="atendimento"){
      var r = recebida(m);
      if(r > 0) out.push({data:m.data, tipo:"receita", valor:r, cat:"Venda de peça",
        desc:(clientById(m.clienteId)||{}).nome || "Sem cliente", auto:true});
    } else if(m.tipo==="saida"){
      out.push({data:m.data, tipo:"receita", valor:moveTotal(m), cat:"Venda de balcão",
        desc:(itemById(m.itemId)||{}).nome || "—", auto:true});
    } else if(m.tipo==="entrada"){
      out.push({data:m.data, tipo:"despesa", valor:moveTotal(m), cat:"Insumos e peças",
        desc:"Compra: " + ((itemById(m.itemId)||{}).nome || "—"), auto:true});
    }
  });
  db.remessas.forEach(function(r){
    (r.acertos||[]).forEach(function(a){
      if(monthOf(a.data) !== mes) return;
      var loja = lojaById(r.lojaId);
      out.push({data:a.data, tipo:"receita", valor:Number(a.valor)||0, cat:"Venda consignada",
        desc:"Acerto — "+(loja?loja.nome:"loja"), auto:true,
        vendidas:(a.linhas||[]).reduce(function(x,l){ return x+(Number(l.vendidas)||0); },0)});
    });
  });
  var k = kitCfg();
  if(k.usarNoPreco && kitTotal() > 0){
    db.moves.forEach(function(m){
      if(m.tipo!=="atendimento") return;
      if(monthOf(m.data)!==mes) return;
      var brinde = k.brindeQtd*k.brindeCusto;
      var papel  = k.papelQtd*k.papelCusto;
      var v = brinde + papel + k.plastico + k.embalagem;
      if(v <= 0) return;
      out.push({data:m.data, tipo:"despesa", valor:v, cat:"Kit de entrega",
        desc:"Kit — "+((clientById(m.clienteId)||{}).nome||"pedido"), auto:true});
    });
  }
  db.fin.forEach(function(f){
    if(monthOf(f.data) !== mes) return;
    out.push({data:f.data, tipo:f.tipo, valor:Number(f.valor)||0,
      cat:f.categoria || "Outros", desc:f.obs || "", auto:false, id:f.id, criadoPor:f.criadoPor});
  });
  out.sort(function(a,b){ return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
  return out;
}
function resumoMes(mes){
  var L = lancamentos(mes), rec=0, desp=0;
  L.forEach(function(x){ if(x.tipo==="receita") rec+=x.valor; else desp+=x.valor; });
  return {rec:rec, desp:desp, lucro:rec-desp, lista:L};
}
function despesasPorCategoria(mes){
  var map = {};
  lancamentos(mes).forEach(function(x){
    if(x.tipo!=="despesa") return;
    map[x.cat] = (map[x.cat]||0) + x.valor;
  });
  var arr = [];
  for(var k in map) arr.push({label:k, valor:map[k]});
  arr.sort(function(a,b){ return b.valor - a.valor; });
  return arr;
}
function topProdutos(mes, n){
  var map = {};
  db.moves.forEach(function(m){
    if(monthOf(m.data) !== mes) return;
    if(m.tipo!=="atendimento" && m.tipo!=="saida") return;
    var it = itemById(m.itemId);
    var nome = it ? it.nome : "—";
    if(!map[nome]) map[nome] = {nome:nome, qtd:0, receita:0, custo:0};
    map[nome].qtd += Number(m.qtd)||0;
    map[nome].receita += recebida(m) || (m.tipo==="saida" ? moveTotal(m) : 0);
    if(it && Number(it.custo) > 0) map[nome].custo += (Number(it.custo)||0) * (Number(m.qtd)||0);
  });
  db.remessas.forEach(function(r){
    (r.acertos||[]).forEach(function(a){
      if(monthOf(a.data) !== mes) return;
      (a.linhas||[]).forEach(function(l){
        var it = itemById(l.itemId);
        var nome = it ? it.nome : "—";
        if(!map[nome]) map[nome] = {nome:nome, qtd:0, receita:0, custo:0};
        var v = Number(l.vendidas)||0;
        map[nome].qtd += v;
        map[nome].receita += v * (Number(it&&it.preco)||0);
      });
    });
  });
  var arr = [];
  for(var k in map) arr.push(map[k]);
  arr.sort(function(a,b){ return b.receita - a.receita; });
  return arr.slice(0, n||5);
}
function lojaById(id){ for(var i=0;i<db.lojas.length;i++) if(db.lojas[i].id===id) return db.lojas[i]; return null; }
function remessaById(id){ for(var i=0;i<db.remessas.length;i++) if(db.remessas[i].id===id) return db.remessas[i]; return null; }
function remVend(r, itemId){
  var n=0;
  (r.acertos||[]).forEach(function(a){ (a.linhas||[]).forEach(function(l){ if(l.itemId===itemId) n += Number(l.vendidas)||0; }); });
  return n;
}
function remDev(r, itemId){
  var n=0;
  (r.acertos||[]).forEach(function(a){ (a.linhas||[]).forEach(function(l){ if(l.itemId===itemId) n += Number(l.devolvidas)||0; }); });
  return n;
}
function remEmLoja(r, it){ return Math.max(0, (Number(it.qtd)||0) - remVend(r, it.itemId) - remDev(r, it.itemId)); }
function remPotencial(r){
  var v=0;
  (r.itens||[]).forEach(function(it){ v += remEmLoja(r,it) * (Number(it.preco)||0); });
  return v;
}
function itemCusto(itemId){ var it = itemById(itemId); return it ? (Number(it.custo)||0) : 0; }
function retornoItem(itemId, precoVenda){ return (Number(precoVenda)||0) - itemCusto(itemId); }
function retornoPct(itemId, precoVenda){
  var pv = Number(precoVenda)||0;
  if(pv <= 0) return 0;
  return retornoItem(itemId, pv)/pv*100;
}
function remRetornoPotencial(r){
  var v=0;
  (r.itens||[]).forEach(function(it){ v += remEmLoja(r,it) * retornoItem(it.itemId, it.preco); });
  return v;
}
function remRetornoRealizado(r){
  var v=0;
  (r.acertos||[]).forEach(function(a){
    (a.linhas||[]).forEach(function(l){
      var it=null;
      (r.itens||[]).forEach(function(x){ if(x.itemId===l.itemId) it=x; });
      if(!it) return;
      v += (Number(l.vendidas)||0) * retornoItem(l.itemId, it.preco);
    });
  });
  return v;
}
function remUnidadesEmLoja(r){
  var n=0;
  (r.itens||[]).forEach(function(it){ n += remEmLoja(r,it); });
  return n;
}
function remRecebido(r){
  var v=0; (r.acertos||[]).forEach(function(a){ v += Number(a.valor)||0; }); return v;
}
function remStatus(r){
  var em = remUnidadesEmLoja(r), tot = 0;
  (r.itens||[]).forEach(function(it){ tot += Number(it.qtd)||0; });
  if(em === 0 && tot > 0) return "Fechada";
  if((r.acertos||[]).length > 0) return "Parcial";
  return "Em loja";
}
function remessasEmLoja(){ return db.remessas.filter(function(r){ return remUnidadesEmLoja(r) > 0; }); }
var tab = "painel";
var busca = "";
var filtroTipo = "Todos";
var filtroMov = "Todos";
var mesSel = monthOf(todayISO());
function render(){
  var v = $("#view");
  if(tab==="painel") v.innerHTML = viewPainel();
  else if(tab==="clientes") v.innerHTML = viewClientes();
  else if(tab==="itens") v.innerHTML = viewItens();
  else if(tab==="movs") v.innerHTML = viewMovs();
  else if(tab==="fin") v.innerHTML = viewFin();
  else if(tab==="graf") v.innerHTML = viewGraf();
  else if(tab==="consig") v.innerHTML = viewConsig();
  else if(tab==="preco") v.innerHTML = viewPreco();
  else v.innerHTML = viewBusca();
  renderFab();
  renderTabs();
  if(tab==="preco") atualizaPreco(false);
  atualizaWhoami();
  ajustaNav();
  $("#hdr-sub").textContent = {painel:"PAINEL RESUMO",clientes:"CLIENTES",itens:"ITENS",movs:"MOVIMENTAÇÕES",fin:"CONTROLE FINANCEIRO",graf:"GRÁFICOS",consig:"CONSIGNADOS",preco:"PRECIFICAÇÃO",busca:"BUSCA"}[tab];
}
function ajustaNav(){
  var nav = document.getElementById("tabs");
  var hdr = document.querySelector("header");
  if(!nav || !hdr) return;
  var pc = window.matchMedia("(min-width:860px)").matches;
  if(pc && nav.parentNode !== hdr){ hdr.appendChild(nav); }
  else if(!pc && nav.parentNode !== document.body){ document.body.appendChild(nav); }
}
window.addEventListener("resize", ajustaNav);
function atualizaWhoami(){
  var b = document.getElementById("whoami");
  if(!b) return;
  var p = autorAtualObj();
  if(p) b.innerHTML = '<span class="av">'+esc(p.inicial)+'</span><span class="nm">'+esc(p.nome)+'</span>';
  else b.innerHTML = '<span class="av">?</span><span class="nm">Quem é você?</span>';
}
function renderTabs(){
  var tabs = [["painel","Painel"],["clientes","Clientes"],["itens","Itens"],["movs","Movim."],
              ["fin","Financ."],["graf","Gráficos"],["consig","Consig."],["preco","Preço"],["busca","Busca"]];
  $("#tabs").innerHTML = tabs.map(function(t){
    return '<button data-act="tab" data-tab="'+t[0]+'" class="'+(tab===t[0]?"on":"")+'"><span class="dot"></span>'+t[1]+'</button>';
  }).join("");
  var ativa = document.querySelector('nav button.on');
  if(ativa && ativa.scrollIntoView){ try{ ativa.scrollIntoView({inline:"center",block:"nearest"}); }catch(e){} }
}
function renderFab(){
  var f = $("#fab");
  f.innerHTML = "";
  if(tab==="clientes") f.innerHTML = '<button class="btn primary" data-act="newClient">+ Novo cliente</button>';
  else if(tab==="itens") f.innerHTML = '<button class="btn primary" data-act="newItem">+ Novo item</button>';
  else if(tab==="movs") f.innerHTML = '<button class="btn violet" data-act="newMove">+ Registrar movimentação</button>';
  else if(tab==="fin") f.innerHTML = '<button class="btn primary" data-act="newFin">+ Novo lançamento</button>';
  else if(tab==="consig") f.innerHTML = '<button class="btn primary" data-act="newRemessa">+ Nova remessa</button>';
}
function stat(k,v,tone){ return '<div class="stat"><div class="k">'+k+'</div><div class="v '+tone+'">'+v+'</div></div>'; }
function kpi(k,v,tone){ return '<div class="k"><div class="kk">'+k+'</div><div class="kv '+(tone||"")+'">'+v+'</div></div>'; }
function onboard(){
  return '<div class="onboard"><h3>Comece do zero, do seu jeito</h3>'+
    '<p>O app está vazio de propósito — nada de dado inventado. Para ele virar o retrato da sua loja:</p>'+
    '<ol><li>Cadastre um <b>cliente</b></li><li>Cadastre um <b>item</b> com preço e custo</li>'+
    '<li>Registre uma <b>movimentação</b></li><li>Lance os gastos fixos em <b>Financeiro</b></li></ol></div>';
}
function viewPainel(){
  var recebido = 0, aReceberV = 0;
  db.moves.forEach(function(m){
    if(m.tipo==="saida"){ recebido += moveTotal(m); return; }
    if(m.tipo!=="atendimento") return;
    var t = moveTotal(m);
    if(m.status==="Pago completo" || m.status==="Enviado") recebido += t;
    else if(m.status==="Pago sinal"){ recebido += t*0.5; aReceberV += t*0.5; }
    else aReceberV += t;
  });
  var pedidosHoje = db.moves.filter(function(m){ return m.tipo==="atendimento" && m.data===todayISO(); }).length;
  var emFalta = db.items.filter(function(it){ return it.tipo!=="Serviço" && Number(it.min)>0 && Number(it.qtd)<=Number(it.min); });
  var ultimas = sortedMoves().slice(0,5);
  var h = '';
  h += '<h2 class="sec">Resumo da loja</h2>';
  h += '<div class="grid2 stats">';
  h += stat("Clientes", db.clients.length, "cy");
  h += stat("Itens no catálogo", db.items.length, "");
  h += stat("Pedidos hoje", pedidosHoje, pedidosHoje?"vi":"");
  h += stat("Recebido", brl(recebido), "ok");
  h += '</div>';
  h += '<div class="card"><div class="top"><div><div class="sub" style="font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#8395ad;font-weight:700">A receber</div>'+
    '<div class="name" style="font-size:20px;margin-top:3px">'+brl(aReceberV)+'</div></div>'+
    '<span class="pill '+(aReceberV>0?"wa":"dim")+'">'+db.moves.filter(function(m){return m.tipo==="atendimento"&&m.status!=="Pago completo"&&m.status!=="Enviado";}).length+' em aberto</span></div></div>';
  if(emFalta.length){
    h += '<h2 class="sec">Itens em falta</h2><div class="card flat">';
    emFalta.forEach(function(it){
      h += '<div class="line" data-act="editItem" data-id="'+it.id+'"><div class="l"><div class="t">'+esc(it.nome)+'</div>'+
        '<div class="s">'+it.qtd+' un · mínimo '+it.min+'</div></div><div class="r"><span class="pill dg">repor</span></div></div>';
    });
    h += '</div>';
  } else {
    h += '<div class="card"><div class="sub">Nada abaixo do mínimo agora. 👍</div></div>';
  }
  h += '<h2 class="sec">Últimas movimentações</h2>';
  if(!ultimas.length) h += '<div class="card"><div class="empty">Nenhuma movimentação ainda.</div></div>';
  else {
    h += '<div class="card flat">';
    ultimas.forEach(function(m){
      var it = itemById(m.itemId);
      var quem = clientById(m.clienteId);
      h += '<div class="line" data-act="openMove" data-id="'+m.id+'">'+
        '<div class="l"><div class="t">'+esc(quem?quem.nome:(it?it.nome:"—"))+'</div>'+
        '<div class="s">'+esc(it?it.nome:"")+' · '+m.qtd+' un'+(m.frete>0?' · frete '+brl(m.frete):'')+'</div></div>'+
        '<div class="r"><div class="val tabnum">'+brl(moveTotal(m))+'</div>'+
        (m.tipo==="atendimento"?'<div class="mt8"><span class="pill '+statusTone(m.status)+'" data-act="advance" data-id="'+m.id+'">'+m.status+'</span></div>':'')+
        '</div></div>';
    });
    h += '</div>';
  }
  if(!db.clients.length && !db.items.length && !db.moves.length && !db.fin.length) h += onboard();
  return h;
}
function viewClientes(){
  var q = busca.toLowerCase();
  var list = db.clients.filter(function(c){
    return !q || (c.nome+" "+c.contato+" "+(c.obs||"")).toLowerCase().indexOf(q)>=0;
  });
  var h = '<div class="search"><span class="ico">⌕</span><input id="q" placeholder="Buscar cliente" value="'+esc(busca)+'"></div>';
  if(!list.length) h += '<div class="card"><div class="empty">Nenhum cliente.</div></div>';
  else {
    h += '<div class="card flat">';
    list.forEach(function(c){
      h += '<div class="line" data-act="editClient" data-id="'+c.id+'">'+
        '<div class="l"><div class="t">'+esc(c.nome)+'</div>'+
        '<div class="s">'+esc(c.contato||"")+(c.obs?' · '+esc(c.obs.slice(0,40)):'')+'</div></div>'+
        '<div class="r"><div class="val tabnum">'+brl(db.moves.filter(function(m){return m.clienteId===c.id;}).reduce(function(a,m){return a+moveTotal(m);},0))+'</div></div></div>';
    });
    h += '</div>';
  }
  return h;
}
function viewItens(){
  var q = busca.toLowerCase();
  var list = db.items.filter(function(it){
    var okQ = !q || (it.nome+" "+it.tipo).toLowerCase().indexOf(q)>=0;
    var okT = filtroTipo==="Todos" || it.tipo===filtroTipo;
    return okQ && okT;
  });
  var h = '<div class="search"><span class="ico">⌕</span><input id="q" placeholder="Buscar item ou serviço" value="'+esc(busca)+'"></div>';
  h += '<div class="filters">'+ ["Todos","Produto","Peça","Serviço"].map(function(t){
    return '<button class="chip '+(filtroTipo===t?"on":"")+'" data-act="filtroTipo" data-v="'+t+'">'+t+'</button>';
  }).join("") +'</div>';
  if(!list.length) h += '<div class="card"><div class="empty">Nenhum item encontrado.</div></div>';
  else {
    h += '<div class="card flat">';
    list.forEach(function(it){
      var falta = it.tipo!=="Serviço" && Number(it.min)>0 && Number(it.qtd)<=Number(it.min);
      h += '<div class="line" data-act="editItem" data-id="'+it.id+'">'+
        '<div class="thumb">'+(it.foto?'<img src="'+it.foto+'" alt="">':'📷')+'</div>'+
        '<div class="l"><div class="t">'+esc(it.nome)+'</div>'+
        '<div class="s">'+esc(it.tipo)+(it.tipo!=="Serviço"?' · '+it.qtd+' un · mín '+it.min:' · sob demanda')+
        (Number(it.custo)>0 ? ' · margem '+brl(Number(it.preco)-Number(it.custo)) : '')+
        (it.criadoPor?' '+marcaAutor(it.criadoPor):'')+'</div></div>'+
        '<div class="r"><div class="val tabnum">'+brl(it.preco)+'</div>'+
        (falta?'<div class="mt8"><span class="pill dg">repor</span></div>':'')+'</div></div>';
    });
    h += '</div>';
  }
  return h;
}
