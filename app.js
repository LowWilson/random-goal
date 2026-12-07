const $ = (id) => document.getElementById(id);
const registryKey = "randomGoalRoulettes";
const initialRoulettes = [
  {key:"randomGoalState", name:"Roulette 1"},
  {key:"randomGoalState2", name:"Roulette 2"},
  {key:"randomGoalState3", name:"Roulette 3"}
];
let roulettes = initialRoulettes.map(item => ({...item}));
try {
  const saved = JSON.parse(localStorage.getItem(registryKey) || "[]");
  if(Array.isArray(saved)) saved.forEach(item => {
    if(item && typeof item.key === "string" && /^randomGoalCustom_[a-z0-9_]+$/.test(item.key) &&
       typeof item.name === "string" && item.name.trim() && !roulettes.some(x => x.key === item.key)) {
      roulettes.push({key:item.key, name:item.name});
    }
  });
} catch {}
let deletedRoulettes = [];
try {
  const deleted = JSON.parse(localStorage.getItem("randomGoalDeletedRoulettes") || "[]");
  if(Array.isArray(deleted)) deletedRoulettes = deleted.filter(key => typeof key === "string");
} catch {}
roulettes = roulettes.filter(item => !deletedRoulettes.includes(item.key));
if(!roulettes.length) roulettes = [{...initialRoulettes[0]}];
const requestedKey = new URLSearchParams(window.location.search).get("roulette");
const previousKey = localStorage.getItem("randomGoalActiveRoulette");
let storageKey = [requestedKey, previousKey, document.body.dataset.storageKey]
  .find(key => roulettes.some(item => item.key === key)) || roulettes[0].key;

const defaults = {
  goal: 3,
  items: [{name:"A",count:0},{name:"B",count:0},{name:"C",count:0}],
  orderItems: [{name:"研究"},{name:"TOEIC"},{name:"筋トレ"}],
  orderResults: [],
  history: [],
  memo: "",
  rotation: 0
};

let state;
try { state = { ...JSON.parse(JSON.stringify(defaults)), ...(JSON.parse(localStorage.getItem(storageKey) || "{}")) }; }
catch { state = JSON.parse(JSON.stringify(defaults)); }
if (!state.orderItems) state.orderItems = state.items.map(x => ({ name: x.name }));
if (!state.orderResults) state.orderResults = [];
if (!state.history) state.history = [];
if (!state.memo) state.memo = "";

let spinning = false;
let autoRunning = false;
let finished = state.items.some(x => x.count >= state.goal);
let stopRequested = false;

function save(){ localStorage.setItem(storageKey, JSON.stringify(state)); }

function render(){
  $("goalValue").textContent = state.goal;
  renderWheel(); renderItems(); renderHistory(); renderOrderItems(); renderOrderResults();
  $("memoText").value = state.memo || "";

if (finished) {
  $("spinBtn").textContent = "もう一回回す";
  $("spinBtn").disabled = false;
} else if (autoRunning) {
    $("spinBtn").textContent = "Stop";
    $("spinBtn").disabled = false;
  } else {
    $("spinBtn").textContent = "Start";
    $("spinBtn").disabled = false;
  }
}

function renderWheel(){
  const wheel = $("wheel");
  wheel.querySelectorAll(".wheel-label").forEach(el => el.remove());
  wheel.style.transform = `rotate(${state.rotation}deg)`;
  const n = state.items.length || 1;
  state.items.forEach((item,i)=>{
    const angle=(360/n)*(i+.5);
    const label=document.createElement("div");
    label.className="wheel-label"; label.textContent=item.name;
    const radius = wheel.clientWidth * (n > 8 ? 0.37 : 0.34);
    label.style.transform=`rotate(${angle}deg) translate(0, -${radius}px) rotate(${-angle}deg) translate(-50%, -50%)`;
    wheel.appendChild(label);
  });
}

