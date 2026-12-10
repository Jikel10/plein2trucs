// Juste Pif en solo (page solo.html). Les questions viennent de data/pif.json.

// [question, réponse, durée en s, écart "très proche", écart "pas loin"]
const Q=await (await fetch("data/pif.json")).json();
const CLE="p2t-pif", N=10, app=document.getElementById("app");
let E=null, tic=null, record=0;
const lire=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const ecrire=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
record=Number(lire(CLE+"-record"))||0;
const sauver=()=>ecrire(CLE,E);
const points=(r,q)=>{if(r==="")return 0;const d=Math.abs(Number(r)-q[1]);return d===0?3:d<=q[3]?2:d<=q[4]?1:0};

function ecran(html){clearInterval(tic);app.innerHTML=html}
function bouton(id,fn){document.getElementById(id).onclick=fn}

function accueil(){
  const reprise=E&&E.phase!=="fin";
  ecran(`<h1>Le Juste Pif</h1><p>10 questions, des nombres, ton flair.</p>
  <div class="carte"><p>Réponse exacte : 3 points<br>Très proche : 2 points<br>Pas loin : 1 point</p></div>
  ${reprise?`<button class="fort" id="r">Reprendre la partie</button>`:""}
  <button class="${reprise?"":"fort"}" id="n">Nouvelle partie</button>
  <p>Record sur cet appareil : ${record} / 30</p>`);
  if(reprise)bouton("r",afficher);
  bouton("n",nouvelle);
}
function nouvelle(){
  const ids=Q.map((_,i)=>i);
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  E={ids:ids.slice(0,N),i:0,score:0,saisie:"",phase:"question",fin:0};
  lancer();
}
function lancer(){E.phase="question";E.saisie="";E.fin=Date.now()+Q[E.ids[E.i]][2]*1000;sauver();question()}
function afficher(){if(!E)return accueil();E.phase==="question"?question():E.phase==="reponse"?reponse():bilan()}

function question(){
  const q=Q[E.ids[E.i]];
  if(Date.now()>=E.fin)return valider();
  const touches=["1","2","3","4","5","6","7","8","9","Effacer","0","Corriger"];
  ecran(`<div class="haut"><span>Question ${E.i+1} sur ${N}</span><span>Score : ${E.score}</span></div>
  <div id="jauge"><div id="nez"></div></div><p id="temps"></p>
  <div class="carte"><h2>${q[0]}</h2></div>
  <div id="saisie">${E.saisie||"?"}</div>
  <div class="pave">${touches.map(t=>`<button data-t="${t}">${t}</button>`).join("")}</div>
  <button class="fort" id="v">Valider</button>`);
  app.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>taper(b.dataset.t));
  bouton("v",valider);
  const maj=()=>{const reste=Math.max(0,E.fin-Date.now());
    document.getElementById("nez").style.width=(reste/(q[2]*1000)*100)+"%";
    document.getElementById("temps").textContent=Math.ceil(reste/1000)+" s";
    if(reste<=0)valider()};
  tic=setInterval(maj,100);maj();
}
function taper(t){
  if(E.phase!=="question")return;
  if(t==="Effacer")E.saisie="";else if(t==="Corriger")E.saisie=E.saisie.slice(0,-1);else if(E.saisie.length<6)E.saisie+=t;
  document.getElementById("saisie").textContent=E.saisie||"?";sauver();
}
function valider(){
  if(E.phase!=="question")return;
  E.gain=points(E.saisie,Q[E.ids[E.i]]);E.score+=E.gain;E.phase="reponse";sauver();reponse();
}
function reponse(){
  const q=Q[E.ids[E.i]];
  const mot=E.saisie===""?"Le nez s'est endormi. Atchoum !":["Ton pif est bouché.","Pas loin !","Très belle narine !","En plein dans le mille !"][E.gain];
  ecran(`<h2>${q[0]}</h2><div class="carte"><p>La bonne réponse</p><h1>${q[1]}</h1><p>Ta réponse : ${E.saisie===""?"aucune":E.saisie}</p></div>
  <p class="fluo">${mot} +${E.gain}</p>
  <p>${q[3]?`2 points à ${q[3]} près, 1 point à ${q[4]} près.`:`Ici il fallait être précis : 1 point à ${q[4]} près.`}</p>
  <button class="fort" id="s">${E.i+1<N?"Question suivante":"Voir mon résultat"}</button>`);
  bouton("s",()=>{if(E.i+1<N){E.i++;lancer()}else{E.phase="fin";if(E.score>record){record=E.score;ecrire(CLE+"-record",record)}sauver();bilan()}});
}
function bilan(){
  const s=E.score;
  const [titre,texte]=s>=18?["Pif en Or","Récompense : la couronne bancale est à toi."]:s>=9?["Narine Prometteuse","Récompense : un mouchoir d'honneur."]:["Nez Bouché","Gage : porte ce titre jusqu'à la prochaine partie."];
  ecran(`<h1>${s} / 30</h1><div class="carte"><h2>${titre}</h2><p>${texte}</p></div>
  <button class="fort" id="n">Revanche contre moi-même</button><button id="a">Accueil</button>`);
  bouton("n",nouvelle);bouton("a",accueil);
}
document.addEventListener("keydown",e=>{
  if(regles.open||!E||E.phase!=="question"||!document.getElementById("saisie"))return;
  if(/^[0-9]$/.test(e.key))taper(e.key);else if(e.key==="Backspace")taper("Corriger");else if(e.key==="Enter"){e.preventDefault();valider()}
});
// L'aide met le chrono en pause pendant une question (solo uniquement).
const regles=document.getElementById("regles");
let reste=null;
bouton("aide",()=>{
  reste=E&&E.phase==="question"&&document.getElementById("saisie")?Math.max(0,E.fin-Date.now()):null;
  if(reste!==null)clearInterval(tic);
  document.getElementById("pause").hidden=reste===null;
  regles.showModal();
});
bouton("fermer",()=>regles.close());
regles.addEventListener("close",()=>{if(reste!==null){E.fin=Date.now()+reste;reste=null;sauver();question()}});
const s=lire(CLE);
if(s&&Array.isArray(s.ids)&&s.ids.every(i=>Q[i]))E=s;
accueil();
