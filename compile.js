// Compile all contracts with solc-js + OpenZeppelin import callback.
const fs = require('fs');
const path = require('path');
const solc = require('solc');

const root = __dirname;
const nodeModules = process.env.NODE_PATH || path.join(root, 'node_modules');

const files = {};
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (entry.name.endsWith('.sol')) files[p.replace(/\\/g, '/')] = fs.readFileSync(p, 'utf8');
  }
}
walk(path.join(root, 'contracts'));

const input = {
  language: 'Solidity',
  sources: Object.fromEntries(Object.entries(files).map(([k, v]) => [path.relative(root, k).replace(/\\/g, '/'), { content: v }])),
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'cancun',
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'metadata'] } }
  }
};

function findImports(importPath) {
  const candidates = [
    path.join(nodeModules, importPath),
    path.join(root, 'node_modules', importPath),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return { contents: fs.readFileSync(c, 'utf8') };
  }
  return { error: 'File not found: ' + importPath };
}

const out = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
let hasErr = false;
for (const e of out.errors || []) {
  if (e.severity === 'error') { hasErr = true; console.error('ERROR:', e.formattedMessage); }
}
if (hasErr) process.exit(1);
console.log('Compiled OK (solc ' + solc.version() + ')');

const artifacts = {};
for (const [file, contracts] of Object.entries(out.contracts)) {
  for (const [name, c] of Object.entries(contracts)) {
    const bytecode = c.evm.bytecode.object;
    console.log(`  ${name}: ${bytecode.length / 2} bytes bytecode, ${c.abi.length} ABI entries`);
    artifacts[name] = { abi: c.abi, bytecode: '0x' + bytecode, deployedBytecode: '0x' + c.evm.deployedBytecode.object };
  }
}
fs.writeFileSync(path.join(root, 'artifacts.json'), JSON.stringify(artifacts, null, 2));
console.log('Wrote artifacts.json');
