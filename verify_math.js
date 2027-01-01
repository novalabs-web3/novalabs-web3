// Verify the Synthetix reward-per-token math used by StakingVault.sol and the frontend.
// Each case mirrors a Foundry test assertion in test/StakingVault.t.sol.
const R = 10; // rewardRate = 10 STK/s
const E18 = 1e18;

function makeVault() {
  return { total: 0, rpt: 0, last: 0, users: {} };
}
function sync(v, t) {
  if (v.total > 0) v.rpt += ((t - v.last) * R * E18) / v.total;
  v.last = t;
}
function stake(v, u, amt, t) {
  sync(v, t);
  if (!v.users[u]) v.users[u] = { bal: 0, paid: 0, rewards: 0 };
  const x = v.users[u];
  x.rewards = (x.bal * (v.rpt - x.paid)) / E18 + x.rewards;
  x.paid = v.rpt;
  x.bal += amt; v.total += amt;
}
function unstake(v, u, amt, t) {
  sync(v, t);
  const x = v.users[u];
  x.rewards = (x.bal * (v.rpt - x.paid)) / E18 + x.rewards;
  x.paid = v.rpt;
  x.bal -= amt; v.total -= amt;
}
function earned(v, u, t) {
  const x = v.users[u];
  return (x.bal * (v.rpt + (v.total > 0 ? (t - v.last) * R * E18 / v.total : 0) - x.paid)) / E18 + x.rewards;
}
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

let pass = 0, fail = 0;
function check(name, got, want) {
  const ok = near(got, want);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: got ${got}, want ${want}`);
  ok ? pass++ : fail++;
}

// test_RewardsAccrueOverTime
{
  const v = makeVault(); stake(v, 'alice', 1000, 0);
  check('sole staker +100s', earned(v, 'alice', 100), 1000);
}
// test_ProportionalRewardsTwoStakers
{
  const v = makeVault(); stake(v, 'alice', 1000, 0); stake(v, 'bob', 3000, 0);
  check('alice 25% +40s', earned(v, 'alice', 40), 100);
  check('bob 75% +40s', earned(v, 'bob', 40), 300);
}
// test_UnstakeKeepsRewards
{
  const v = makeVault(); stake(v, 'alice', 1000, 0); unstake(v, 'alice', 400, 50);
  check('unstake keeps 500 reward', earned(v, 'alice', 50), 500);
  check('unstake leaves 600 bal', v.users.alice.bal, 600);
}
// test_ExitUnstakesAndClaims
{
  const v = makeVault(); stake(v, 'alice', 1000, 0);
  const r = earned(v, 'alice', 20); unstake(v, 'alice', 1000, 20);
  check('exit reward 200', r, 200);
  check('exit leaves 0 bal', v.users.alice.bal, 0);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