function renderItems(){
  $("itemCount").textContent = `(${state.items.length})`;
  const list=$("itemsList"); list.innerHTML="";
  state.items.forEach((item,i)=>{
    const row=document.createElement("div");
    row.className="item-card"+(item.count>=state.goal?" done":"");
    row.innerHTML=`<strong>${escapeHtml(item.name)}</strong><span class="count">${item.count}/${state.goal}</span><button class="delete" data-i="${i}">削除</button>`;
    list.appendChild(row);
  });
  document.querySelectorAll("#itemsList .delete").forEach(btn=>{
    btn.onclick=()=>{
      if(autoRunning) return;
      if(state.items.length<=2) return alert("項目は最低2つ必要。押し切りすぎ注意。");
      state.items.splice(Number(btn.dataset.i),1);
      finished = state.items.some(x => x.count >= state.goal);
      save(); render();
    };
  });
}

function renderHistory(){
  const box=$("historyList");
  if(!state.history.length){ box.innerHTML='<div class="empty">まだ履歴なし</div>'; return; }
  box.innerHTML=state.history.slice(0,7).map(x=>`<div class="history-pill">${escapeHtml(x)}</div>`).join("");
}

function renderOrderItems(){
  const list=$("orderItemsList"); list.innerHTML="";
  state.orderItems.forEach((item,i)=>{
    const row=document.createElement("div");
    row.className="item-card simple";
    row.innerHTML=`<strong>${escapeHtml(item.name)}</strong><button class="delete" data-i="${i}">削除</button>`;
    list.appendChild(row);
  });
  document.querySelectorAll("#orderItemsList .delete").forEach(btn=>{
    btn.onclick=()=>{
      // 入力項目だけ削除。結果リストには影響させない。
      state.orderItems.splice(Number(btn.dataset.i),1);
      save(); renderOrderItems();
    };
  });
}

function renderOrderResults(){
  const list=$("orderList");
  if(!state.orderResults.length){ list.innerHTML='<div class="empty">まだ結果なし</div>'; return; }
  list.innerHTML="";
  state.orderResults.forEach((name,i)=>{
    const row=document.createElement("div");
    row.className="item-card simple";
    row.innerHTML=`<strong><span class="order-rank">${i+1}</span>${escapeHtml(name)}</strong><button class="delete" data-i="${i}">削除</button>`;
    list.appendChild(row);
  });
  document.querySelectorAll("#orderList .delete").forEach(btn=>{
    btn.onclick=()=>{
      // 結果だけ削除。Order項目にもルーレットにも影響させない。
      state.orderResults.splice(Number(btn.dataset.i),1);
      save(); renderOrderResults();
    };
  });
}

function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }

function resetRound(){
  state.items = state.items.map(item => ({ ...item, count: 0 }));
  finished = false;
  stopRequested = false;
  $("resultText").textContent = "Ready";
  save();
  render();
}

async function autoSpin(){
  if(autoRunning){
    stopRequested = true;
    $("spinBtn").textContent = "停止中...";
    return;
  }

  if(finished){
    // 前回の続きにはせず、全項目を0に戻してから新しいラウンドを始める。
    resetRound();
  }

  if(state.items.length<2) return alert("項目を2つ以上入れてね。ルーレットが虚無になる。");

  autoRunning = true;
  $("rouletteSelect").disabled = true;
  $("addRouletteBtn").disabled = true;
  $("deleteRouletteBtn").disabled = true;
  stopRequested = false;
  $("spinBtn").disabled = false;
  $("spinBtn").textContent = "止める";

  while(!finished && !stopRequested){
    await spinOnce();
    if(!finished && !stopRequested) await sleep(180);
  }

  autoRunning = false;
  $("rouletteSelect").disabled = false;
  $("addRouletteBtn").disabled = false;
  $("deleteRouletteBtn").disabled = roulettes.length <= 1;

  if(!finished){
    $("spinBtn").textContent = "Start";
    $("spinBtn").disabled = false;
    $("resultText").textContent = "Stopped";
  }

  stopRequested = false;
}

