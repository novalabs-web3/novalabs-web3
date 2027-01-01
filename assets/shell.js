/* Shared shell: theme switch + wallet modal + toast. Attaches to elements with known IDs. */
window.NovaShell = (() => {
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const THEME_KEY = 'nova_theme';

  function applyTheme(t) {
    root.setAttribute('data-theme', t === 'system'
      ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t);
    document.querySelectorAll('[data-theme-opt]').forEach(b => b.classList.toggle('active', b.dataset.themeOpt === t));
    try { localStorage.setItem(THEME_KEY, t); } catch {}
    window.dispatchEvent(new Event('nova-theme'));
  }
  function initTheme() {
    document.querySelectorAll('[data-theme-opt]').forEach(b => b.onclick = () => applyTheme(b.dataset.themeOpt));
    applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  }

  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function shortAddr(a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : ''; }

  // wallet: {connected, mode, address, balance}
  function initWallet(opts) {
    const { state, connectBtn, onConnect, onDisconnect, balanceLabel } = opts;
    function updateBtn() {
      if (!connectBtn) return;
      connectBtn.textContent = state.connected ? shortAddr(state.address) : 'Connect Wallet';
    }
    connectBtn && (connectBtn.onclick = () => {
      if (state.connected) { onDisconnect && onDisconnect(); updateBtn(); toast('Wallet disconnected'); }
      else $('walletModal')?.classList.remove('hidden');
    });
    $('closeModal') && ($('closeModal').onclick = () => $('walletModal').classList.add('hidden'));
    $('walletModal') && ($('walletModal').onclick = e => { if (e.target === $('walletModal')) $('walletModal').classList.add('hidden'); });
    $('quickWallet') && ($('quickWallet').onclick = () => {
      state.connected = true; state.mode = 'quick'; state.address = '0x7a3F…9D2e';
      $('walletModal').classList.add('hidden'); updateBtn(); onConnect && onConnect();
      toast('Wallet connected' + (balanceLabel ? ' · ' + balanceLabel : ''));
    });
    $('mmWallet') && ($('mmWallet').onclick = async () => {
      if (!window.ethereum) { toast('No browser wallet detected — use Instant Connect'); return; }
      try {
        const accs = await window.ethereum.request({ method: 'eth_requestAccounts' });
        state.connected = true; state.mode = 'metamask'; state.address = accs[0];
        $('walletModal').classList.add('hidden'); updateBtn(); onConnect && onConnect();
        toast('Wallet connected');
      } catch { toast('Connection rejected'); }
    });
    updateBtn();
    return { updateBtn, toast };
  }

  return { initTheme, applyTheme, toast, shortAddr, initWallet };
})();
