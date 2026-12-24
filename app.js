/* Cedar & Clay demo store + Torooq-style chat assistant */
const SHIPPING = 6, FREE_OVER = 75;

const PRODUCTS = [
  {id:"mug", tint:"linear-gradient(150deg,#efe7db,#ded2bf)",   name:"Stoneware Mug Set", price:32, stock:12, glyph:"☕", desc:"Set of 4 matte stoneware mugs, 300 ml each."},
  {id:"towel", tint:"linear-gradient(150deg,#e9eee6,#d3ddcd)", name:"Linen Tea Towel",   price:14, stock:30, glyph:"🧺", desc:"Stonewashed linen, 50 × 70 cm, gets softer every wash."},
  {id:"board", tint:"linear-gradient(150deg,#f0e6d6,#dcc9a9)", name:"Oak Cutting Board", price:48, stock:7,  glyph:"🪵", desc:"Solid white oak, 40 × 25 cm, food-safe oil finish."},
  {id:"pour", tint:"linear-gradient(150deg,#e8e9ee,#cfd2dc)",  name:"Ceramic Pour-Over", price:36, stock:0,  glyph:"⏳", desc:"Hand-glazed dripper for one or two cups."},
  {id:"candle", tint:"linear-gradient(150deg,#f7edd8,#ecd9b2)",name:"Beeswax Candle",    price:18, stock:24, glyph:"🕯️", desc:"100% beeswax, 40-hour burn, unscented."},
  {id:"tray", tint:"linear-gradient(150deg,#e9ddd2,#cdb8a4)",  name:"Walnut Serving Tray", price:56, stock:5, glyph:"🍽️", desc:"Walnut with brass handles, 45 cm long."},
  {id:"apron", tint:"linear-gradient(150deg,#e6e4de,#cbc7bc)", name:"Cotton Canvas Apron", price:38, stock:15, glyph:"🥼", desc:"Heavyweight canvas, adjustable neck strap, two pockets."},
  {id:"jar", tint:"linear-gradient(150deg,#e5eef0,#c9dde0)",   name:"Glass Storage Jar", price:22, stock:20, glyph:"🫙", desc:"1 L borosilicate jar with a bamboo lid."}
];

/* ---------- storefront ---------- */
const grid = document.getElementById("grid");
grid.innerHTML = PRODUCTS.map(p => `
  <article class="card">
    <div class="thumb" style="background:${p.tint}">
      <span class="shine"></span>
      <span class="mono">${p.name.split(" ").map(w => w[0]).join("").slice(0, 2)}</span>
      ${p.stock === 0 ? '<span class="badge out">Sold out</span>'
        : p.stock < 8 ? `<span class="badge low">Only ${p.stock} left</span>` : ''}
    </div>
    <div class="body">
      <div class="name">${p.name}</div>
      <div class="desc">${p.desc}</div>
      <div class="row">
        <span class="price">$${p.price}</span>
        <button class="add" data-id="${p.id}" ${p.stock === 0 ? "disabled" : ""}>
          ${p.stock === 0 ? "Sold out" : "Add"}
        </button>
      </div>
      <button class="ask" data-ask="${p.id}">Ask the assistant about this</button>
    </div>
  </article>`).join("");
document.getElementById("yr").textContent = new Date().getFullYear();
const heroAsk = document.getElementById("hero-ask");
if (heroAsk) heroAsk.onclick = () => { openChat(); setChips(["Shipping", "Returns", "What do you sell?", "Order the stoneware mug set"]); };
grid.addEventListener("click", e => {
  const ask = e.target.closest("button.ask");
  if (ask){
    const p = PRODUCTS.find(x => x.id === ask.dataset.ask);
    openChat();
    const q = `how much is the ${p.name.toLowerCase()}?`;
    userSay(q); handle(q);
    return;
  }
  const b = e.target.closest("button.add"); if (!b) return;
  const p = PRODUCTS.find(x => x.id === b.dataset.id);
  openChat();
  botSay(`Nice pick — the ${p.name} is $${p.price}. Want me to take the order? Just say "order the ${p.name.toLowerCase()}".`);
});

