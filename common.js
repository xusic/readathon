// Shared data loading and helpers for the home page (app.js) and class pages (class.js).
const CLASS_STORAGE_KEY = 'yu-ming-readathon-class-v1';
const CAMPUS_NAMES = { MLK: 'MLK', CHE: 'Chestnut', ADE: 'Adeline', CAR: 'Carolyn' };
const $ = (id) => document.getElementById(id);
const CHALLENGE_PARTICIPATION = 80; // percent of enrolled students signed up
const CHALLENGE_PLEDGES = 80;       // total pledges for the class

let snapshots = {};
let enrollment = [];

// ---------- Parsing ----------
function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i=0; i<text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"' && text[i+1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell=''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i+1] === '\n') i++; row.push(cell); if (row.some(v => v.trim())) rows.push(row); row=[]; cell=''; }
    else cell += ch;
  }
  row.push(cell); if (row.some(v => v.trim())) rows.push(row);
  return rows;
}
function parseClass(raw) {
  // Some exports append the enrolled student count, for example "5ElephantMLK (25)".
  // TK classes are exported with a single "T", for example "TRabbitADE".
  const value = String(raw || '').trim().replace(/\s*\(\d+\)\s*$/, '');
  const match = value.match(/^(TK|T|K|[1-8])(.+?)(MLK|CHE|ADE|CAR)$/i);
  if (!match) return null;
  const campusCode = match[3].toUpperCase();
  const grade = match[1].toUpperCase() === 'T' ? 'TK' : match[1].toUpperCase();
  return { grade, className: match[2].trim(), campusCode, campus: CAMPUS_NAMES[campusCode] };
}
function normalizeHeader(value) { return String(value || '').replace(/^\uFEFF/, '').trim().toLowerCase(); }
function parseEnrollment(text) {
  const rows=parseCsv(text); if(rows.length<2)throw new Error('The enrollment CSV has no class rows.');
  const headers=rows[0].map(normalizeHeader),col=name=>headers.indexOf(name);
  const ix={campus:col('campus'),campusCode:col('campus code'),grade:col('grade'),className:col('class name'),students:col('total students')};
  if(Object.values(ix).some(i=>i<0))throw new Error('Enrollment CSV needs Campus, Campus Code, Grade, Class Name, and Total Students columns.');
  return rows.slice(1).map(cells=>({campus:String(cells[ix.campus]||'').trim(),campusCode:String(cells[ix.campusCode]||'').trim().toUpperCase(),grade:String(cells[ix.grade]||'').trim().toUpperCase(),className:String(cells[ix.className]||'').trim(),totalStudents:Number(String(cells[ix.students]||'').replace(/,/g,''))})).filter(r=>r.campus&&r.campusCode&&r.grade&&r.className&&Number.isFinite(r.totalStudents)&&r.totalStudents>0);
}
function parseImport(text) {
  const rows=parseCsv(text); if(rows.length<2) throw new Error('The CSV does not contain any student rows.');
  const headers=rows[0].map(normalizeHeader);
  const col=(name)=>headers.indexOf(name);
  const ix={studentId:col('student id'),last:col('last name'),first:col('first name'),className:col('class name'),minutes:col('minute count'),online:col('online donation #'),offline:col('offline donation #')};
  if([ix.last,ix.first,ix.className,ix.minutes].some(i=>i<0)) throw new Error('Could not find the required columns: Last Name, First Name, Class Name, and Minute Count.');
  const byStudent=new Map();
  for(const cells of rows.slice(1)) {
    const first=String(cells[ix.first]||'').trim(),last=String(cells[ix.last]||'').trim(), rawClass=String(cells[ix.className]||'').trim();
    if(/^total$/i.test(last) || /^total$/i.test(rawClass)) continue;
    const parsed=parseClass(rawClass), amount=Number(String(cells[ix.minutes]||'').replace(/,/g,''));
    const countAt=index=>{if(index<0)return 0;const value=Number(String(cells[index]||'0').replace(/,/g,''));return Number.isFinite(value)&&value>0?value:0;};
    if(!first || !last || !parsed || !Number.isFinite(amount) || amount<0) continue;
    const id=ix.studentId>=0?String(cells[ix.studentId]||'').trim():'';
    const key=id?`id:${id}`:[first.toLowerCase(),last.toLowerCase(),parsed.className.toLowerCase(),parsed.campus].join('|');
    const item=byStudent.get(key)||{studentId:id,firstName:first,lastName:last,...parsed,minutes:0,pledges:0};
    item.minutes+=amount; item.pledges+=countAt(ix.online)+countAt(ix.offline); byStudent.set(key,item);
  }
  if(!byStudent.size) throw new Error('No valid student rows found. Check that class names end with MLK, CHE, ADE, or CAR.');
  return [...byStudent.values()];
}

