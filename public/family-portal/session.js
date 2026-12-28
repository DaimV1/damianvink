'use strict';
// Revocation is checked server-side on *every* data/asset request. Periodic
// checks also close an already open tree on revocation or sign-out.
(async function check(){try{const r=await fetch('/api/family/me',{cache:'no-store',credentials:'same-origin'}),s=await r.json();if(!r.ok||s.status!=='approved')return location.replace('/stamboom');}catch{return location.replace('/stamboom');}setTimeout(check,30000);}());