/* ---------- chat shell ---------- */
const chat = document.getElementById("chat"), log = document.getElementById("log"),
      chips = document.getElementById("chips"), form = document.getElementById("cform"),
      input = document.getElementById("cin");

function openChat(){ chat.classList.add("open"); input.focus(); }
document.getElementById("chat-launch").onclick = openChat;
document.getElementById("chat-close").onclick = () => chat.classList.remove("open");
form.onsubmit = e => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ""; userSay(v); handle(v); };

function bubble(text, who){
  const d = document.createElement("div");
  d.className = "msg " + who; d.textContent = text; log.appendChild(d);
  log.scrollTop = log.scrollHeight; return d;
}
function userSay(t){ bubble(t, "user"); }
function botSay(t, delay = 420){
  const d = bubble("typing…", "bot typing");
  return new Promise(res => setTimeout(() => { d.remove(); bubble(t, "bot"); res(); }, delay));
}
function setChips(list){
  chips.innerHTML = "";
  list.forEach(t => {
    const c = document.createElement("button");
    c.className = "chip"; c.type = "button"; c.textContent = t;
    c.onclick = () => { userSay(t); handle(t); };
    chips.appendChild(c);
  });
}

/* ---------- assistant ---------- */
const money = n => "$" + (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, "");
const byId = id => PRODUCTS.find(p => p.id === id);
const inStock = () => PRODUCTS.filter(p => p.stock > 0);

function findProduct(text){
  const t = " " + text.toLowerCase() + " ";
  let best = null, bestLen = 0;
  for (const p of PRODUCTS){
    const keys = [p.name.toLowerCase(), p.id, ...p.name.toLowerCase().split(" ").filter(w => w.length > 3)];
    for (const k of keys){
      if (t.includes(k) && k.length > bestLen){ best = p; bestLen = k.length; }
    }
  }
  if (!best){
    const syn = {mug:"mug", mugset:"mug", cup:"mug", towel:"towel", linen:"towel",
      board:"board", chopping:"board", "pour":"pour", coffee:"pour", dripper:"pour",
      candle:"candle", wax:"candle", tray:"tray", apron:"apron", jar:"jar", glass:"jar"};
    for (const [k, id] of Object.entries(syn)) if (t.includes(k)) return byId(id);
  }
  return best;
}

let order = null; // {items:[{p,qty}], stage, name, email, address}

function cartTotal(){
  const sub = order.items.reduce((n, l) => n + l.p.price * l.qty, 0);
  const ship = sub >= FREE_OVER ? 0 : SHIPPING;
  return {sub, ship, total: sub + ship};
}
function cartLines(){
  return order.items.map(l => `• ${l.qty} × ${l.p.name} — ${money(l.p.price * l.qty)}`).join("\n");
}

function startOrder(p, qty = 1){
  order = {items:[{p, qty}], name:null, email:null, address:null, stage:"more"};
  return botSay(`Added ${qty} × ${p.name} — ${money(p.price * qty)}.\n\nAnything else, or shall I take your details?`);
}

function summary(){
  const {sub, ship, total} = cartTotal();
  return `Order so far:\n${cartLines()}\n• Shipping — ${ship ? money(ship) : "free"}\nTotal — ${money(total)}\n\nShip to: ${order.name}, ${order.address}\nContact: ${order.email}\n\nShall I confirm it? (yes / no)`;
}

