/* TokenForge — IDO presale (mirrors IDOPresale.sol math) */
(() => {
  const SH = window.NovaShell;
  const RATE = 100;                 // PRJ per USDC
  const HARD_CAP = 1_000_000;       // USDC
  const KEY = 'nova_tokenforge_v1';
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const $ = id => document.getElementById(id);

  let state = load();
  function fresh() { return { connected: false, mode: '', address: '', usdc: 10000, contributed: 0, claimed: false, created: null }; }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...fresh(), ...s } : fresh(); } catch { return fresh(); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
  const baseRaised = 428_750; // other contributors
  const raised = () => baseRaised + state.contributed;
  const myAlloc = () => state.contributed * RATE;

  function refresh() {
    const r = raised(), pct = Math.min(100, r / HARD_CAP * 100);
    $('statRaised').innerHTML = `${fmt(r)} <small>USDC</small>`;
    $('statProgress').textContent = pct.toFixed(1) + '%';
    $('progressFill').style.width = pct + '%';
    $('raisedLabel').textContent = `${fmt(r)} / ${fmt(HARD_CAP)} USDC`;
    $('pctLabel').textContent = pct.toFixed(1) + '%';
    $('usdcBal').textContent = fmt(state.usdc, 2);
    $('estTokens').textContent = fmt((Number($('buyAmt').value) || 0) * RATE) + ' PRJ';
    $('myAlloc').textContent = fmt(myAlloc()) + ' PRJ';
    $('posContrib').textContent = fmt(state.contributed, 2) + ' USDC';
    $('posAlloc').textContent = fmt(myAlloc()) + ' PRJ';
    $('claimAmt').innerHTML = `${fmt(state.claimed ? 0 : myAlloc())} <small>PRJ</small>`;
    $('buyBtn').textContent = state.connected ? 'Contribute USDC' : 'Connect Wallet to Contribute';
    $('claimBtn').textContent = state.connected ? 'Claim Allocation' : 'Connect Wallet to Claim';
  }

  SH.initTheme();
  SH.initWallet({
    state, connectBtn: $('connectBtn'), balanceLabel: '10,000 USDC',
    onConnect: () => { save(); refresh(); }, onDisconnect: () => { save(); refresh(); }
  });

  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    ['create','buy','claim'].forEach(k => $('tab-' + k).classList.toggle('hidden', k !== t.dataset.tab));
    refresh();
  }));

  document.querySelectorAll('[data-bpct]').forEach(b => b.onclick = () => {
    $('buyAmt').value = (state.usdc * Number(b.dataset.bpct) / 100).toFixed(2); refresh();
  });
  $('buyAmt').addEventListener('input', refresh);
  $('tkSupply').addEventListener('input', () => {
    const s = Number($('tkSupply').value) || 0;
    $('idoAllocPreview').textContent = '50% of supply (' + fmt(s * 0.5) + ')';
  });

  $('createBtn').onclick = () => {
    const name = $('tkName').value.trim(), sym = $('tkSymbol').value.trim().toUpperCase(), sup = Number($('tkSupply').value);
    if (!name || !sym || !(sup > 0)) return SH.toast('Fill in name, symbol and supply');
    state.created = { name, sym, sup };
    save();
    SH.toast(`Deployment preview ready: ${name} (${sym}) · ${fmt(sup)} supply ✓`);
  };

  function needConn() { if (!state.connected) { $('walletModal').classList.remove('hidden'); SH.toast('Connect a wallet first'); return false; } return true; }
  $('buyBtn').onclick = () => {
    if (!needConn()) return;
    const amt = Number($('buyAmt').value);
    if (!(amt > 0)) return SH.toast('Enter an amount');
    if (amt > state.usdc) return SH.toast('Insufficient USDC');
    if (raised() + amt > HARD_CAP) return SH.toast('Exceeds hard cap');
    state.usdc -= amt; state.contributed += amt; save();
    $('buyAmt').value = ''; refresh();
    SH.toast(`Contributed ${fmt(amt, 2)} USDC → ${fmt(amt * RATE)} PRJ ✓`);
  };
  $('claimBtn').onclick = () => {
    if (!needConn()) return;
    if (state.claimed || state.contributed <= 0) return SH.toast('Nothing to claim');
    state.claimed = true; save(); refresh();
    SH.toast(`Claimed ${fmt(myAlloc())} PRJ ✓`);
  };

  // Tokenomics donut
  function drawDonut() {
    const data = [['IDO / Public', 30, '#f59e0b'], ['Ecosystem', 25, '#ec4899'], ['Team (vested)', 20, '#8b5cf6'], ['Treasury', 15, '#22d3ee'], ['Liquidity', 10, '#34d399']];
    const r = 58, cx = 80, cy = 80, c = 2 * Math.PI * r;
    const light = document.documentElement.getAttribute('data-theme') === 'light';
    let acc = 0;
    $('donut').innerHTML = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${light ? '#e6eaf6' : 'rgba(255,255,255,.08)'}" stroke-width="20"/>` +
      data.map(([label, pct, col]) => {
        const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col}" stroke-width="20" stroke-dasharray="${c * pct / 100} ${c}" stroke-dashoffset="${-c * acc / 100}" transform="rotate(-90 ${cx} ${cy})"/>`;
        acc += pct; return seg;
      }).join('') +
      `<text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="${light ? '#121a36' : '#f4f6ff'}" font-size="13" font-weight="700">PRJ</text>`;
    $('legend').innerHTML = data.map(([label, pct, col]) => `<div class="legend-row"><span class="legend-dot" style="background:${col}"></span>${label}<b>${pct}%</b></div>`).join('');
  }
  window.addEventListener('nova-theme', drawDonut);
  drawDonut();
  refresh();
})();
