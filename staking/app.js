/* NovaStake dApp — Synthetix-style reward-per-token accounting
   used by StakingVault.sol, so the numbers behave like a real on-chain vault. */
(() => {
  const REWARD_RATE = 0.4;           // STK per second (matches deployment config)
  const INITIAL_BAL = 10000;         // starting balance
  const POOL_SEED = 10_000_000;      // existing pool stake -> APY ~126%
  const KEY = 'novastake_v2';

  const fmt = (n, d = 2) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const $ = (id) => document.getElementById(id);

  // ---- State (mirrors on-chain mappings) ----
  let state = load();
  function fresh() {
    return {
      connected: false, mode: null, address: '',
      wallet: INITIAL_BAL,
      staked: 0,                 // user's staked balance
      totalStaked: POOL_SEED,    // pool total (other stakers included for realistic APY)
      rewards: 0,                // user's accrued-but-unclaimed rewards
      userPaid: 0,               // userRewardPerTokenPaid
      rpt: 0,                    // rewardPerTokenStored
      lastUpdate: Date.now() / 1000,
      rewardsPaid: 1_248_600,    // protocol total distributed
    };
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...fresh(), ...s } : fresh(); }
    catch { return fresh(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

  // ---- Reward math (same as StakingVault.sol) ----
  function sync() {
    const now = Date.now() / 1000;
    const dt = Math.max(0, now - state.lastUpdate);
    if (state.totalStaked > 0) {
      state.rpt += (dt * REWARD_RATE) / state.totalStaked;
    }
    state.lastUpdate = now;
  }
  function earned() {
    return state.staked * (state.rpt - state.userPaid) + state.rewards;
  }
  function apy() {
    if (state.totalStaked <= 0) return 0;
    return (REWARD_RATE * 86400 * 365 / state.totalStaked) * 100;
  }

  // ---- Theme ----
  const root = document.documentElement;
  const savedTheme = localStorage.getItem('novastake_theme') || 'dark';
  function applyTheme(t) {
    root.setAttribute('data-theme', t === 'system'
      ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t);
    document.querySelectorAll('[data-theme-opt]').forEach(b => b.classList.toggle('active', b.dataset.themeOpt === t));
    localStorage.setItem('novastake_theme', t);
    drawChart();
  }
  document.querySelectorAll('[data-theme-opt]').forEach(b => b.onclick = () => applyTheme(b.dataset.themeOpt));
  applyTheme(savedTheme);

  // ---- Toast ----
  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  // ---- Wallet ----
  function connectUI() {
    const c = state.connected;
    $('connectBtn').textContent = c ? shortAddr(state.address) : 'Connect Wallet';
    $('stakeBtn').textContent = c ? 'Stake STK' : 'Connect Wallet to Stake';
    $('unstakeBtn').textContent = c ? 'Unstake STK' : 'Connect Wallet to Unstake';
    $('claimBtn').textContent = c ? 'Claim Rewards' : 'Connect Wallet to Claim';
    refresh();
  }
  function shortAddr(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : ''; }
  $('connectBtn').onclick = () => {
    if (state.connected) {
      state.connected = false; state.mode = null; state.address = '';
      save(); connectUI(); toast('Wallet disconnected');
    } else $('walletModal').classList.remove('hidden');
  };
  $('closeModal').onclick = () => $('walletModal').classList.add('hidden');
  $('walletModal').onclick = (e) => { if (e.target === $('walletModal')) $('walletModal').classList.add('hidden'); };
  $('quickWallet').onclick = () => {
    state.connected = true; state.mode = 'quick'; state.address = '0x7a3F…9D2e';
    save(); $('walletModal').classList.add('hidden'); connectUI(); toast('Wallet connected · 10,000 STK');
  };
  $('mmWallet').onclick = async () => {
    if (!window.ethereum) { toast('No browser wallet detected — use Instant Connect'); return; }
    try {
      const accs = await window.ethereum.request({ method: 'eth_requestAccounts' });
      state.connected = true; state.mode = 'metamask'; state.address = accs[0];
      save(); $('walletModal').classList.add('hidden'); connectUI(); toast('Wallet connected');
    } catch { toast('Connection rejected'); }
  };

  // ---- Tabs ----
  let activeTab = 'stake';
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    ['stake', 'unstake', 'claim'].forEach(k => $('tab-' + k).classList.toggle('hidden', k !== t.dataset.tab));
    activeTab = t.dataset.tab; refresh();
  }));

  // ---- Inputs ----
  function requireConn() {
    if (!state.connected) { $('walletModal').classList.remove('hidden'); toast('Connect a wallet first'); return false; }
    return true;
  }
  document.querySelectorAll('[data-pct]').forEach(b => b.onclick = () => {
    $('stakeAmt').value = (state.wallet * Number(b.dataset.pct) / 100).toFixed(2); refresh();
  });
  document.querySelectorAll('[data-upct]').forEach(b => b.onclick = () => {
    $('unstakeAmt').value = (state.staked * Number(b.dataset.upct) / 100).toFixed(2); refresh();
  });
  $('maxBtn').onclick = () => {
    if (activeTab === 'unstake') $('unstakeAmt').value = state.staked.toFixed(2);
    else $('stakeAmt').value = state.wallet.toFixed(2);
    refresh();
  };

  $('stakeBtn').onclick = () => {
    if (!requireConn()) return;
    sync();
    const amt = Number($('stakeAmt').value);
    if (!(amt > 0)) return toast('Enter an amount');
    if (amt > state.wallet) return toast('Insufficient balance');
    state.wallet -= amt; state.staked += amt; state.totalStaked += amt;
    state.userPaid = state.rpt; save();
    $('stakeAmt').value = ''; refresh();
    toast(`Staked ${fmt(amt)} STK ✓`);
  };
  $('unstakeBtn').onclick = () => {
    if (!requireConn()) return;
    sync();
    const amt = Number($('unstakeAmt').value);
    if (!(amt > 0)) return toast('Enter an amount');
    if (amt > state.staked) return toast('Insufficient staked balance');
    state.rewards = earned(); state.userPaid = state.rpt;
    state.staked -= amt; state.totalStaked -= amt; state.wallet += amt;
    save(); $('unstakeAmt').value = ''; refresh();
    toast(`Unstaked ${fmt(amt)} STK ✓`);
  };
  $('claimBtn').onclick = () => {
    if (!requireConn()) return;
    sync();
    const p = earned();
    if (p <= 0.0000001) return toast('No rewards to claim yet');
    state.rewards = 0; state.userPaid = state.rpt;
    state.wallet += p; state.rewardsPaid += p; save(); refresh();
    toast(`Claimed ${fmt(p, 4)} STK ✓`);
  };

  // ---- Refresh UI ----
  function refresh() {
    sync();
    const e = earned(), a = apy();
    $('statTvl').innerHTML = `${fmt(state.totalStaked, 0)} <small>STK</small>`;
    $('statApy').textContent = a.toFixed(1) + '%';
    $('statPaid').innerHTML = `${fmt(state.rewardsPaid, 0)} <small>STK</small>`;
    $('walletBal').textContent = fmt(state.wallet);
    $('stakedForUn').textContent = fmt(state.staked);
    $('pendingOnUn').textContent = fmt(e, 6) + ' STK';
    $('claimAmt').innerHTML = `${fmt(e, 6)} <small>STK</small>`;
    $('claimRate').textContent = fmt(state.totalStaked > 0 ? REWARD_RATE * state.staked / state.totalStaked : 0, 6);
    $('posStaked').textContent = fmt(state.staked) + ' STK';
    $('posPending').textContent = fmt(e, 6) + ' STK';
    $('posShare').textContent = (state.totalStaked > 0 ? state.staked / state.totalStaked * 100 : 0).toFixed(2) + '%';
    $('posYearly').textContent = fmt(state.totalStaked > 0 ? REWARD_RATE * 86400 * 365 * state.staked / state.totalStaked : 0) + ' STK';

    const st = Number($('stakeAmt').value) || 0;
    const daily = state.totalStaked > 0 ? REWARD_RATE * 86400 * st / state.totalStaked : 0;
    $('estDaily').textContent = fmt(daily) + ' STK';
    $('estMonthly').textContent = fmt(daily * 30) + ' STK';
    drawChart(daily);
  }

  // ---- Chart ----
  function drawChart(dailyOverride) {
    const svg = $('chart');
    const st = Number($('stakeAmt').value) || 0;
    const daily = dailyOverride !== undefined && !isNaN(dailyOverride)
      ? dailyOverride
      : (state.totalStaked > 0 ? REWARD_RATE * 86400 * st / state.totalStaked : 0);
    const values = Array.from({ length: 31 }, (_, i) => daily * i);
    const max = Math.max(...values, 1);
    const w = 520, h = 170, pad = 12;
    const pts = values.map((v, i) => [pad + (w - 2 * pad) * i / 30, h - pad - (h - 2 * pad) * (v / max)]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${h - pad} L${pts[0][0].toFixed(1)},${h - pad} Z`;
    const light = root.getAttribute('data-theme') === 'light';
    const c1 = light ? '#7c3aed' : '#a78bfa', c2 = light ? '#0891b2' : '#22d3ee';
    svg.innerHTML = `
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="0"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
        <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c1}" stop-opacity=".35"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></linearGradient>
      </defs>
      <path d="${area}" fill="url(#ag)"/>
      <path d="${line}" fill="none" stroke="url(#lg)" stroke-width="3" stroke-linecap="round"/>
      <circle cx="${pts[30][0].toFixed(1)}" cy="${pts[30][1].toFixed(1)}" r="5" fill="${c2}"/>
    `;
  }

  $('stakeAmt').addEventListener('input', refresh);
  $('unstakeAmt').addEventListener('input', refresh);
  window.addEventListener('resize', () => drawChart());

  connectUI();
  setInterval(refresh, 1000); // live per-second reward tick
})();
