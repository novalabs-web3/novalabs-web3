/* MintVault — ERC-721 mint + marketplace */
(() => {
  const SH = window.NovaShell;
  const PRICE = 0.01, MAX_SUPPLY = 1000, MAX_PER_WALLET = 3, FEE = 0.025;
  const KEY = 'nova_mintvault_v1';
  const $ = id => document.getElementById(id);
  const MARKET = { 7: 0.04, 12: 0.055, 23: 0.038, 41: 0.06 };

  let state = load();
  function fresh() { return { connected: false, mode: '', address: '', eth: 2, minted: 428, owned: [], listed: {}, selected: null, qty: 1 }; }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...fresh(), ...s } : fresh(); } catch { return fresh(); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

  // deterministic generative art per token id
  function art(id, w = 300, h = 300) {
    const palettes = [['#8b5cf6','#22d3ee'],['#f59e0b','#ec4899'],['#22d3ee','#3b82f6'],['#34d399','#8b5cf6'],['#fb7185','#f59e0b']];
    const [c1, c2] = palettes[id % palettes.length];
    let shapes = '';
    for (let i = 0; i < 6; i++) {
      const seed = (id * 37 + i * 91) % 360;
      const cx = 40 + ((id * 53 + i * 71) % (w - 80));
      const cy = 40 + ((id * 29 + i * 47) % (h - 80));
      const r = 22 + ((id * 13 + i * 17) % 55);
      shapes += `<g transform="rotate(${seed} ${cx} ${cy})"><rect x="${cx-r}" y="${cy-r*0.35}" width="${r*2}" height="${r*0.7}" rx="8" fill="${i%2?c1:c2}" opacity="${0.35+i*0.09}" stroke="rgba(255,255,255,.25)" stroke-width="1.5"/></g>`;
    }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="bg${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c1}" stop-opacity=".35"/><stop offset="1" stop-color="${c2}" stop-opacity=".25"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#bg${id})"/>${shapes}<circle cx="${w/2}" cy="${h/2}" r="${Math.min(w,h)*0.22}" fill="none" stroke="${c2}" stroke-width="2" opacity=".5"/><text x="${w-16}" y="${h-14}" text-anchor="end" fill="rgba(255,255,255,.75)" font-size="14" font-weight="800">#${id}</text></svg>`;
  }

  function refresh() {
    $('statMinted').innerHTML = `${state.minted} <small>/ ${MAX_SUPPLY}</small>`;
    $('ethBal').textContent = state.eth.toFixed(2);
    $('qVal').textContent = state.qty;
    $('mintCost').textContent = (state.qty * PRICE).toFixed(3) + ' ETH';
    $('ownedCount').textContent = `${state.owned.length} / ${MAX_PER_WALLET}`;
    $('mintBtn').textContent = state.connected ? `Mint ${state.qty} NFT${state.qty>1?'s':''} · ${(state.qty*PRICE).toFixed(3)} ETH` : 'Connect Wallet to Mint';
    $('buyNftBtn').textContent = state.connected ? 'Buy NFT' : 'Connect Wallet to Buy';
    const tid = Number($('buyTokenId').value);
    const p = MARKET[tid];
    $('marketPrice').textContent = p ? p.toFixed(3) + ' ETH' : '—';
    $('sellerRecv').textContent = p ? (p * (1 - FEE)).toFixed(4) + ' ETH' : '—';
    $('mintArt').innerHTML = art(state.minted + 1, 480, 300);
    renderGallery();
  }
  function renderGallery() {
    const ids = Array.from({ length: 8 }, (_, i) => 1 + ((state.minted - 1 + i) % Math.max(1, state.minted)));
    $('gallery').innerHTML = ids.map(id => `<div class="g-item" title="Token #${id}">${art(id,120,120)}<span class="g-id">#${id}</span></div>`).join('');
    $('myGallery').innerHTML = state.owned.length
      ? state.owned.map(id => `<div class="g-item ${state.selected===id?'selected':''}" data-own="${id}">${art(id,120,120)}<span class="g-id">#${id}${state.listed[id]?' · LISTED':''}</span></div>`).join('')
      : '<div class="g-empty">No NFTs minted yet. Mint one to see it here.</div>';
    document.querySelectorAll('[data-own]').forEach(el => el.onclick = () => { state.selected = Number(el.dataset.own); save(); renderGallery(); });
  }

  SH.initTheme();
  SH.initWallet({ state, connectBtn: $('connectBtn'), balanceLabel: '2.00 ETH', onConnect: () => { save(); refresh(); }, onDisconnect: () => { save(); refresh(); } });

  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    ['mint','market','mine'].forEach(k => $('tab-' + k).classList.toggle('hidden', k !== t.dataset.tab));
    refresh();
  }));

  $('qMinus').onclick = () => { state.qty = Math.max(1, state.qty - 1); save(); refresh(); };
  $('qPlus').onclick = () => { state.qty = Math.min(MAX_PER_WALLET - state.owned.length, state.qty + 1); save(); refresh(); };
  $('buyTokenId').addEventListener('input', refresh);

  function needConn() { if (!state.connected) { $('walletModal').classList.remove('hidden'); SH.toast('Connect a wallet first'); return false; } return true; }
  $('mintBtn').onclick = () => {
    if (!needConn()) return;
    const cost = state.qty * PRICE;
    if (state.owned.length + state.qty > MAX_PER_WALLET) return SH.toast('Wallet limit: 3 per wallet');
    if (state.minted + state.qty > MAX_SUPPLY) return SH.toast('Sold out');
    if (state.eth < cost) return SH.toast('Insufficient ETH');
    state.eth -= cost;
    for (let i = 0; i < state.qty; i++) state.owned.push(state.minted + 1 + i);
    state.minted += state.qty; save(); refresh();
    SH.toast(`Minted ${state.qty} NFT${state.qty>1?'s':''} ✓`);
  };
  $('buyNftBtn').onclick = () => {
    if (!needConn()) return;
    const tid = Number($('buyTokenId').value), p = MARKET[tid];
    if (!p) return SH.toast('Token not listed (try #7, #12, #23, #41)');
    if (state.eth < p) return SH.toast('Insufficient ETH');
    state.eth -= p; state.owned.push(tid); delete MARKET[tid];
    $('buyTokenId').value = ''; save(); refresh();
    SH.toast(`Bought NFT #${tid} for ${p} ETH ✓`);
  };
  $('listBtn').onclick = () => {
    if (!needConn()) return;
    const id = state.selected;
    if (!id || !state.owned.includes(id)) return SH.toast('Select one of your NFTs first');
    state.listed[id] = 0.04; save(); refresh();
    SH.toast(`Listed NFT #${id} at 0.04 ETH ✓`);
  };

  refresh();
})();
