// Home page: school goals, my class (80-80 progress + prize race), schoolwide top 10s, and links to every class page.
const LEGACY_FILTER_STORAGE_KEY = 'yu-ming-readathon-filters-v1';
let goals = { participationGoalPercent: 100, minutesGoal: 400000, dollarsGoal: 55000, dollarsRaised: null };

// ---------- Saved class ----------
function readSavedClass() {
  try {
    const saved=localStorage.getItem(CLASS_STORAGE_KEY);
    if(saved) return saved;
    // Carry over a class chosen with the old campus/grade/class filters.
    const legacy=JSON.parse(localStorage.getItem(LEGACY_FILTER_STORAGE_KEY)||'null');
    if(legacy&&legacy.campus&&legacy.className) {
      const match=enrollment.find(c=>c.campus===legacy.campus&&c.className===legacy.className&&(!legacy.grade||c.grade===legacy.grade));
      if(match) return classKey(match);
    }
  } catch {}
  return '';
}
function saveClass(key) {
  try { if(key) localStorage.setItem(CLASS_STORAGE_KEY,key); else localStorage.removeItem(CLASS_STORAGE_KEY); localStorage.removeItem(LEGACY_FILTER_STORAGE_KEY); }
  catch(error) { console.warn('Could not save the class choice in this browser:',error); }
}
function populateClassSelect(selected) {
  const key=enrollment.some(c=>classKey(c)===selected)?selected:'';
  $('classSelect').innerHTML=classOptionsHtml(key);
  $('classSelect').value=key;
}

// ---------- School-wide goals ----------
function setGoal(prefix, current, goal, valueText, detailText) {
  const percent=goal>0&&Number.isFinite(current)?Math.max(0,current/goal*100):0;
  $(`${prefix}Value`).textContent=valueText;
  $(`${prefix}Detail`).textContent=detailText;
  $(`${prefix}Bar`).style.width=`${Math.min(100,percent)}%`;
  const bar=$(`${prefix}Bar`).parentElement;
  bar.setAttribute('aria-valuenow',String(Math.round(Math.min(100,percent))));
  bar.classList.toggle('complete',percent>=100);
}
function renderGoals() {
  const rows=latestRows();
  const minutes=rows.reduce((sum,r)=>sum+r.minutes,0);
  const readers=new Set(rows.filter(r=>r.minutes>0).map(readerKey)).size;
  const enrolled=enrollment.reduce((sum,r)=>sum+r.totalStudents,0);
  const pctOf=(value,goal)=>goal>0?`${Math.round(value/goal*100)}% of goal`:'';
  const {participationGoalPercent:pGoal,minutesGoal:mGoal,dollarsGoal:dGoal,dollarsRaised:raised}=goals;
  $('participationGoal').textContent=`${pGoal}%`;
  $('minutesGoal').textContent=mGoal.toLocaleString();
  $('dollarsGoal').textContent=`$${dGoal.toLocaleString()}`;
  const participation=enrolled?readers/enrolled*100:0;
  setGoal('participation',participation,pGoal,enrolled?`${participation.toFixed(1)}%`:'—',enrolled?`${readers.toLocaleString()} of ${enrolled.toLocaleString()} students reading`:'Enrollment totals unavailable');
  setGoal('minutes',minutes,mGoal,minutes.toLocaleString(),pctOf(minutes,mGoal));
  const hasRaised=typeof raised==='number'&&Number.isFinite(raised);
  setGoal('dollars',hasRaised?raised:0,dGoal,hasRaised?`$${raised.toLocaleString(undefined,{maximumFractionDigits:0})}`:'—',hasRaised?pctOf(raised,dGoal):'Total coming soon');
}

// ---------- My class: 80-80 rings (same as the class page) ----------
function renderMyClass(mine) {
  $('challengeMetBadge').hidden=!mine.met;
  renderClassRings(mine);
  $('classPageLink').href=classUrl(mine);
  $('classPageLink').innerHTML=`See ${escapeHtml(classTitle(mine))} class page <span aria-hidden="true">→</span>`;
}