// ---------- Helpers ----------
function prettyDate(iso, options={month:'short',day:'numeric'}) {
  if (!iso) return '—';
  const [y,m,d] = iso.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString(undefined, options);
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function currentDate() { return Object.keys(snapshots).sort().at(-1) || ''; }
function latestRows() { return snapshots[currentDate()] || []; }
const GRADE_ORDER=['TK','K','1','2','3','4','5','6','7','8'];
function gradeOrder(a,b) { return GRADE_ORDER.indexOf(a)-GRADE_ORDER.indexOf(b); }
function gradeLabel(grade) { return grade==='TK'?'TK':grade==='K'?'Kindergarten':`Grade ${grade}`; }
function classTitle(c) { return `${gradeLabel(c.grade)} · ${c.className}`; }
function classShort(c) { return `${c.grade} · ${c.className}`; }
function readerKey(r) { return r.studentId ? `id:${r.studentId}` : [r.firstName.toLowerCase(),r.lastName.toLowerCase(),r.className.toLowerCase(),r.campus].join('|'); }
function displayName(r) { const initial=String(r.lastName||'').trim().charAt(0); return `${r.firstName}${initial?` ${initial.toUpperCase()}.`:''}`; }
function classKey(r) { return [r.campusCode,r.grade,String(r.className||'').toLowerCase()].join('|'); }
function sortClasses(a,b) { return gradeOrder(a.grade,b.grade)||a.className.localeCompare(b.className); }
function byMinutes(a,b) { return b.minutes-a.minutes||a.firstName.localeCompare(b.firstName); }

// Class totals for the latest snapshot, joined to enrollment.
function classStats() {
  const stats=new Map(enrollment.map(c=>[classKey(c),{...c,key:classKey(c),minutes:0,readers:0,signedUp:0,pledges:0}]));
  for(const r of latestRows()) {
    const s=stats.get(classKey(r)); if(!s) continue;
    s.signedUp++; s.minutes+=r.minutes; s.pledges+=r.pledges; if(r.minutes>0) s.readers++;
  }
  for(const s of stats.values()) {
    s.participation=s.totalStudents?100*s.signedUp/s.totalStudents:0;
    s.met=s.participation>=CHALLENGE_PARTICIPATION||s.pledges>=CHALLENGE_PLEDGES;
  }
  return stats;
}

// ---------- Class URLs: /{campus}-{animal}, e.g. /car-tiger or /che-sea-otter ----------
function slugPart(value) { return String(value||'').replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
function classSlug(c) { return `${c.campusCode.toLowerCase()}-${slugPart(c.className)}`; }
function classUrl(c) { return `/${classSlug(c)}`; }
function findClassBySlug(slug) { const wanted=String(slug||'').toLowerCase().replace(/^\/+|\/+$/g,''); return enrollment.find(c=>classSlug(c)===wanted)||null; }

// ---------- Shared UI ----------
function classOptionsHtml(selectedKey, placeholder='Choose a class…') {
  const campuses=[...new Set(enrollment.map(c=>c.campus))].sort((a,b)=>a.localeCompare(b));
  return `<option value="">${escapeHtml(placeholder)}</option>`+campuses.map(campus=>`<optgroup label="${escapeHtml(campus)}">${enrollment.filter(c=>c.campus===campus).sort(sortClasses).map(c=>`<option value="${escapeHtml(classKey(c))}"${classKey(c)===selectedKey?' selected':''}>${escapeHtml(classTitle(c))}</option>`).join('')}</optgroup>`).join('');
}
// Radial progress ring: circle uses pathLength="100".
function setRing(circle, percent) {
  const p=Math.max(0,Math.min(100,percent||0));
  circle.setAttribute('stroke-dasharray',`${p} 100`);
  circle.style.opacity=p>0?'1':'0'; // a rounded cap would otherwise show a dot at 0%
}

// ---------- Loading ----------
async function loadSnapshotsAndEnrollment() {
  let dollarsRaised=null;
  try { const response=await fetch('/site-data/snapshots.json',{cache:'no-store'}); if(!response.ok) throw new Error('Could not read sanitized website data.'); const files=await response.json();
    for(const item of files){if(typeof item.dollarsRaised==='number'&&Number.isFinite(item.dollarsRaised))dollarsRaised=item.dollarsRaised;try{snapshots[item.date]=parseImport(item.csv);}catch(error){console.warn(`Skipping ${item.filename}: ${error.message}`);}}
  } catch(error) { console.error('Could not read sanitized website data:',error); }
  try { const response=await fetch('/site-data/enrollment.csv',{cache:'no-store'}); if(!response.ok) throw new Error('Could not read class enrollment totals.'); enrollment=parseEnrollment(await response.text()); }
  catch(error) { console.error('Could not read class enrollment totals:',error); }
  return dollarsRaised;
}

// ---------- 80-80 class rings (same markup/IDs on the home page and class pages) ----------
function renderClassRings(stats) {
  const participation=Math.round(stats.participation);
  setRing($('readersRingProgress'),stats.participation);
  $('readersRingValue').textContent=`${participation}%`;
  $('readersRingSub').textContent=`${stats.signedUp} of ${stats.totalStudents} participating`;
  $('readersRing').setAttribute('aria-label',`${stats.signedUp} of ${stats.totalStudents} students participating (${participation}%), goal 80%`);
  setRing($('pledgesRingProgress'),stats.pledges/CHALLENGE_PLEDGES*100);
  $('pledgesRingValue').textContent=stats.pledges.toLocaleString();
  $('pledgesRing').setAttribute('aria-label',`${stats.pledges} of 80 pledges`);
}

// ---------- Individual prizes: competed within a grade at one campus (e.g. Carolyn Grade 1: Deer, Tiger, Zebra) ----------
function previousDate() { return Object.keys(snapshots).sort().at(-2) || ''; }
function sameGradeAndCampus(r, c) { return r.campusCode===c.campusCode&&r.grade===c.grade; }
// Prize place = 1 + number of students with a strictly higher value, so ties share a place.
function prizePlaces(list, field, maxPlaces=3) {
  const places=new Map();
  for(const r of list) {
    if(!(r[field]>0)) continue;
    const place=1+list.filter(o=>o[field]>r[field]).length;
    if(place<=maxPlaces) places.set(readerKey(r),place);
  }
  return places;
}
const ORDINAL=['','1st','2nd','3rd','4th','5th'];
function prizePill(place, what) { return place?` <span class="prize-pill" title="${ORDINAL[place]} in ${what} in the grade: prize qualifier">${ORDINAL[place]}</span>`:''; }

// ---------- Home link: "/readathon" in production, "/" when running locally (node server.mjs) ----------
// On www.yumingschool.com, "/" redirects to the main school site, so the dashboard lives at /readathon.
const IS_LOCAL = ['localhost','127.0.0.1','[::1]','::1'].includes(window.location.hostname);
const HOME_PATH = IS_LOCAL ? '/' : '/readathon';
document.querySelectorAll('a[data-home]').forEach(a=>{ a.href=HOME_PATH; });
