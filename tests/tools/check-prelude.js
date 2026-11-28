'use strict';
// Dev check: the copied ExtendScript prelude must equal the installed MCP Bridge one.
// Usage: node tests/tools/check-prelude.js [path-to-bridge-cep.js]
const fs = require('fs');
const path = require('path');
const a = require('../../panel/js/core/compatHelpers.js').EXTENDSCRIPT_COMPAT_HELPERS;
const srcPath = process.argv[2] || path.join(process.env.APPDATA || '', 'Adobe/CEP/extensions/MCPBridgeCEP/bridge-cep.js');
const src = fs.readFileSync(srcPath, 'utf8');
const key = 'var EXTENDSCRIPT_COMPAT_HELPERS = ';
const s = src.indexOf(key) + key.length;
const e = src.indexOf("].join('" + '\\' + "n');", s) + 1;
const b = new Function('return (' + src.slice(s, e) + ')')().join('\n');
console.log(a === b ? 'prelude identical' : 'prelude DIFFERS');
process.exitCode = a === b ? 0 : 1;
