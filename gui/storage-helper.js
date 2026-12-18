"use strict";
// Keep the fixed child source within the native node -e command-line budget.
const SCRIPT_SOURCE = [
  "\"use strict\";const k=require(\"node:crypto\"),nt=require(\"node:fs\"),d=require(\"node:fs/promises\"),p=require(\"node:path\"),F=2e4,x=8*1024*1024*1024,st=30*1024*1024*1024,yt=8*1024*1024,X=8*1024*1024,mt=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a",
  "-f]{4}-[0-9a-f]{12}$/i,C=/^sha256:[0-9a-f]{64}$/i,z=[\"prompts\",\"meetings\"],gt=nt.constants.O_NOFOLLOW||0;function i(t){const e=new Error(\"Storage helper operation rejected.\");throw e.safeCode=t,e}function D(t){return!!(t&&typeof t==\"object\"",
  "&&t.code===\"ENOENT\")}function A(t){return!!(t&&typeof t==\"object\"&&t.code===\"EEXIST\")}function S(t,e){const a=p.relative(t,e);return a===\"\"||a!==\"..\"&&!a.startsWith(\"..\"+p.sep)&&!p.isAbsolute(a)}function P(t,e){const a=p.resolve(t),s=p.reso",
  "lve(e);return process.platform===\"win32\"?a.toLowerCase()===s.toLowerCase():a===s}function E(t,e){return S(t,e)||S(e,t)}function M(t){return(typeof t!=\"string\"||t.length===0||t.length>32768||t.includes(\"\\0\")||!p.isAbsolute(t)||t.split(/[\\\\/]",
  "+/).includes(\"..\"))&&i(\"unsafe-path\"),p.resolve(t)}function Y(t){return(typeof t!=\"string\"||t.length===0||t.length>240||t===\".\"||t===\"..\"||t.includes(\"..\")||t.includes(\"/\")||t.includes(\"\\\\\")||t.includes(\"\\0\")||/[\\u0000-\\u001f\\u007f<>:\"|?*]/",
  ".test(t)||/[ .]$/.test(t)||p.isAbsolute(t))&&i(\"unsafe-path\"),t}function q(t){return t===\"\"?[]:((typeof t!=\"string\"||t.startsWith(\"/\")||t.includes(\"\\\\\")||t.includes(\"\\0\"))&&i(\"unsafe-path\"),t.split(\"/\").map(Y))}async function N(t,e){const a",
  "=M(t),s=p.parse(a).root,n=a.slice(s.length).split(p.sep).filter(Boolean);let r=s;const c=await d.lstat(r).catch(o=>{if(e&&D(o))return null;i(\"unsafe-path\")});(!c||c.isSymbolicLink()||!c.isDirectory())&&i(\"unsafe-path\");for(let o=0;o<n.lengt",
  "h;o+=1){r=p.join(r,n[o]);let l;try{l=await d.lstat(r)}catch(f){if(e&&D(f))return null;i(\"unsafe-path\")}(l.isSymbolicLink()||!l.isDirectory())&&i(\"unsafe-path\");const u=await d.realpath(r).catch(()=>i(\"unsafe-path\"));(!S(s,u)||!P(u,r))&&i(\"u",
  "nsafe-path\")}return a}async function wt(t){const e=M(t),a=p.parse(e).root,s=e.slice(a.length).split(p.sep).filter(Boolean);let n=a;const r=await d.lstat(n).catch(()=>i(\"unsafe-path\"));(r.isSymbolicLink()||!r.isDirectory())&&i(\"unsafe-path\")",
  ";for(const c of s){n=p.join(n,c);try{await d.mkdir(n)}catch(u){A(u)||await d.lstat(n).catch(()=>null)||i(\"io-error\")}const o=await d.lstat(n).catch(()=>i(\"unsafe-path\"));(o.isSymbolicLink()||!o.isDirectory())&&i(\"unsafe-path\");const l=await",
  " d.realpath(n).catch(()=>i(\"unsafe-path\"));(!S(a,l)||!P(l,n))&&i(\"unsafe-path\")}return e}async function v(t,e,a){let s=t;for(const n of e){const r=Y(n),c=p.join(s,r);let o;try{o=await d.lstat(c)}catch(u){if(D(u)||i(\"unsafe-path\"),!a)return ",
  "null;try{await d.mkdir(c)}catch(f){A(f)||i(\"io-error\")}o=await d.lstat(c).catch(()=>i(\"unsafe-path\"))}(o.isSymbolicLink()||!o.isDirectory())&&i(\"unsafe-path\");const l=await d.realpath(c).catch(()=>i(\"unsafe-path\"));(!S(t,l)||!P(l,c))&&i(\"un",
  "safe-path\"),s=c}return s}async function b(t,e){const a=await d.lstat(t).catch(n=>{if(D(n))return null;i(\"unsafe-path\")});if(!a)return null;(a.isSymbolicLink()||!a.isDirectory()&&!a.isFile())&&i(\"unsafe-path\");const s=await d.realpath(t).cat",
  "ch(()=>i(\"unsafe-path\"));return(!S(e,s)||!P(s,t))&&i(\"unsafe-path\"),a}function I(t,e){return t.isFile()&&e.isFile()&&t.size===e.size&&t.mtimeMs===e.mtimeMs&&(!t.ino||!e.ino||t.ino===e.ino)&&(!t.dev||!e.dev||t.dev===e.dev)}async function G(t",
  ",e){const a=await b(t,e);(!a||!a.isFile())&&i(\"unsafe-path\"),a.size>x&&i(\"invalid-source\");let s;try{s=await d.open(t,nt.constants.O_RDONLY|gt)}catch{i(\"unsafe-path\")}const n=await s.stat().catch(async()=>{await s.close().catch(()=>{}),i(\"u",
  "nsafe-path\")});return I(a,n)||(await s.close().catch(()=>{}),i(\"unsafe-path\")),{handle:s,initialStat:n}}async function rt(t,e,a,s){const n=await G(t,e),{handle:r,initialStat:c}=n,o=k.createHash(\"sha256\"),l=[],u=Buffer.alloc(1024*1024);let f",
  "=0;try{for(c.size>s&&i(\"invalid-source\");f<c.size;){const y=Math.min(u.length,c.size-f),m=await r.read(u,0,y,f);m.bytesRead||i(\"invalid-source\");const g=Buffer.from(u.subarray(0,m.bytesRead));l.push(g),o.update(g),f+=m.bytesRead,a.total+=m.",
  "bytesRead,a.total>st&&i(\"invalid-source\")}const h=await r.stat();return(f!==c.size||!I(c,h))&&i(\"invalid-source\"),{data:Buffer.concat(l,f),size:f,sha256:o.digest(\"hex\")}}finally{await r.close().catch(()=>{})}}async function W(t,e,a){const{h",
  "andle:s,initialStat:n}=await G(t,e),r=k.createHash(\"sha256\"),c=Buffer.alloc(1024*1024);let o=0;try{for(;o<n.size;){const u=Math.min(c.length,n.size-o),f=await s.read(c,0,u,o);f.bytesRead||i(\"invalid-source\"),r.update(c.subarray(0,f.bytesRea",
  "d)),o+=f.bytesRead,a.total+=f.bytesRead,a.total>st&&i(\"invalid-source\")}const l=await s.stat();return(o!==n.size||!I(n,l))&&i(\"invalid-source\"),{size:o,sha256:r.digest(\"hex\")}}finally{await s.close().catch(()=>{})}}function bt(t){let e;try{",
  "e=new TextDecoder(\"utf-8\",{fatal:!0}).decode(t)}catch{i(\"invalid-source\")}e.includes(\"\\0\")&&i(\"invalid-source\");const a=/^---\\r?\\n([\\s\\S]*?)\\r?\\n---(?:\\r?\\n|$)/.exec(e);a||i(\"invalid-source\");const s=a[1].split(/\\r?\\n/);let n=!1,r=!1,c=!1,o",
  "=!1;for(const l of s){if(l.trim()||i(\"invalid-source\"),o&&/^  -[ \\t]+.+$/.test(l))continue;const u=/^(title|tags|use-history):(?:[ \\t]*(.*))?$/.exec(l);u||i(\"invalid-source\");const f=u[1],h=(u[2]||\"\").trim();if(f===\"title\"){if((n||!h||h.sta",
  "rtsWith(\"'\"))&&i(\"invalid-source\"),h.startsWith('\"')){let y;try{y=JSON.parse(h)}catch{i(\"invalid-source\")}(typeof y!=\"string\"||!y.trim())&&i(\"invalid-source\")}n=!0}else f===\"tags\"?((r||h&&!(h.startsWith(\"[\")&&h.endsWith(\"]\")))&&i(\"invalid-s",
  "ource\"),r=!0,o=!h):((c||!(h.startsWith(\"[\")&&h.endsWith(\"]\")))&&i(\"invalid-source\"),c=!0,o=!1)}(!n||!r||!e.slice(a[0].length).trim())&&i(\"invalid-source\")}function R(t,e){return t<e?-1:t>e?1:0}function j(t,e){return R(t.dataset,e.dataset)||",
  "R(t.relativePath,e.relativePath)||R(t.type,e.type)}function B(t){return t.dataset+\"\\0\"+t.relativePath}function H(t){return t.type===\"dir\"?{dataset:t.dataset,relativePath:t.relativePath,type:\"dir\"}:{dataset:t.dataset,relativePath:t.relativeP",
  "ath,type:\"file\",size:t.size,sha256:t.sha256}}function ct(t){const e=t.slice().sort(j).map(a=>{const s=H(a);return[s.dataset,s.relativePath,s.type,s.type===\"file\"?String(s.size):\"\",s.type===\"file\"?s.sha256:\"\"].join(\"\t\")}).join(`\n`);return\"sh",
  "a256:\"+k.createHash(\"sha256\").update(e,\"utf8\").digest(\"hex\")}function K(t){return\"sha256:\"+k.createHash(\"sha256\").update(t,\"utf8\").digest(\"hex\")}function Q(t,e,a){if(a.nodes+=1,(a.nodes>1e5||e>100)&&i(\"invalid-source\"),!(t===null||typeof t=",
  "=\"boolean\")){if(typeof t==\"string\"){t.length>1024*1024&&i(\"invalid-source\");return}if(typeof t==\"number\"){Number.isFinite(t)||i(\"invalid-source\");return}if(Array.isArray(t)){for(const s of t)Q(s,e+1,a);return}(!t||typeof t!=\"object\")&&i(\"in",
  "valid-source\");for(const s of Object.keys(t))(s===\"__proto__\"||s===\"prototype\"||s===\"constructor\")&&i(\"invalid-source\"),Q(t[s],e+1,a)}}function V(t){return!!t&&typeof t==\"object\"&&!Array.isArray(t)}async function kt(t){const e=M(t),a=await ",
  "N(p.dirname(e),!1),s=await b(e,a);return(!s||!s.isFile())&&i(\"unsafe-path\"),s.size>x&&i(\"invalid-source\"),e}async function J(t){const e=await kt(t);let a;try{a=require(\"node:sqlite\")}catch{i(\"sqlite-unavailable\")}let s;try{s=new a.DatabaseS",
  "ync(e,{readOnly:!0}),s.exec(\"PRAGMA query_only = ON\");const n=s.prepare(\"SELECT type FROM sqlite_master WHERE name = ?\").get(\"state\"),r=s.prepare(\"PRAGMA table_info(state)\").all(),c=[{name:\"name\",pk:1},{name:\"key\",pk:2},{name:\"value\",pk:0},",
  "{name:\"updated_at\",pk:0}];(!n||n.type!==\"table\"||r.length!==c.length||c.some(y=>{const m=r.find(g=>g.name===y.name);return!m||m.pk!==y.pk}))&&i(\"unsupported-schema\");const o=s.prepare(\"SELECT value FROM state WHERE name = ? AND key = ?\"),l=",
  "{},u=[[\"scheduled-tasks.v1\",\"tasks\"],[\"meeting-capture.settings.v1\",\"meetingSettings\"]];for(const[y,m]of u){const g=o.get(\"plugin.opencode-toolkit\",y);if(!g)continue;(typeof g.value!=\"string\"||Buffer.byteLength(g.value,\"utf8\")>X)&&i(\"invali",
  "d-source\");let w;try{w=JSON.parse(g.value)}catch{i(\"invalid-source\")}Q(w,0,{nodes:0}),m===\"tasks\"?(!V(w)||!Array.isArray(w.tasks))&&i(\"invalid-source\"):(!V(w)||!V(w.settings))&&i(\"invalid-source\"),l[m]={key:y,raw:g.value,value:w,fingerprint",
  ":K(g.value),count:m===\"tasks\"?w.tasks.length:void 0}}const f={scheduledTasks:l.tasks?{status:\"present\",count:l.tasks.count,fingerprint:l.tasks.fingerprint}:{status:\"missing\"},meetingSettings:l.meetingSettings?{status:\"present\",fingerprint:l",
  ".meetingSettings.fingerprint}:{status:\"missing\"}},h=K(JSON.stringify({namespace:\"plugin.opencode-toolkit\",keys:[\"scheduled-tasks.v1\",\"meeting-capture.settings.v1\"],rows:{scheduledTasks:l.tasks?l.tasks.fingerprint:null,meetingSettings:l.meet",
  "ingSettings?l.meetingSettings.fingerprint:null}}));return{databasePath:e,rows:l,summary:f,fingerprint:h,rowCount:Object.keys(l).length}}catch(n){if(n&&typeof n==\"object\"&&typeof n.safeCode==\"string\")throw n;i(\"unsupported-schema\")}finally{i",
  "f(s)try{s.close()}catch{}}}function ot(t,e){return K(JSON.stringify({files:t,integratedState:e||null}))}function vt(t){return Y(t)}async function St(t,e){const a=[{dataset:\"prompts\",relativePath:\"\",type:\"dir\"}];let s=0;const n=await d.readd",
  "ir(t,{withFileTypes:!0}).catch(()=>i(\"invalid-source\"));n.length>F&&i(\"invalid-source\"),n.sort((r,c)=>R(r.name,c.name));for(const r of n){const c=r.name,o=p.join(t,c),l=await b(o,t);if(l||i(\"invalid-source\"),l.isDirectory()&&i(\"invalid-sour",
  "ce\"),!c.endsWith(\".md\")){s+=1;continue}const u=c.slice(0,-3);mt.test(u)||i(\"invalid-source\");const f=await rt(o,t,e,yt);bt(f.data),a.push({dataset:\"prompts\",relativePath:c,type:\"file\",size:f.size,sha256:f.sha256}),a.length>F&&i(\"invalid-sou",
  "rce\")}return{entries:a,ignoredFiles:s}}async function U(t,e,a){const s=[{dataset:e,relativePath:\"\",type:\"dir\"}];async function n(r,c,o){(o>128||c.length>32768)&&i(\"invalid-source\");const l=await d.readdir(r,{withFileTypes:!0}).catch(()=>i(\"",
  "invalid-source\"));l.length+s.length>F&&i(\"invalid-source\"),l.sort((u,f)=>R(u.name,f.name));for(const u of l){const f=vt(u.name),h=c?c+\"/\"+f:f,y=p.join(r,f),m=await b(y,t);if(m||i(\"invalid-source\"),m.isDirectory())s.push({dataset:e,relativeP",
  "ath:h,type:\"dir\"}),s.length>F&&i(\"invalid-source\"),await n(y,h,o+1);else if(m.isFile()){const g=await W(y,t,a);s.push({dataset:e,relativePath:h,type:\"file\",size:g.size,sha256:g.sha256})}else i(\"unsafe-path\");s.length>F&&i(\"invalid-source\")}",
  "}return await n(t,\"\",0),s}async function ft(t,e){const a=[],s={},n={total:0},r=await v(t,[\"opencode-toolkit\",\"prompts\"],!1),c=await v(t,[\"opencode-toolkit\",\"meetings\"],!1);let o=0;if(r){s.prompts=r;const f=await St(r,n);a.push(...f.entries)",
  ",o=f.ignoredFiles}c&&(s.meetings=c,a.push(...await U(c,\"meetings\",n))),a.length>F&&i(\"invalid-source\"),a.sort(j);const l=ct(a),u=e?await J(e):null;return{sourceRoot:t,roots:s,entries:a,filesFingerprint:l,fingerprint:ot(l,u&&u.fingerprint),d",
  "atabase:u,ignoredPromptFiles:o}}function Ft(t){let e=0,a=0,s=0,n=0;for(const r of t.entries)r.type===\"file\"?(n+=r.size,r.dataset===\"prompts\"?e+=1:a+=1):r.dataset===\"meetings\"&&r.relativePath!==\"\"&&(s+=1);return{prompts:e,meetingFiles:a,meet",
  "ingDirectories:s,bytes:n,ignoredPromptFiles:t.ignoredPromptFiles,databaseRows:t.database?t.database.rowCount:0}}function $(t){return{integratedState:t.database?{status:\"ready\",...t.database.summary}:{status:\"not-selected\"},standalone:{statu",
  "s:\"unsupported\",code:\"unverified-source\"}}}function Z(t){const e=new Map;for(const a of t)e.set(B(a),a);return e}function zt(t,e){const a=Z(e);let s=0;for(const n of t){const r=a.get(B(n));r&&(n.type!==r.type||n.type===\"file\"&&(n.size!==r.s",
  "ize||n.sha256!==r.sha256))&&(s+=1)}return s}async function jt(t,e,a){return t?U(t,e,a):[]}async function At(t){const e=[],a={total:0};for(const s of z){const n=await v(t,[s],!1);n&&e.push(...await jt(n,s,a))}return e.sort(j)}function Pt(t,e",
  ",a,s){for(const n of z){const r=p.resolve(t,\"opencode-toolkit\",n),c=p.resolve(e,n);E(r,c)&&i(\"unsafe-path\"),a&&E(r,a)&&i(\"unsafe-path\"),s&&E(r,s)&&i(\"unsafe-path\")}a&&E(a,e)&&i(\"unsafe-path\"),s&&E(s,e)&&i(\"unsafe-path\"),s&&a&&E(s,a)&&i(\"uns",
  "afe-path\")}function _(t){return t.relativePath===\"\"?[t.dataset]:[t.dataset,...q(t.relativePath)]}function lt(t,e){return p.join(t,..._(e))}async function tt(t,e){const a=_(e);return v(t,a,!0)}function Et(t,e){const a={schema:1,kind:\"opencod",
  "e-toolkit-file-backup\",fingerprint:t.fingerprint,filesFingerprint:t.filesFingerprint,entries:t.entries.map(H),database:t.database?{fingerprint:t.database.fingerprint,backupFileSize:e.size,backupFileSha256:e.sha256}:null};return JSON.stringi",
  "fy(a)+`\n`}function Ot(t){return\"sha256:\"+k.createHash(\"sha256\").update(t,\"utf8\").digest(\"hex\")}function Tt(t){let e;try{e=JSON.parse(t)}catch{i(\"backup-mismatch\")}(!e||typeof e!=\"object\"||Array.isArray(e)||e.schema!==1||e.kind!==\"opencode-t",
  "oolkit-file-backup\"||!C.test(e.fingerprint)||!C.test(e.filesFingerprint)||!Array.isArray(e.entries)||e.entries.length>F)&&i(\"backup-mismatch\");const a=[],s=new Set;for(const n of e.entries)(!n||typeof n!=\"object\"||Array.isArray(n)||!z.inclu",
  "des(n.dataset)||n.type!==\"dir\"&&n.type!==\"file\"||typeof n.relativePath!=\"string\")&&i(\"backup-mismatch\"),q(n.relativePath),n.type===\"file\"?((!Number.isSafeInteger(n.size)||n.size<0||n.size>x||typeof n.sha256!=\"string\"||!/^[0-9a-f]{64}$/i.tes",
  "t(n.sha256))&&i(\"backup-mismatch\"),a.push({dataset:n.dataset,relativePath:n.relativePath,type:\"file\",size:n.size,sha256:n.sha256.toLowerCase()})):((Object.hasOwn(n,\"size\")||Object.hasOwn(n,\"sha256\"))&&i(\"backup-mismatch\"),a.push({dataset:n.",
  "dataset,relativePath:n.relativePath,type:\"dir\"}));a.sort(j);for(const n of a){const r=B(n);s.has(r)&&i(\"backup-mismatch\"),s.add(r)}return ct(a)!==e.filesFingerprint&&i(\"backup-mismatch\"),e.database!==null&&(!e.database||typeof e.database!=\"",
  "object\"||!C.test(e.database.fingerprint)||!Number.isSafeInteger(e.database.backupFileSize)||e.database.backupFileSize<0||e.database.backupFileSize>x||typeof e.database.backupFileSha256!=\"string\"||!/^[0-9a-f]{64}$/i.test(e.database.backupFil",
  "eSha256))&&i(\"backup-mismatch\"),{fingerprint:e.fingerprint,filesFingerprint:e.filesFingerprint,database:e.database,entries:a}}async function ut(t){const e=p.join(t,\"manifest.json\"),a=await b(e,t);(!a||!a.isFile()||a.size>X)&&i(\"backup-misma",
  "tch\");const s=await rt(e,t,{total:0},X);let n;try{n=new TextDecoder(\"utf-8\",{fatal:!0}).decode(s.data)}catch{i(\"backup-mismatch\")}return{raw:n,manifest:Tt(n)}}async function xt(t){const e=await d.readdir(t,{withFileTypes:!0}).catch(()=>i(\"b",
  "ackup-mismatch\"));for(const n of e){[\"manifest.json\",\"integrated-state.sqlite\",...z].includes(n.name)||i(\"backup-mismatch\");const r=await b(p.join(t,n.name),t);r||i(\"backup-mismatch\"),(n.name===\"manifest.json\"||n.name===\"integrated-state.sq",
  "lite\")&&!r.isFile()&&i(\"backup-mismatch\"),![\"manifest.json\",\"integrated-state.sqlite\"].includes(n.name)&&!r.isDirectory()&&i(\"backup-mismatch\")}const a=[],s={total:0};for(const n of z){const r=await v(t,[n],!1);r&&a.push(...await U(r,n,s))}",
  "return a.sort(j)}function pt(t,e){if(t.length!==e.length)return!1;const a=t.slice().sort(j).map(H),s=e.slice().sort(j).map(H);return JSON.stringify(a)===JSON.stringify(s)}async function L(t,e){const a=await N(t,!1),{raw:s,manifest:n}=await ",
  "ut(a);(n.filesFingerprint!==e.filesFingerprint||!pt(n.entries,e.entries))&&i(\"backup-mismatch\");const r=await xt(a);pt(r,n.entries)||i(\"backup-mismatch\");const c=p.join(a,\"integrated-state.sqlite\"),o=await b(c,a);let l=null;return e.databas",
  "e?((!o||!o.isFile()||!n.database||o.size!==n.database.backupFileSize)&&i(\"backup-mismatch\"),(await W(c,a,{total:0})).sha256!==n.database.backupFileSha256&&i(\"backup-mismatch\"),l=(await J(c)).fingerprint,(l!==e.database.fingerprint||n.databa",
  "se.fingerprint!==e.database.fingerprint)&&i(\"backup-mismatch\")):(o||n.database!==null)&&i(\"backup-mismatch\"),(n.fingerprint!==ot(n.filesFingerprint,l)||n.fingerprint!==e.fingerprint)&&i(\"backup-mismatch\"),{backupFingerprint:Ot(s),fingerprin",
  "t:n.fingerprint,entries:n.entries}}async function Dt(t,e){const a=await N(t,!0);if(!a)return null;const s=await d.readdir(a,{withFileTypes:!0}).catch(()=>i(\"unsafe-path\"));let n=!1,r=!1;for(const u of s){[\"manifest.json\",\"integrated-state.s",
  "qlite\",...z].includes(u.name)||i(\"conflict\");const f=await b(p.join(a,u.name),a);f||i(\"conflict\"),u.name===\"manifest.json\"?(f.isFile()||i(\"conflict\"),n=!0):u.name===\"integrated-state.sqlite\"?((!f.isFile()||!e.database)&&i(\"conflict\"),r=!0):",
  "f.isDirectory()||i(\"conflict\")}if(n)return await L(a,e);r&&i(\"conflict\");const c=Z(e.entries),o=[],l={total:0};for(const u of z){const f=await v(a,[u],!1);f&&(c.has(u+\"\\0\")||i(\"conflict\"),o.push(...await U(f,u,l)))}for(const u of o){const f",
  "=c.get(B(u));(!f||f.type!==u.type||u.type===\"file\"&&(u.sha256!==f.sha256||u.size!==f.size))&&i(\"conflict\")}return null}async function et(t,e,a){const s=await W(t,e,{total:0});(s.sha256!==a.sha256||s.size!==a.size)&&i(\"conflict\")}async funct",
  "ion Mt(t,e,a){const s=p.dirname(t),n=await b(s,e);(!n||!n.isDirectory())&&i(\"unsafe-path\");const r=p.join(s,\".toolkit-\"+k.randomUUID()+\".tmp\");let c;try{c=await d.open(r,\"wx\",384),await c.writeFile(a),await c.sync(),await c.close(),c=null;t",
  "ry{await d.link(r,t)}catch(o){if(A(o))return!1;i(\"io-error\")}return!0}finally{c&&await c.close().catch(()=>{}),await d.unlink(r).catch(()=>{})}}async function dt(t,e,a,s,n){const r=p.dirname(a),c=await b(r,s);(!c||!c.isDirectory())&&i(\"unsa",
  "fe-path\");const o=p.join(r,\".toolkit-\"+k.randomUUID()+\".tmp\"),l=await G(t,e);let u;const f=k.createHash(\"sha256\"),h=Buffer.alloc(1024*1024);let y=0;try{for(u=await d.open(o,\"wx\",384);y<l.initialStat.size;){const w=Math.min(h.length,l.initia",
  "lStat.size-y),O=await l.handle.read(h,0,w,y);O.bytesRead||i(\"invalid-source\"),f.update(h.subarray(0,O.bytesRead));let T=0;for(;T<O.bytesRead;){const it=await u.write(h,T,O.bytesRead-T,y+T);it.bytesWritten||i(\"io-error\"),T+=it.bytesWritten}y",
  "+=O.bytesRead}const m=await l.handle.stat(),g=f.digest(\"hex\");(y!==n.size||g!==n.sha256||!I(l.initialStat,m))&&i(\"invalid-source\"),await u.sync(),await u.close(),u=null;try{return await d.link(o,a),!0}catch(w){return A(w)||i(\"io-error\"),awa",
  "it et(a,s,n),!1}}finally{await l.handle.close().catch(()=>{}),u&&await u.close().catch(()=>{}),await d.unlink(o).catch(()=>{})}}async function Nt(t,e){const a=p.join(t,\"manifest.json\");await Mt(a,t,Buffer.from(e,\"utf8\"))||(await ut(t)).raw!",
  "==e&&i(\"conflict\")}async function Rt(t,e){if(!t.database)return null;const a=p.join(e,\"integrated-state.sqlite\");await b(a,e)&&i(\"conflict\"),(await J(t.database.databasePath)).fingerprint!==t.database.fingerprint&&i(\"backup-mismatch\");let r",
  ";try{r=require(\"node:sqlite\")}catch{i(\"sqlite-unavailable\")}const c=p.join(e,\".toolkit-db-\"+k.randomUUID()+\".tmp\");let o;try{o=new r.DatabaseSync(t.database.databasePath,{readOnly:!0}),o.exec(\"PRAGMA query_only = ON\"),await r.backup(o,c)}ca",
  "tch(l){if(l&&typeof l==\"object\"&&typeof l.safeCode==\"string\")throw l;i(\"io-error\")}finally{if(o)try{o.close()}catch{}}try{const l=await b(c,e);(!l||!l.isFile()||l.size>x)&&i(\"io-error\"),(await J(c)).fingerprint!==t.database.fingerprint&&i(\"",
  "backup-mismatch\");const f=await W(c,e,{total:0});try{await d.link(c,a)}catch(h){A(h)&&i(\"conflict\"),i(\"io-error\")}return f}finally{await d.unlink(c).catch(()=>{})}}async function Bt(t,e){if(await Dt(t,e))return{status:\"backup-existing\"};con",
  "st s=await wt(t);if(await d.lstat(p.join(s,\"manifest.json\")).catch(o=>{if(D(o))return null;i(\"unsafe-path\")}))return await L(s,e),{status:\"backup-existing\"};for(const o of e.entries)if(o.type===\"dir\")await tt(s,o);else{const l=lt(s,o),u=_(o",
  ").slice(0,-1);await v(s,u,!0);const f=await b(l,s);if(f){f.isFile()||i(\"conflict\"),await et(l,s,o);continue}const h=e.roots[o.dataset];h||i(\"invalid-source\"),await dt(p.join(h,...q(o.relativePath)),h,l,s,o)}const r=await Rt(e,s),c=Et(e,r);r",
  "eturn await Nt(s,c),await L(s,e),{status:\"backup-created\"}}function at(t,e){return lt(t,e)}async function ht(t,e){const a=await At(t);return{targetEntries:a,conflicts:zt(e.entries,a)}}async function _t(t,e){const a=await d.mkdtemp(p.join(t,",
  "\".toolkit-import-\")).catch(()=>i(\"io-error\")),s=await d.realpath(a).catch(()=>i(\"unsafe-path\"));(!S(t,s)||!P(s,a))&&i(\"unsafe-path\");try{for(const n of e.entries)n.type===\"dir\"&&await tt(a,n);for(const n of e.entries){if(n.type!==\"file\")con",
  "tinue;const r=e.roots[n.dataset];r||i(\"invalid-source\");const c=p.join(r,...q(n.relativePath)),o=at(a,n),l=_(n).slice(0,-1);await v(a,l,!0),await dt(c,r,o,a,n)}return a}catch(n){throw await d.rm(a,{recursive:!0,force:!0}).catch(()=>{}),n}}a",
  "sync function Lt(t,e){const a=await d.lstat(t).catch(()=>null);if(!a)return;(a.isSymbolicLink()||!a.isDirectory())&&i(\"unsafe-path\");const s=await d.realpath(t).catch(()=>i(\"unsafe-path\"));(!S(e,s)||!P(s,t))&&i(\"unsafe-path\"),await d.rm(t,{",
  "recursive:!0,force:!0}).catch(()=>i(\"io-error\"))}async function Ct(t,e,a){const{targetEntries:s,conflicts:n}=await ht(t,e);n>0&&i(\"conflict\");const r=await _t(t,e);try{(await ft(e.sourceRoot,e.database&&e.database.databasePath)).fingerprint",
  "!==e.fingerprint&&i(\"backup-mismatch\");let o=0,l=0;for(const f of e.entries)f.type===\"dir\"&&await tt(t,f);const u=Z(s);for(const f of e.entries){if(f.type!==\"file\")continue;const h=at(t,f),y=_(f).slice(0,-1);await v(t,y,!0);const m=u.get(B(",
  "f));if(m&&m.type===\"file\"&&m.sha256===f.sha256&&m.size===f.size){l+=1;continue}const g=at(r,f);try{await d.link(g,h),o+=1}catch(w){A(w)||i(\"io-error\"),await et(h,t,f),l+=1}}return{status:o===0?\"already-imported\":\"imported\",counts:{copied:o,",
  "identical:l},backupFingerprint:a}}finally{await Lt(r,t)}}function qt(t){const e={};return t.database&&(t.database.rows.tasks&&(e[\"scheduled-tasks.v1\"]=t.database.rows.tasks.value),t.database.rows.meetingSettings&&(e[\"meeting-capture.setting",
  "s.v1\"]=t.database.rows.meetingSettings.value)),e}async function It(t){(!t||typeof t!=\"object\"||Array.isArray(t))&&i(\"invalid-request\");const e=t.operation;[\"preview\",\"read-import-state\",\"backup\",\"verify-backup\",\"import\"].includes(e)||i(\"invalid-request\"),e===\"",
  "import\"&&(t.confirmed!==!0&&i(\"confirmation-required\"),(typeof t.backupFingerprint!=\"string\"||!C.test(t.backupFingerprint))&&i(\"backup-required\"));const a=await N(t.sourceRoot,!1),s=await N(t.pluginDataDir,!1),n=t.databasePath===void 0||t.d",
  "atabasePath===null?null:M(t.databasePath),r=[\"backup\",\"verify-backup\",\"import\"].includes(e)?M(t.backupRoot):null;Pt(a,s,r,n);const c=await ft(a,n),o=Ft(c);if(e===\"preview\"){const f=await ht(s,c);return{ok:!0,operation:e,status:f.conflicts?\"",
  "conflicts\":\"ready\",counts:o,conflicts:f.conflicts,fingerprint:c.fingerprint,sources:$(c)}}if(e===\"read-import-state\")return{ok:!0,operation:e,status:\"ready\",counts:o,fingerprint:c.fingerprint,sources:$(c),state:qt(c)};if(e===\"backup\"){const f=await Bt(r,c);return{ok:!0,operation:e,status:f.status,counts:o,fingerprint:c.fingerprint,sources:$(c)}}if(e===\"verify-backup",
  "\"){const f=await L(r,c);return{ok:!0,operation:e,status:\"verified\",counts:o,fingerprint:f.fingerprint,backupFingerprint:f.backupFingerprint,sources:$(c)}}const l=await L(r,c);l.backupFingerprint!==t.backupFingerprint&&i(\"backup-mismatch\");c",
  "onst u=await Ct(s,c,l.backupFingerprint);return{ok:!0,operation:e,status:u.status,counts:{...o,...u.counts},fingerprint:c.fingerprint,backupFingerprint:u.backupFingerprint,sources:$(c),state:qt(c)}}async function Wt(){let t;try{const e=awai",
  "t new Promise((s,n)=>{let r=\"\";process.stdin.setEncoding(\"utf8\"),process.stdin.on(\"data\",c=>{r+=c,r.length>1048576&&n(new Error(\"request-too-large\"))}),process.stdin.on(\"error\",n),process.stdin.on(\"end\",()=>s(r))});t=JSON.parse(e);const a=a",
  "wait It(t);process.stdout.write(JSON.stringify(a))}catch(e){const a=e&&typeof e==\"object\"&&typeof e.safeCode==\"string\"?e.safeCode:\"io-error\",s=t&&typeof t==\"object\"&&!Array.isArray(t)&&typeof t.operation==\"string\"?t.operation:\"unknown\";proc",
  "ess.stdout.write(JSON.stringify({ok:!1,operation:s,status:\"rejected\",code:a,sources:{integratedState:{status:\"unavailable\"},standalone:{status:\"unsupported\",code:\"unverified-source\"}}}))}}Wt();\n"
].join("");
const EXTENSION_SOURCE = String.raw`
function sxFail(code){i(code)}
function sxObject(value){return !!value&&typeof value==="object"&&!Array.isArray(value)}
function sxExact(value,allowed,required){
  if(!sxObject(value))sxFail("invalid-input");
  const keys=Object.keys(value);
  if(keys.some(key=>!allowed.includes(key))||required.some(key=>!Object.hasOwn(value,key)))sxFail("invalid-input");
}
function sxSegment(value){
  if(typeof value!=="string"||!value||value.trim()!==value||value==="."||value===".."||value.startsWith(".")||value.includes(".."))sxFail("unsafe-path");
  return Y(value);
}
function sxDate(value){
  const match=typeof value==="string"?/^(\d{4})-(\d{2})-(\d{2})$/.exec(value):null;
  if(!match)sxFail("invalid-input");
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]),date=new Date(Date.UTC(year,month-1,day));
  if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)sxFail("invalid-input");
  return value;
}
async function sxDataset(root,name,create){
  const base=await N(root,false),dir=await v(base,[name],create);
  return{base,dir};
}
async function sxLock(root,work){
  const lock=p.join(root,".toolkit-storage-helper.lock");
  let handle,initial;
  try{handle=await d.open(lock,"wx",384);initial=await handle.stat()}catch(error){if(A(error))sxFail("conflict");sxFail("io-error")}
  try{return await work()}
  finally{
    await handle.close().catch(()=>{});
    const current=await d.lstat(lock).catch(()=>null);
    if(current&&current.isFile()&&current.dev===initial.dev&&current.ino===initial.ino)await d.unlink(lock).catch(()=>{});
  }
}
async function sxAtomic(file,boundary,content,replace){
  const parent=p.dirname(file),parentStat=await b(parent,boundary);
  (!parentStat||!parentStat.isDirectory())&&sxFail("unsafe-path");
  const temp=p.join(parent,".toolkit-"+k.randomUUID()+".tmp");
  let handle;
  try{
    handle=await d.open(temp,"wx",384);
    await handle.writeFile(content);
    await handle.sync();
    await handle.close();handle=null;
    if(replace){
      const target=await b(file,boundary);
      target&&!target.isFile()&&sxFail("unsafe-path");
      await d.rename(temp,file);
    }else{
      try{await d.link(temp,file)}catch(error){if(A(error))sxFail("write-failed");sxFail("io-error")}
    }
    const final=await b(file,boundary);
    (!final||!final.isFile())&&sxFail("unsafe-path");
  }catch(error){
    if(error&&typeof error==="object"&&typeof error.safeCode==="string")throw error;
    sxFail("write-failed");
  }finally{
    if(handle)await handle.close().catch(()=>{});
    await d.unlink(temp).catch(()=>{});
  }
}
async function sxReadText(file,boundary,limit){
  const stat=await b(file,boundary);
  if(!stat)return null;
  if(!stat.isFile())sxFail("unsafe-path");
  if(stat.size>limit)sxFail("invalid-file");
  let result;
  try{result=await rt(file,boundary,{total:0},limit)}catch(error){if(error&&typeof error==="object"&&typeof error.safeCode==="string")throw error;sxFail("read-failed")}
  try{return new TextDecoder("utf-8",{fatal:true}).decode(result.data)}catch{sxFail("invalid-file")}
}
function sxNormalizeDraft(input){
  sxExact(input,["title","tags","body"],["title","tags","body"]);
  if(typeof input.title!=="string"||!Array.isArray(input.tags)||typeof input.body!=="string")sxFail("invalid-input");
  const title=input.title.trim();
  if(!title||!input.body.trim()||!input.tags.every(tag=>typeof tag==="string"))sxFail("invalid-input");
  const tags=[],seen=new Set();
  for(const candidate of input.tags){const tag=candidate.trim();if(!tag)continue;const key=tag.toLowerCase();if(seen.has(key))continue;seen.add(key);tags.push(tag)}
  return{title,tags,body:input.body};
}
function sxSerialize(draft,history){
  const tags=draft.tags.map(tag=>JSON.stringify(tag)).join(", "),uses=(history||[]).map(value=>JSON.stringify(value)).join(", ");
  return"---\ntitle: "+JSON.stringify(draft.title)+"\ntags: ["+tags+"]\nuse-history: ["+uses+"]\n---\n"+draft.body;
}
function sxRevision(draft){return K(sxSerialize(draft,[]))}
function sxYamlString(value){
  const trimmed=value.trim();
  if(!trimmed)sxFail("invalid-file");
  if(trimmed.startsWith('"')){
    let parsed;try{parsed=JSON.parse(trimmed)}catch{sxFail("invalid-file")}
    if(typeof parsed!=="string")sxFail("invalid-file");
    return parsed;
  }
  if(trimmed.startsWith("'")||/^[\[\]{},&*!|>@%\x60#]/.test(trimmed)||/(^| )[-?]( |$)/.test(trimmed)||/:\s| #/.test(trimmed)||/^(?:[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?|true|false|null|~)$/i.test(trimmed)||/[\u0000-\u001f\u007f]/.test(trimmed))sxFail("invalid-file");
  return trimmed;
}
function sxInline(value){
  const source=value.trim();
  if(!source.startsWith("[")||!source.endsWith("]"))sxFail("invalid-file");
  const inside=source.slice(1,-1).trim();
  if(!inside)return[];
  const values=[];let start=0,quoted=false,escaped=false;
  for(let index=0;index<inside.length;index+=1){
    const char=inside[index];
    if(quoted){if(escaped)escaped=false;else if(char==="\\")escaped=true;else if(char==='"')quoted=false}
    else if(char==='"')quoted=true;
    else if(char===","){values.push(inside.slice(start,index).trim());start=index+1}
  }
  if(quoted||escaped)sxFail("invalid-file");
  values.push(inside.slice(start).trim());
  if(values.some(value=>!value))sxFail("invalid-file");
  return values.map(sxYamlString);
}
function sxTimestamp(value){
  if(typeof value!=="string"||! /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))return false;
  const time=Date.parse(value);
  return Number.isFinite(time)&&new Date(time).toISOString()===value;
}
function sxHeader(source){
  const lines=source.split(/\r?\n/);let title,tags,history;
  for(let index=0;index<lines.length;index+=1){
    const line=lines[index];
    if(!line.trim())sxFail("invalid-file");
    const match=/^(title|tags|use-history):(?:[ \t]*(.*))?$/.exec(line);
    if(!match)sxFail("invalid-file");
    const key=match[1],raw=match[2]||"";
    if(key==="title"){
      if(title!==undefined||!raw.trim())sxFail("invalid-file");
      title=sxYamlString(raw);continue;
    }
    if(key==="tags"){
      if(tags!==undefined)sxFail("invalid-file");
      if(raw.trim()){tags=sxInline(raw);continue}
      const values=[];
      while(index+1<lines.length&&/^  -(?:[ \t]+.+)$/.test(lines[index+1])){
        const item=/^  -[ \t]+(.+)$/.exec(lines[index+1]);
        if(!item)sxFail("invalid-file");
        values.push(sxYamlString(item[1]));index+=1;
      }
      tags=values;continue;
    }
    if(history!==undefined||!raw.trim())sxFail("invalid-file");
    history=sxInline(raw);
    if(!history.every(sxTimestamp))sxFail("invalid-file");
    history=history.slice(-20);
  }
  if(title===undefined||tags===undefined)sxFail("invalid-file");
  return{title,tags,useHistory:history||[]};
}
function sxParsePrompt(id,raw){
  const front=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if(!front)sxFail("invalid-file");
  const header=sxHeader(front[1]),draft=sxNormalizeDraft({title:header.title,tags:header.tags,body:raw.slice(front[0].length)});
  return{id,...draft,useHistory:header.useHistory,revision:sxRevision(draft)};
}
function sxPromptId(id){if(typeof id!=="string"||!mt.test(id))sxFail("unsafe-path");return id}
async function sxPromptAt(id,root){
  sxPromptId(id);
  const file=p.join(root,id+".md"),text=await sxReadText(file,root,X);
  if(text===null)sxFail("not-found");
  try{return sxParsePrompt(id,text)}catch{sxFail("invalid-file")}
}
function sxIssue(id,code){return{id,code}}
async function sxPromptList(root){
  if(!root)return{prompts:[],issues:[]};
  const entries=await d.readdir(root,{withFileTypes:true}).catch(()=>sxFail("read-failed"));
  const prompts=[],issues=[];
  for(const entry of entries){
    if(!entry.name.endsWith(".md"))continue;
    const id=entry.name.slice(0,-3);
    if(!mt.test(id)){issues.push(sxIssue(id,"invalid-file"));continue}
    try{
      if(entry.isSymbolicLink()){issues.push(sxIssue(id,"unsafe-file"));continue}
      const record=await sxPromptAt(id,root);prompts.push(record);
    }catch(error){
      const code=error&&typeof error==="object"?error.safeCode:undefined;
      issues.push(sxIssue(id,code==="unsafe-path"?"unsafe-file":code==="invalid-file"?"invalid-file":"unreadable-file"));
    }
  }
  prompts.sort((left,right)=>left.title.localeCompare(right.title,undefined,{sensitivity:"base"})||left.title.localeCompare(right.title));
  return{prompts,issues};
}
async function sxUniqueTitle(title,root,exclude){
  const snapshot=await sxPromptList(root),key=title.toLowerCase();
  if(snapshot.prompts.some(prompt=>prompt.id!==exclude&&prompt.title.toLowerCase()===key))sxFail("duplicate-title");
}
function sxUseHistory(history){
  if(!Array.isArray(history)||!history.every(sxTimestamp))sxFail("invalid-file");
  return history.slice(-20);
}
async function sxPromptWrite(record,root,replace){
  await sxAtomic(p.join(root,record.id+".md"),root,Buffer.from(sxSerialize(record,record.useHistory),"utf8"),replace);
}
function sxProject(value){
  sxExact(value,["key","title","client","context","createdAt"],["key","title","client","context","createdAt"]);
  sxSegment(value.key);
  if(typeof value.title!=="string"||typeof value.client!=="string"||typeof value.context!=="string"||typeof value.createdAt!=="number"||!Number.isFinite(value.createdAt))sxFail("invalid-input");
  return{key:value.key,title:value.title,client:value.client,context:value.context,createdAt:value.createdAt};
}
function sxMeeting(value){
  sxExact(value,["id","projectKey","title","type","startedAt","endedAt","participants","status","speakersConfirmed","createdAt"],["id","projectKey","title","type","startedAt","participants","status","speakersConfirmed","createdAt"]);
  sxSegment(value.id);sxSegment(value.projectKey);
  if(typeof value.title!=="string"||!["daily","minutes","process-detail"].includes(value.type)||typeof value.startedAt!=="number"||!Number.isFinite(value.startedAt)||(Object.hasOwn(value,"endedAt")&&(typeof value.endedAt!=="number"||!Number.isFinite(value.endedAt)))||!Array.isArray(value.participants)||!value.participants.every(item=>typeof item==="string")||!["recording","processing","draft","confirmed"].includes(value.status)||typeof value.speakersConfirmed!=="boolean"||typeof value.createdAt!=="number"||!Number.isFinite(value.createdAt))sxFail("invalid-input");
  const result={id:value.id,projectKey:value.projectKey,title:value.title,type:value.type,startedAt:value.startedAt};
  if(Object.hasOwn(value,"endedAt"))result.endedAt=value.endedAt;
  result.participants=value.participants.slice();result.status=value.status;result.speakersConfirmed=value.speakersConfirmed;result.createdAt=value.createdAt;
  return result;
}
function sxValidProject(value,key){
  try{const result=sxProject(value);return result.key===key?result:null}catch{return null}
}
function sxValidMeeting(value,projectKey,id){
  try{const result=sxMeeting(value);return result.projectKey===projectKey&&result.id===id?result:null}catch{return null}
}
async function sxJson(file,boundary,limit){
  const text=await sxReadText(file,boundary,limit);
  if(text===null)return null;
  try{return JSON.parse(text)}catch{return null}
}
async function sxProjectAt(meetingsRoot,key){
  const dir=await v(meetingsRoot,[key],false);
  if(!dir)return null;
  const value=await sxJson(p.join(dir,"project.json"),meetingsRoot,X);
  return sxValidProject(value,key);
}
async function sxMeetingAt(meetingsRoot,projectKey,id){
  const project=await v(meetingsRoot,[projectKey],false);
  if(!project)return null;
  const dir=await v(project,["meetings",id],false);
  if(!dir)return null;
  const value=await sxJson(p.join(dir,"meta.json"),meetingsRoot,X);
  return sxValidMeeting(value,projectKey,id);
}
async function sxProjects(meetingsRoot){
  if(!meetingsRoot)return[];
  const entries=await d.readdir(meetingsRoot,{withFileTypes:true}).catch(()=>sxFail("read-failed"));
  const projects=[];
  for(const entry of entries){
    if(entry.isSymbolicLink()||!entry.isDirectory())continue;
    let key;try{key=sxSegment(entry.name)}catch{continue}
    try{const project=await sxProjectAt(meetingsRoot,key);if(project)projects.push(project)}catch{}
  }
  projects.sort((left,right)=>left.title.localeCompare(right.title)||left.key.localeCompare(right.key));
  return projects;
}
async function sxMeetings(meetingsRoot,projectKey){
  const project=await v(meetingsRoot,[projectKey],false);
  if(!project)return[];
  const root=await v(project,["meetings"],false);
  if(!root)return[];
  const entries=await d.readdir(root,{withFileTypes:true}).catch(()=>sxFail("read-failed"));
  const records=[];
  for(const entry of entries){
    if(entry.isSymbolicLink()||!entry.isDirectory())continue;
    let id;try{id=sxSegment(entry.name)}catch{continue}
    try{const record=await sxMeetingAt(meetingsRoot,projectKey,id);if(record)records.push(record)}catch{}
  }
  records.sort((left,right)=>left.startedAt-right.startedAt||left.createdAt-right.createdAt||left.id.localeCompare(right.id));
  return records;
}
async function sxReadDaily(meetingsRoot,projectKey,date){
  const project=await v(meetingsRoot,[projectKey],false);
  if(!project)return"";
  const daily=await v(project,["daily"],false);
  if(!daily)return"";
  return(await sxReadText(p.join(daily,date+".md"),meetingsRoot,X))||"";
}
async function sxSaveJson(file,boundary,value,replace){
  await sxAtomic(file,boundary,Buffer.from(JSON.stringify(value,null,2)+"\n","utf8"),replace);
}
async function sxDispatch(request){
  const op=request.operation;
  const schemas={
    "prompt-list":[],
    "prompt-create":["draft"],
    "prompt-update":["id","revision","draft"],
    "prompt-record-use":["id"],
    "prompt-delete":["id","revision"],
    "project-list":[],
    "project-get":["key"],
    "project-save":["project"],
    "meeting-list":["projectKey"],
    "meeting-get":["projectKey","id"],
    "meeting-create":["meeting"],
    "meeting-save":["meeting"],
    "daily-read":["projectKey","dateISO"],
    "daily-append":["projectKey","dateISO","meetingId","markdown"],
    "artifact-write":["projectKey","meetingId","name","content"]
  };
  const fields=schemas[op];
  sxExact(request,["operation","pluginDataDir",...fields],["operation","pluginDataDir",...fields]);
  const pluginRoot=await N(request.pluginDataDir,false);
  if(op==="prompt-list"){
    const store=await sxDataset(pluginRoot,"prompts",false);
    const snapshot=await sxPromptList(store.dir);
    return{ok:true,operation:op,status:"ready",...snapshot};
  }
  if(op==="prompt-create"){
    const draft=sxNormalizeDraft(request.draft);
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"prompts",true);
      await sxUniqueTitle(draft.title,store.dir);
      const record={id:k.randomUUID(),...draft,useHistory:[],revision:sxRevision(draft)};
      await sxPromptWrite(record,store.dir,false);
      return{ok:true,operation:op,status:"created",prompt:record};
    });
  }
  if(op==="prompt-update"){
    const id=sxPromptId(request.id);
    if(typeof request.revision!=="string")sxFail("invalid-input");
    const draft=sxNormalizeDraft(request.draft);
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"prompts",false);
      if(!store.dir)sxFail("not-found");
      const current=await sxPromptAt(id,store.dir);
      if(current.revision!==request.revision)sxFail("stale");
      await sxUniqueTitle(draft.title,store.dir,id);
      const record={id,...draft,useHistory:current.useHistory,revision:sxRevision(draft)};
      await sxPromptWrite(record,store.dir,true);
      return{ok:true,operation:op,status:"updated",prompt:record};
    });
  }
  if(op==="prompt-record-use"){
    const id=sxPromptId(request.id);
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"prompts",false);
      if(!store.dir)sxFail("not-found");
      const current=await sxPromptAt(id,store.dir);
      const record={...current,useHistory:[...current.useHistory,new Date().toISOString()].slice(-20)};
      await sxPromptWrite(record,store.dir,true);
      return{ok:true,operation:op,status:"recorded",prompt:record};
    });
  }
  if(op==="prompt-delete"){
    const id=sxPromptId(request.id);
    if(typeof request.revision!=="string")sxFail("invalid-input");
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"prompts",false);
      if(!store.dir)sxFail("not-found");
      const current=await sxPromptAt(id,store.dir);
      if(current.revision!==request.revision)sxFail("stale");
      await d.unlink(p.join(store.dir,id+".md")).catch(()=>sxFail("write-failed"));
      return{ok:true,operation:op,status:"deleted"};
    });
  }
  if(op==="project-list"){
    const store=await sxDataset(pluginRoot,"meetings",false);
    return{ok:true,operation:op,status:"ready",projects:await sxProjects(store.dir)};
  }
  if(op==="project-get"){
    const key=sxSegment(request.key),store=await sxDataset(pluginRoot,"meetings",false);
    return{ok:true,operation:op,status:"ready",project:store.dir?await sxProjectAt(store.dir,key):null};
  }
  if(op==="project-save"){
    const project=sxProject(request.project);
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"meetings",true),dir=await v(store.dir,[project.key],true);
      await sxSaveJson(p.join(dir,"project.json"),store.dir,project,true);
      return{ok:true,operation:op,status:"saved",project};
    });
  }
  if(op==="meeting-list"){
    const projectKey=sxSegment(request.projectKey),store=await sxDataset(pluginRoot,"meetings",false);
    return{ok:true,operation:op,status:"ready",meetings:store.dir?await sxMeetings(store.dir,projectKey):[]};
  }
  if(op==="meeting-get"){
    const projectKey=sxSegment(request.projectKey),id=sxSegment(request.id),store=await sxDataset(pluginRoot,"meetings",false);
    return{ok:true,operation:op,status:"ready",meeting:store.dir?await sxMeetingAt(store.dir,projectKey,id):null};
  }
  if(op==="meeting-create"||op==="meeting-save"){
    const meeting=sxMeeting(request.meeting);
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"meetings",true);
      const dir=await v(store.dir,[meeting.projectKey,"meetings",meeting.id],true);
      await sxSaveJson(p.join(dir,"meta.json"),store.dir,meeting,op==="meeting-save");
      return{ok:true,operation:op,status:op==="meeting-create"?"created":"saved",meeting};
    });
  }
  if(op==="daily-read"){
    const projectKey=sxSegment(request.projectKey),date=sxDate(request.dateISO),store=await sxDataset(pluginRoot,"meetings",false);
    return{ok:true,operation:op,status:"ready",markdown:store.dir?await sxReadDaily(store.dir,projectKey,date):""};
  }
  if(op==="daily-append"){
    const projectKey=sxSegment(request.projectKey),date=sxDate(request.dateISO),meetingId=sxSegment(request.meetingId);
    if(typeof request.markdown!=="string")sxFail("invalid-input");
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"meetings",true);
      const project=await v(store.dir,[projectKey],true),daily=await v(project,["daily"],true);
      const file=p.join(daily,date+".md"),existing=(await sxReadText(file,store.dir,X))||"",marker="<!-- meeting:"+meetingId+" -->";
      if(existing.includes(marker))return{ok:true,operation:op,status:"already-appended"};
      const body=request.markdown.endsWith("\n")||request.markdown.length===0?request.markdown:request.markdown+"\n",block=marker+"\n"+body;
      const next=existing.length===0?block:existing.endsWith("\n\n")?existing+block:existing.endsWith("\n")?existing+"\n"+block:existing+"\n\n"+block;
      await sxAtomic(file,store.dir,Buffer.from(next,"utf8"),true);
      return{ok:true,operation:op,status:"appended"};
    });
  }
  if(op==="artifact-write"){
    const projectKey=sxSegment(request.projectKey),meetingId=sxSegment(request.meetingId),name=sxSegment(request.name);
    if(typeof request.content!=="string")sxFail("invalid-input");
    return sxLock(pluginRoot,async()=>{
      const store=await sxDataset(pluginRoot,"meetings",true);
      const dir=await v(store.dir,[projectKey,"meetings",meetingId,"artifacts"],true);
      await sxAtomic(p.join(dir,name),store.dir,Buffer.from(request.content,"utf8"),true);
      return{ok:true,operation:op,status:"written"};
    });
  }
  sxFail("invalid-request");
}
const sxDatabaseOperations=["prompt-list","prompt-create","prompt-update","prompt-record-use","prompt-delete","project-list","project-get","project-save","meeting-list","meeting-get","meeting-create","meeting-save","daily-read","daily-append","artifact-write"];
J=async function(input){
  const file=await kt(input);
  let sqlite,connection;
  try{sqlite=require("node:sqlite")}catch{sxFail("sqlite-unavailable")}
  try{
    connection=new sqlite.DatabaseSync(file,{readOnly:true});
    connection.exec("PRAGMA query_only = ON");
    const table=connection.prepare("SELECT type FROM sqlite_master WHERE name = ?").get("state");
    const columns=connection.prepare("PRAGMA table_info(state)").all();
    const expected=[{name:"name",pk:1},{name:"key",pk:2},{name:"value",pk:0},{name:"updated_at",pk:0}];
    (!table||table.type!=="table"||columns.length!==expected.length||expected.some(column=>{const actual=columns.find(item=>item.name===column.name);return!actual||actual.pk!==column.pk}))&&sxFail("unsupported-schema");
    const query=connection.prepare("SELECT value FROM state WHERE name = ? AND key = ?");
    const rows={},specs=[
      ["plugin.opencode-toolkit","scheduled-tasks.v1","tasks"],
      ["plugin.opencode-toolkit","meeting-capture.settings.v1","meetingSettings"],
      ["opencode.global.dat","plugin.opencode-toolkit.providerUsage","providerUsage"]
    ];
    for(const[name,key,alias]of specs){
      const found=query.get(name,key);
      if(!found)continue;
      if(typeof found.value!=="string"||Buffer.byteLength(found.value,"utf8")>X)sxFail("invalid-source");
      let value;try{value=JSON.parse(found.value)}catch{sxFail("invalid-source")}
      Q(value,0,{nodes:0});
      if(alias==="tasks"){(!V(value)||!Array.isArray(value.tasks))&&sxFail("invalid-source")}
      else if(alias==="meetingSettings"){(!V(value)||!V(value.settings))&&sxFail("invalid-source")}
      else{(!V(value)||Object.keys(value).length!==1||!Array.isArray(value.excludedProviderIDs)||!value.excludedProviderIDs.every(id=>typeof id==="string"))&&sxFail("invalid-source")}
      rows[alias]={key,raw:found.value,value,fingerprint:K(found.value)};
      if(alias==="tasks")rows.tasks.count=value.tasks.length;
      if(alias==="providerUsage")rows.providerUsage.count=value.excludedProviderIDs.length;
    }
    const summary={
      scheduledTasks:rows.tasks?{status:"present",count:rows.tasks.count,fingerprint:rows.tasks.fingerprint}:{status:"missing"},
      meetingSettings:rows.meetingSettings?{status:"present",fingerprint:rows.meetingSettings.fingerprint}:{status:"missing"},
      providerUsage:rows.providerUsage?{status:"present",count:rows.providerUsage.count,fingerprint:rows.providerUsage.fingerprint}:{status:"missing"}
    };
    const fingerprint=K(JSON.stringify({
      rows:{scheduledTasks:rows.tasks?rows.tasks.fingerprint:null,meetingSettings:rows.meetingSettings?rows.meetingSettings.fingerprint:null,providerUsage:rows.providerUsage?rows.providerUsage.fingerprint:null},
      selections:[["plugin.opencode-toolkit","scheduled-tasks.v1"],["plugin.opencode-toolkit","meeting-capture.settings.v1"],["opencode.global.dat","plugin.opencode-toolkit.providerUsage"]]
    }));
    return{databasePath:file,rows,summary,fingerprint,rowCount:Object.keys(rows).length};
  }catch(error){
    if(error&&typeof error==="object"&&typeof error.safeCode==="string")throw error;
    sxFail("unsupported-schema");
  }finally{if(connection)try{connection.close()}catch{}}
};
const sxOriginalState=qt;
qt=function(value){
  const state=sxOriginalState(value);
  if(value.database&&value.database.rows.providerUsage)state["plugin.opencode-toolkit.providerUsage"]=value.database.rows.providerUsage.value;
  return state;
};
const sxOriginalOperation=It;
It=async function(value){
  if(value&&typeof value==="object"&&!Array.isArray(value)&&sxDatabaseOperations.includes(value.operation))return sxDispatch(value);
  return sxOriginalOperation(value);
};
`;
const expandedScript = SCRIPT_SOURCE.replace("async function Wt(){", EXTENSION_SOURCE + "async function Wt(){");
if (expandedScript === SCRIPT_SOURCE) throw new Error("Storage helper child entry point was not found.");
const SCRIPT = "eval(require(\"node:zlib\").inflateRawSync(Buffer.from(\""
  + require("node:zlib").deflateRawSync(Buffer.from(expandedScript, "utf8")).toString("base64")
  + "\",\"base64\")).toString(\"utf8\"))";
module.exports = Object.freeze({ script: SCRIPT });
