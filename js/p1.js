/* Variante 3D — app (parte 1 de 6: util, dados, calculos) */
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

/* kit de entrega */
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
      var v = (k.brindeQtd*k.brindeCusto) + (k.papelQtd*k.papelCusto) + k.plastico + k.embalagem;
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