function spinOnce(){
  return new Promise(resolve=>{
    if(spinning || finished) return resolve();
    spinning=true; $("resultText").textContent="Spinning...";
    const winner=Math.floor(Math.random()*state.items.length);
    const anglePerItem=360/state.items.length;
    const targetAngle=360-winner*anglePerItem-anglePerItem/2;
    const currentMod=((state.rotation%360)+360)%360;
    const delta=720+((targetAngle-currentMod+360)%360);
    state.rotation+=delta; renderWheel();
    setTimeout(()=>{
      state.items[winner].count+=1;
      const picked=state.items[winner];

      $("resultText").textContent=`${picked.name}！`;
      if(navigator.vibrate) navigator.vibrate(25);

      if(picked.count>=state.goal){
        finished=true;
        state.history.unshift(picked.name);
        state.history=state.history.slice(0,7);

        $("resultText").textContent=`${picked.name}`;
        $("spinBtn").textContent="もう一回回す"; 
        $("spinBtn").disabled=false;
      }

      spinning=false; 
      save(); 
      renderItems(); 
      renderHistory(); 
      resolve();
    },1080);
  });
}

function shuffleOrder(){
  if(state.orderItems.length<2) return alert("Order項目を2つ以上入れてね。");
  const arr=[...state.orderItems.map(x=>x.name)];
  for(let i=arr.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]]; }
  state.orderResults = arr;
  save(); renderOrderResults();
}

function resetAll(){
  if(autoRunning) return;
  resetRound();
}
function confirmDuplicate(items, name){
  if(!items.some(item => item.name.trim() === name)) return true;
  return window.confirm(`「${name}」はすでに追加されています。もう一つ追加しますか？`);
}

function addItem(){
  if(autoRunning || spinning) return;
  const input = $("itemInput");
  const name = input.value.trim();
  if(!name) return;
  if(!confirmDuplicate(state.items, name)) return;
  state.items.push({name, count:0});
  input.value = "";
  resetRound();
}
function addOrderItem(){ const input=$("orderInput"); const name=input.value.trim(); if(!name) return; if(!confirmDuplicate(state.orderItems, name)) return; state.orderItems.push({name}); input.value=""; save(); renderOrderItems(); }
function clearHistory(){ state.history=[]; save(); renderHistory(); }
function clearOrderResults(){ state.orderResults=[]; save(); renderOrderResults(); }
function escapeHtml(str){ return String(str).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }

function renderRouletteMenu(){
  const select = $("rouletteSelect");
  select.innerHTML = "";
  roulettes.forEach(item => {
    const option = document.createElement("option");
    option.value = item.key;
    option.textContent = item.name;
    select.appendChild(option);
  });
  select.value = storageKey;
  $("deleteRouletteBtn").disabled = autoRunning || spinning || roulettes.length <= 1;
  const current = roulettes.find(item => item.key === storageKey);
  document.querySelector("h1").textContent = current.name;
  document.title = `${current.name} · Random Goal`;
}

function switchRoulette(key){
  if(autoRunning || spinning || !roulettes.some(item => item.key === key)) {
    $("rouletteSelect").value = storageKey;
    return;
  }
  document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
  save();
  storageKey = key;
  try { state = {...JSON.parse(JSON.stringify(defaults)), ...JSON.parse(localStorage.getItem(key) || "{}")}; }
  catch { state = JSON.parse(JSON.stringify(defaults)); }
  finished = state.items.some(item => item.count >= state.goal);
  stopRequested = false;
  $("itemInput").value = "";
  $("orderInput").value = "";
  $("resultText").textContent = finished ? state.items.find(item => item.count >= state.goal).name : "Ready";
  localStorage.setItem("randomGoalActiveRoulette", key);
  const url = new URL(window.location.href);
  url.searchParams.set("roulette", key);
  window.history.replaceState(null, "", url);
  renderRouletteMenu();
  switchTab("roulette");
  render();
}

