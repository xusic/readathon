// Class page: /{campus}-{animal}, e.g. /car-tiger. Class 80-80 progress plus the student table for the same grade at the same campus (the prize pool).
let sortBy = 'minutes';
let currentClass = null;

function gradeRoster(c) {
  const previous=new Map((snapshots[previousDate()]||[]).filter(r=>sameGradeAndCampus(r,c)).map(r=>[readerKey(r),r.minutes]));
  return latestRows().filter(r=>sameGradeAndCampus(r,c)).map(r=>({...r,newMinutes:previous.has(readerKey(r))?r.minutes-previous.get(readerKey(r)):r.minutes}));
}

function renderChallenge(stats) {
  $('challengeMetBadge').hidden=!stats.met;
  $('classChallengeName').textContent=`${stats.className} class progress for the 80-80 challenge`;
  document.querySelector('.class-challenge').classList.toggle('met',stats.met);
  renderClassRings(stats);
}

function renderRoster() {
  const {campus,grade}=currentClass, mineKey=classKey(currentClass);
  const gradeClasses=enrollment.filter(c=>sameGradeAndCampus(c,currentClass)).sort(sortClasses);
  // "Active" = has logged minutes or collected at least one pledge.
  const active=gradeRoster(currentClass).filter(r=>r.minutes>0||r.pledges>0);
  const maxPlaces=gradeClasses.length===3?5:3;
  const minutePlaces=prizePlaces(active,'minutes',maxPlaces), pledgePlaces=prizePlaces(active,'pledges',maxPlaces);
  const primary=sortBy, secondary=sortBy==='minutes'?'pledges':'minutes';
  active.sort((a,b)=>b[primary]-a[primary]||b[secondary]-a[secondary]||a.firstName.localeCompare(b.firstName));
  document.querySelectorAll('.sort-button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.sort===sortBy)));
  document.querySelectorAll('.roster-table th[data-col]').forEach(th=>{ th.classList.toggle('sorted',th.dataset.col===sortBy); if(th.dataset.col===sortBy) th.setAttribute('aria-sort','descending'); else th.removeAttribute('aria-sort'); });
  const prev=previousDate();
  $('newMinutesHeader').textContent=prev?`New since ${prettyDate(prev)}`:'New';
  const names=gradeClasses.map(c=>c.className);
  $('rosterTitle').textContent=`${gradeLabel(grade)} students at ${campus}`;
  $('rosterSub').textContent=names.length>1?`${names.slice(0,-1).join(', ')} and ${names.at(-1)} classes`:`${names[0]||currentClass.className} class`;
  $('prizeNoteText').textContent=`Top ${maxPlaces} in minutes and top ${maxPlaces} in pledges in this grade qualify for individual prizes.`;
  $('rosterBody').innerHTML=active.length
    ? active.map((r,i)=>{
        const key=readerKey(r), mine=classKey(r)===mineKey;
        return `<tr class="${mine?'mine':''}"><td><span class="rank-badge${i<3?' top':''}">${i+1}</span></td><td class="reader-name">${escapeHtml(displayName(r))}</td><td>${escapeHtml(r.className)}</td><td class="num${sortBy==='minutes'?' sorted':''}">${r.minutes.toLocaleString()}${prizePill(minutePlaces.get(key),'minutes')}</td><td class="num new">${r.newMinutes>0?`+${r.newMinutes.toLocaleString()}`:'—'}</td><td class="num${sortBy==='pledges'?' sorted':''}">${r.pledges.toLocaleString()}${prizePill(pledgePlaces.get(key),'pledges')}</td></tr>`;
      }).join('')
    : '<tr><td colspan="6" class="table-empty">No one in this grade has logged minutes or pledges yet. Be the first!</td></tr>';
  const enrolled=gradeClasses.reduce((sum,c)=>sum+c.totalStudents,0);
  const notYet=Math.max(0,enrolled-active.length);
  $('rosterNote').textContent=notYet?`${notYet} more ${gradeLabel(grade)} student${notYet===1?'':'s'} at ${campus} ${notYet===1?'hasn’t':'haven’t'} logged minutes or pledges yet.`:`Every ${gradeLabel(grade)} student at ${campus} is on the board!`;
}

function render() {
  const date=currentDate();
  $('latestDate').textContent=date?prettyDate(date,{month:'short',day:'numeric',year:'numeric'}):'—';
  $('classSwitch').innerHTML=classOptionsHtml(currentClass?classKey(currentClass):'', currentClass?'Choose a class…':'Choose your class…');
  $('classContent').hidden=!currentClass;
  $('classNotFound').hidden=!!currentClass;
  if(!currentClass){ $('classTitle').textContent='Class not found'; $('classSummary').textContent=''; return; }
  const stats=classStats().get(classKey(currentClass));
  document.title=`${classTitle(currentClass)} (${currentClass.campus}) | Yu Ming Readathon 2026`;
  $('classCampus').textContent=`${currentClass.campus.toUpperCase()} CAMPUS`;
  $('classTitle').textContent=classTitle(currentClass);
  $('classSummary').textContent=`${stats.minutes.toLocaleString()} minutes read`;
  renderChallenge(stats);
  renderRoster();
}

document.querySelectorAll('.sort-button').forEach(btn=>btn.addEventListener('click',()=>{ sortBy=btn.dataset.sort; renderRoster(); }));
$('classSwitch').addEventListener('change',()=>{
  const next=enrollment.find(c=>classKey(c)===$('classSwitch').value);
  if(next) window.location.href=classUrl(next);
});

async function initialize(){
  await loadSnapshotsAndEnrollment();
  currentClass=findClassBySlug(window.location.pathname);
  render();
}
initialize();