// ---------- Prize race: top 3 in the prize group (same grade, same campus) ----------
function prizeList(rows, field, unit, maxPlaces) {
  const places=prizePlaces(rows,field,maxPlaces);
  const winners=rows.filter(r=>places.has(readerKey(r))).sort((a,b)=>places.get(readerKey(a))-places.get(readerKey(b))||a.firstName.localeCompare(b.firstName));
  if(!winners.length) return `<li class="board-empty">No ${unit} logged yet. Be the first!</li>`;
  return winners.map(r=>{
    const place=places.get(readerKey(r));
    return `<li class="board-row"><span class="prize-pill">${ORDINAL[place]}</span><span class="board-name">${escapeHtml(displayName(r))}<small>${escapeHtml(r.className)}</small></span><span class="board-minutes">${r[field].toLocaleString()}<small> ${unit}</small></span></li>`;
  }).join('');
}
function renderPrizeRace(mine) {
  const rows=latestRows().filter(r=>sameGradeAndCampus(r,mine));
  const classCount=enrollment.filter(c=>sameGradeAndCampus(c,mine)).length;
  const maxPlaces=classCount===3?5:3;
  $('prizeRaceTitle').textContent=`Prize race: ${gradeLabel(mine.grade)} at ${mine.campus}`;
  $('prizeMinutes').innerHTML=prizeList(rows,'minutes','min',maxPlaces);
  $('prizePledges').innerHTML=prizeList(rows,'pledges','pledges',maxPlaces);
  $('standingsLink').href=`${classUrl(mine)}#standings`;
}

// ---------- Schoolwide top 10 leaderboards (every campus and grade) ----------
function topList(field, unit) {
  const rows=latestRows().filter(r=>r[field]>0).sort((a,b)=>b[field]-a[field]||a.firstName.localeCompare(b.firstName));
  if(!rows.length) return `<li class="board-empty">No ${unit} logged yet.</li>`;
  return rows.slice(0,10).map(r=>{
    const rank=1+rows.filter(o=>o[field]>r[field]).length; // ties share a rank
    return `<li class="board-row"><span class="rank-badge${rank<=3?' top':''}">${rank}</span><span class="board-name">${escapeHtml(displayName(r))}<small>${escapeHtml(classShort(r))} · ${escapeHtml(r.campus)}</small></span><span class="board-minutes">${r[field].toLocaleString()}<small> ${unit}</small></span></li>`;
  }).join('');
}
function renderTopBoards() {
  $('topMinutes').innerHTML=topList('minutes','min');
  $('topPledges').innerHTML=topList('pledges','pledges');
}

// ---------- All classes directory ----------
function renderAllClasses(mineKey) {
  const campuses=[...new Set(enrollment.map(c=>c.campus))].sort((a,b)=>a.localeCompare(b));
  $('allClasses').innerHTML=campuses.map(campus=>`<div class="campus-column"><h3>${escapeHtml(campus)}</h3><ul>${enrollment.filter(c=>c.campus===campus).sort(sortClasses).map(c=>`<li><a href="${escapeHtml(classUrl(c))}"${classKey(c)===mineKey?' class="mine" aria-current="true"':''}>${escapeHtml(classTitle(c))}</a></li>`).join('')}</ul></div>`).join('');
}

function render() {
  renderGoals();
  const date=currentDate();
  $('latestDate').textContent=date?prettyDate(date,{month:'short',day:'numeric',year:'numeric'}):'—';
  const mine=classStats().get($('classSelect').value);
  document.querySelector('.class-picker').classList.toggle('chosen',!!mine);
  $('classPickerLabel').textContent=mine?'My class':'Choose your class';
  $('myClassBody').hidden=!mine;
  renderTopBoards();
  renderAllClasses(mine?mine.key:'');
  if(!mine) return;
  renderMyClass(mine);
  renderPrizeRace(mine);
}

$('classSelect').addEventListener('change',()=>{ saveClass($('classSelect').value); render(); });

async function initialize(){
  const dollarsRaised=await loadSnapshotsAndEnrollment();
  try { const response=await fetch('/site-data/goals.json',{cache:'no-store'}); if(!response.ok) throw new Error('Could not read goals.'); goals={...goals,...await response.json()}; }
  catch(error) { console.error('Could not read school-wide goals:',error); }
  if(typeof dollarsRaised==='number')goals.dollarsRaised=dollarsRaised;
  populateClassSelect(readSavedClass());
  render();
}
initialize();