$("deleteRouletteBtn").onclick = () => {
  if(autoRunning || spinning || roulettes.length <= 1) return;
  const current = roulettes.find(item => item.key === storageKey);
  if(!window.confirm(`「${current.name}」を削除しますか？\nこのルーレットの項目・ポイント・履歴・Order・メモがすべて消えます。`)) return;
  const next = roulettes.find(item => item.key !== current.key);
  // Switch first: switching saves the outgoing state, so remove it afterwards.
  switchRoulette(next.key);
  roulettes = roulettes.filter(item => item.key !== current.key);
  deletedRoulettes.push(current.key);
  localStorage.setItem("randomGoalDeletedRoulettes", JSON.stringify(deletedRoulettes));
  localStorage.setItem(registryKey, JSON.stringify(roulettes));
  localStorage.removeItem(current.key);
  renderRouletteMenu();
};
$("rouletteSelect").addEventListener("change", e => switchRoulette(e.target.value));
$("addRouletteBtn").onclick = () => {
  if(autoRunning || spinning) return;
  const name = window.prompt("新しいルーレットの名前", `Roulette ${roulettes.length + 1}`);
  if(name === null || !name.trim()) return;
  const key = `randomGoalCustom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  // Save the new state before exposing it in the menu.
  localStorage.setItem(key, JSON.stringify({...defaults, items:[], orderItems:[]}));
  roulettes.push({key, name:name.trim()});
  localStorage.setItem(registryKey, JSON.stringify(roulettes));
  switchRoulette(key);
};
renderRouletteMenu();
$("spinBtn").onclick=autoSpin; $("shuffleBtn").onclick=shuffleOrder; $("resetAllBtn").onclick=resetAll;
$("addItemBtn").onclick=addItem; $("addOrderBtn").onclick=addOrderItem; $("clearHistoryBtn").onclick=clearHistory; $("clearOrderResultsBtn").onclick=clearOrderResults;
$("itemInput").addEventListener("keydown",e=>{if(e.key==="Enter")addItem();});
$("orderInput").addEventListener("keydown",e=>{if(e.key==="Enter")addOrderItem();});
$("memoText").addEventListener("input",e=>{ state.memo=e.target.value; save(); $("memoStatus").textContent="Saved"; });
$("minusGoal").onclick=()=>{ if(state.goal>1 && !autoRunning){ state.goal--; finished=state.items.some(x=>x.count>=state.goal); save(); render(); } };
$("plusGoal").onclick=()=>{ if(!autoRunning){ state.goal++; finished=state.items.some(x=>x.count>=state.goal); save(); render(); } };
$("rouletteTab").onclick=()=>switchTab("roulette"); $("orderTab").onclick=()=>switchTab("order"); $("memoTab").onclick=()=>switchTab("memo");
function switchTab(mode){
  $("rouletteTab").classList.toggle("active",mode==="roulette"); $("orderTab").classList.toggle("active",mode==="order"); $("memoTab").classList.toggle("active",mode==="memo");
  $("rouletteMode").classList.toggle("active-panel",mode==="roulette"); $("orderMode").classList.toggle("active-panel",mode==="order"); $("memoMode").classList.toggle("active-panel",mode==="memo");
  if(mode === "roulette") renderWheel();
}
render();

// Keep lists accessible without extending the main screen.
document.querySelectorAll("[data-dialog]").forEach(button => {
  button.addEventListener("click", () => $(button.dataset.dialog).showModal());
});
document.querySelectorAll("[data-close-dialog]").forEach(button => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
window.addEventListener("resize", renderWheel);

// Keep the page stationary, including elastic scrolling on mobile Safari.
let lastTouchY = 0;
document.addEventListener("touchstart", event => {
  if(event.touches.length === 1) lastTouchY = event.touches[0].clientY;
}, {passive:true});
document.addEventListener("touchmove", event => {
  if(event.touches.length !== 1){
    if(event.cancelable) event.preventDefault();
    return;
  }
  const y = event.touches[0].clientY;
  const delta = y - lastTouchY;
  lastTouchY = y;
  let node = event.target instanceof Element ? event.target : null;
  while(node && node !== document.body){
    const overflow = getComputedStyle(node).overflowY;
    if(/^(auto|scroll)$/.test(overflow) && node.scrollHeight > node.clientHeight){
      const canScroll = (delta > 0 && node.scrollTop > 0) ||
        (delta < 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1);
      if(canScroll) return;
    }
    node = node.parentElement;
  }
  if(event.cancelable) event.preventDefault();
}, {passive:false});
["gesturestart", "gesturechange"].forEach(type => {
  document.addEventListener(type, event => event.preventDefault(), {passive:false});
});