async function handle(raw){
  const t = raw.toLowerCase().trim();

  /* order flow */
  if (order){
    if (order.stage === "more"){
      const more = findProduct(t);
      if (more && more.stock > 0 && !/^(no|nope|that.s it|checkout|done|nothing)/.test(t)){
        const q = t.match(/(\d+)\s*(x|of)?\s/); const qty = q ? Math.max(1, Math.min(more.stock, +q[1])) : 1;
        const line = order.items.find(l => l.p.id === more.id);
        if (line) line.qty += qty; else order.items.push({p:more, qty});
        return botSay(`Added ${qty} × ${more.name} — ${money(more.price * qty)}.\n\nAnything else?`);
      }
      order.stage = "name";
      setChips([]);
      return botSay("Perfect. What's your name?");
    }
    if (order.stage === "name"){
      order.name = raw.trim(); order.stage = "email";
      return botSay(`Thanks, ${order.name.split(" ")[0]}. What email should the order be under?`);
    }
    if (order.stage === "email"){
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim()))
        return botSay("That doesn't look like an email — can you type it again?");
      order.email = raw.trim(); order.stage = "address";
      return botSay("And the shipping address? Street, city, state and ZIP is perfect.");
    }
    if (order.stage === "address"){
      order.address = raw.trim(); order.stage = "confirm";
      setChips(["Yes, confirm", "No, cancel"]);
      return botSay(summary());
    }
    if (order.stage === "confirm"){
      if (/^(y|yes|yeah|yep|sure|ok|okay|confirm|do it|go ahead|yes, confirm)/.test(t)){
        const {total} = cartTotal();
        const num = "CC-" + Math.floor(100000 + Math.random() * 899999);
        order.items.forEach(l => { l.p.stock = Math.max(0, l.p.stock - l.qty); });
        const done = order; order = null;
        renderStock();
        setChips(["Shipping", "Returns", "See the collection"]);
        return botSay(`Order ${num} is in.\n\n${done.items.map(l => `${l.qty} × ${l.p.name}`).join("\n")}\nTotal ${money(total)}\n\nIn a live store this is where the confirmation email goes to ${done.email} and the studio is notified. This is a demo — nothing was charged and no email was sent.`);
      }
      if (/^(n|no|nope|cancel|stop|no, cancel)/.test(t)){
        order = null; setChips(["See the collection", "Shipping", "Returns"]);
        return botSay("No problem, I've cancelled that. Anything else I can check?");
      }
      return botSay("Just say yes to confirm, or no to cancel.");
    }
  }

  /* intents */
  const p = findProduct(t);

  if (/^(hi|hey|hello|good (morning|afternoon|evening))\b/.test(t))
    return botSay("Hi! I'm the Cedar & Clay assistant. I can check prices and stock, explain shipping and returns, or take an order right here.");

  if (/\b(order|buy|purchase|checkout|check out)\b/.test(t)){
    if (p){
      if (p.stock === 0) return botSay(`The ${p.name} is sold out right now — it's usually back within two weeks. Anything else I can check?`);
      const q = t.match(/(\d+)\s*(x|of)?\s/); const qty = q ? Math.max(1, Math.min(p.stock, +q[1])) : 1;
      setChips(["1", "2", "3"]);
      return startOrder(p, qty);
    }
    return botSay("Happy to take an order — which piece would you like?") && setChips(PRODUCTS.slice(0,4).map(x => "Order the " + x.name.toLowerCase()));
  }

  if (/\b(stock|in stock|available|sold out|have|left)\b/.test(t)){
    if (p) return botSay(p.stock === 0
      ? `The ${p.name} is sold out right now — usually back within two weeks.`
      : `Yes — ${p.stock} × ${p.name} in stock (${money(p.price)} each).`);
    const out = PRODUCTS.filter(x => x.stock === 0).map(x => x.name);
    return botSay(`Everything except ${out.join(", ")} is in stock today. Which piece were you after?`);
  }

  if (/\b(ship|shipping|delivery|deliver|postage|how long)\b/.test(t)){
    setChips(["Returns", "What do you sell?", "Order the stoneware mug set"]);
    const ABROAD = /\b(canada|canadian|mexico|mexican|uk|united kingdom|britain|british|england|scotland|wales|ireland|france|germany|spain|italy|netherlands|belgium|switzerland|austria|sweden|norway|denmark|finland|poland|portugal|greece|turkey|egypt|saudi|emirates|uae|dubai|qatar|kuwait|bahrain|oman|israel|jordan|lebanon|morocco|algeria|tunisia|nigeria|kenya|ghana|south africa|india|pakistan|bangladesh|sri lanka|china|japan|korea|singapore|malaysia|indonesia|philippines|vietnam|thailand|australia|new zealand|brazil|argentina|chile|colombia|peru|abroad|international|internationally|overseas|outside the us|outside of the us|outside the united states|europe|asia|africa|middle east)\b/;
    if (ABROAD.test(t)) return botSay("We ship inside the United States only, so I can't send an order to another country. If you're outside the US, this store can't take your order.");
    const US = /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|us|usa|united states|america)\b/;
    const m = raw.match(/\bto\s+([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?)/);
    const place = m ? m[1] : null;
    const where = place && US.test(place.toLowerCase()) ? `We ship anywhere in the US, including ${place}. ` : "We ship anywhere in the US. ";
    return botSay(`${where}Flat $6 shipping, free over $${FREE_OVER}. Orders leave the studio in 1–2 business days and arrive in 3–5.`);
  }

  if (/\b(price|cost|how much|much is)\b/.test(t)){
    if (p){ setChips([`Order the ${p.name.toLowerCase()}`, "Shipping", "Returns"]);
      return botSay(`${p.name} — ${money(p.price)}. ${p.stock === 0 ? "It's sold out at the moment." : p.stock < 8 ? `Only ${p.stock} left.` : "In stock."}`);
    }
    setChips(["Shipping", "Returns", "Order the stoneware mug set"]);
    return botSay("Here's the price list:\n" + PRODUCTS.map(x => `• ${x.name} — ${money(x.price)}`).join("\n"));
  }

  if (/\b(return|refund|exchange|send back)\b/.test(t))
    return botSay("30 days on unused items in their original packaging. If something arrived damaged or wrong, we pay the return shipping — just reply to your confirmation email.");

  if (/\b(catalog|catalogue|collection|products|what do you sell|list)\b/.test(t)){
    setChips(PRODUCTS.slice(0,4).map(x => "How much is the " + x.name.toLowerCase() + "?"));
    return botSay("Eight pieces at the moment:\n" + PRODUCTS.map(x => `• ${x.name} — ${money(x.price)}${x.stock === 0 ? " (sold out)" : ""}`).join("\n"));
  }

  if (/\b(pay|payment|card|paypal|apple pay)\b/.test(t))
    return botSay("Card and PayPal both work at checkout. Nothing is charged until the order is confirmed.");

  if (/\b(where|located|made|studio|who)\b/.test(t))
    return botSay("We're a two-person studio in Portland. Everything is made and packed by hand.");

  if (/\b(thank|thanks|cheers)\b/.test(t))
    return botSay("Anytime. Anything else you want me to check?");

  if (/\b(human|person|agent|someone|talk to)\b/.test(t))
    return botSay("I can pass this to the studio — leave your email and someone replies within one business day. (In the real store this hands the chat to WhatsApp with the whole conversation attached.)");

  /* fallback */
  setChips(["Shipping", "Returns", "What do you sell?", "Order the stoneware mug set"]);
  return botSay("I don't have that one yet — I can help with prices, stock, shipping, returns or placing an order. If you'd rather ask a person, say \"human\" and I'll hand the chat over.");
}

function renderStock(){
  PRODUCTS.forEach(p => {
    const btn = grid.querySelector(`button.add[data-id="${p.id}"]`);
    if (!btn) return;
    btn.disabled = p.stock === 0;
    btn.textContent = p.stock === 0 ? "Sold out" : "Add";
  });
}

/* opening message */
setTimeout(() => {
  bubble("Hi 👋 I'm the Cedar & Clay assistant. Ask me a price, whether something is in stock, or say \"order\" and I'll take it from there.", "bot");
  setChips(["Shipping", "Returns", "What do you sell?", "How much is the oak cutting board?"]);
}, 600);
