// Room parent toolkit (/roomparent): pick a class, get editable WhatsApp and ParentSquare posts, copy them.
// The class choice is remembered for this page only (separate from the home page's "My class").
const RP_CLASS_STORAGE_KEY = 'yu-ming-readathon-roomparent-class-v1';
const REGISTER_URL = 'pledgestar.com/yuming';
let readathonEndDate = null; // "YYYY-MM-DD" from site-data/goals.json (endDate)

function readRoomParentClass() { try { return localStorage.getItem(RP_CLASS_STORAGE_KEY)||''; } catch { return ''; } }
function saveRoomParentClass(key) {
  try { if(key) localStorage.setItem(RP_CLASS_STORAGE_KEY,key); else localStorage.removeItem(RP_CLASS_STORAGE_KEY); }
  catch(error) { console.warn('Could not save the class choice in this browser:',error); }
}

// Whole calendar days from today until the last day of the readathon (0 = today is the last day).
function daysRemaining(endIso, today=new Date()) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(endIso||''))) return null;
  const [y,m,d]=endIso.split('-').map(Number);
  const end=new Date(y,m-1,d), start=new Date(today.getFullYear(),today.getMonth(),today.getDate());
  return Math.round((end-start)/86400000);
}
function daysLine(days) {
  if(days===null) return '⏳ *Time is running out* in the Yu Ming Readathon!';
  if(days<0) return '📚 The Yu Ming Readathon has wrapped up. Thank you for reading!';
  if(days===0) return '⏳ *Today is the LAST DAY* of the Yu Ming Readathon!';
  if(days===1) return '⏳ *Only 1 day left* in the Yu Ming Readathon!';
  return `⏳ *Only ${days} days left* in the Yu Ming Readathon!`;
}
const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
// Full link to the class page on whatever site this toolkit is opened from (e.g. https://www.yumingschool.com/car-tiger).
function classPageLink(c) { return `${window.location.origin}${classUrl(c)}`; }

function buildPost(stats, days) {
  const needReaders=Math.max(0,Math.ceil(stats.totalStudents*CHALLENGE_PARTICIPATION/100)-stats.readers);
  const needPledges=Math.max(0,CHALLENGE_PLEDGES-stats.pledges);
  const pct=Math.round(stats.participation);
  const asOf=currentDate()?` as of ${prettyDate(currentDate())}`:'';
  const lines=[`📚 *${classTitle(stats)} Readathon update*`, daysLine(days), ''];
  if(stats.met) {
    lines.push(`🎉 We've met the *80-80 challenge*! Amazing work, ${stats.className} families!`,
      `✅ Reading: ${stats.readers} of ${stats.totalStudents} students logging minutes (${pct}%)`,
      `🙌 Pledges: ${stats.pledges} so far`,
      '', `Let's keep the reading going${days!==null&&days>=0?' to the finish line':''}! 💪`);
  } else {
    lines.push(`Our class is working toward the *80-80 challenge* 🎯 (80% participation or 80 pledges received). Reaching either goal gets us there! How we're doing${asOf}:`,
      `✅ Reading: ${stats.readers} of ${stats.totalStudents} students logging minutes (${pct}%). We need *${plural(needReaders,'more reader','more readers')}* to reach 80%.`,
      `🙌 Pledges: ${stats.pledges} of ${CHALLENGE_PLEDGES}. Just *${plural(needPledges,'more pledge','more pledges')}* to go.`);
  }
  lines.push('', `📊 See our class page with live progress and top readers: ${classPageLink(stats)}`);
  lines.push('', `👉 Not signed up yet? Register at ${REGISTER_URL} and then log your reader's minutes and share your pledge page with family and friends.`, '', 'Thank you! 💛');
  return lines.join('\n');
}

// ---------- ParentSquare: plain text (no WhatsApp *bold*), subject leads with days left ----------
function endDateLabel(endIso) {
  if(!readathonEndDate) return '';
  const [y,m,d]=endIso.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
}
function buildSubject(stats, days) {
  const goal=stats.met?`the ${stats.className} class met the 80-80 challenge!`:`help the ${stats.className} class reach the 80-80 challenge`;
  if(days===null) return `Readathon: ${goal.charAt(0).toUpperCase()+goal.slice(1)}`;
  if(days<0) return `Thank you for a great Readathon, ${stats.className} families!`;
  if(days===0) return `Last day of the Readathon: ${goal}`;
  return `${plural(days,'day','days')} left in the Readathon: ${goal}`;
}
function buildBody(stats, days) {
  const needReaders=Math.max(0,Math.ceil(stats.totalStudents*CHALLENGE_PARTICIPATION/100)-stats.readers);
  const needPledges=Math.max(0,CHALLENGE_PLEDGES-stats.pledges);
  const pct=Math.round(stats.participation);
  const asOf=currentDate()?` as of ${prettyDate(currentDate())}`:'';
  const ends=endDateLabel(readathonEndDate);
  const timing=days===null?'The Yu Ming Readathon is in its final days!'
    : days<0?'The Yu Ming Readathon has wrapped up. Thank you to every reader and family!'
    : days===0?`Today${ends?`, ${ends},`:''} is the last day of the Yu Ming Readathon!`
    : `The Yu Ming Readathon ends ${ends}. That's only ${plural(days,'day','days')} left!`;
  const lines=[`Hi ${stats.className} families,`,'',timing,''];
  if(stats.met) {
    lines.push(`Our class has met the 80-80 challenge! Thank you for all the reading and support.`,
      `- Reading: ${stats.readers} of ${stats.totalStudents} students are logging minutes (${pct}%)`,
      `- Pledges: ${stats.pledges} so far`,'',`Let's keep the reading going!`);
  } else {
    lines.push(`Our class is working toward the 80-80 challenge (80% participation or 80 pledges received). Reaching either goal gets us there! How we're doing${asOf}:`,
      `- Reading: ${stats.readers} of ${stats.totalStudents} students are logging minutes (${pct}%). We need ${plural(needReaders,'more reader','more readers')} to reach 80%.`,
      `- Pledges: ${stats.pledges} of ${CHALLENGE_PLEDGES}. Just ${plural(needPledges,'more pledge','more pledges')} to go.`);
  }
  lines.push('','See our class page with live progress and top readers:',classPageLink(stats),'',
    `Not signed up yet? Register at https://${REGISTER_URL} and then log your reader's minutes and share your pledge page with family and friends.`,'','Thank you!');
  return lines.join('\n');
}

function selectedStats() { return classStats().get($('rpClassSelect').value)||null; }
function applyClassState() {
  const stats=selectedStats();
  $('composer').hidden=!stats;
  $('psComposer').hidden=!stats;
  document.querySelector('.class-picker').classList.toggle('chosen',!!stats);
  return stats;
}
function regeneratePost() {
  const stats=applyClassState(); if(!stats) return;
  $('composerSub').textContent=`Message for ${classTitle(stats)} at ${stats.campus}. Edit anything you like, then copy it into WhatsApp.`;
  $('post').value=buildPost(stats,daysRemaining(readathonEndDate));
  $('copyStatus').textContent='';
}
function regenerateParentSquare() {
  const stats=applyClassState(); if(!stats) return;
  const days=daysRemaining(readathonEndDate);
  $('psSubject').value=buildSubject(stats,days);
  $('psBody').value=buildBody(stats,days);
  $('psCopyStatus').textContent='';
}
function regenerateAll() { regeneratePost(); regenerateParentSquare(); }

async function copyField(field, button, status, message) {
  const text=field.value, label=button.dataset.label||(button.dataset.label=button.textContent);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for browsers without the async clipboard API (or non-secure contexts).
    field.select(); document.execCommand('copy'); field.setSelectionRange(text.length,text.length);
  }
  status.textContent=message;
  button.textContent='Copied ✓';
  clearTimeout(button.copyTimer);
  button.copyTimer=setTimeout(()=>{ button.textContent=label; },2500);
}

$('rpClassSelect').addEventListener('change',()=>{ saveRoomParentClass($('rpClassSelect').value); regenerateAll(); });
$('post').addEventListener('input',()=>{ $('copyStatus').textContent=''; });
$('resetPost').addEventListener('click',regeneratePost);
$('copyPost').addEventListener('click',()=>copyField($('post'),$('copyPost'),$('copyStatus'),'Copied! Paste it into your WhatsApp group.'));
$('resetPs').addEventListener('click',regenerateParentSquare);
['psSubject','psBody'].forEach(id=>$(id).addEventListener('input',()=>{ $('psCopyStatus').textContent=''; }));
$('copyPsSubject').addEventListener('click',()=>copyField($('psSubject'),$('copyPsSubject'),$('psCopyStatus'),'Subject copied! Paste it into the ParentSquare subject line.'));
$('copyPsBody').addEventListener('click',()=>copyField($('psBody'),$('copyPsBody'),$('psCopyStatus'),'Body copied! Paste it into the ParentSquare message.'));

async function initialize(){
  await loadSnapshotsAndEnrollment();
  try { const response=await fetch('/site-data/goals.json',{cache:'no-store'}); if(response.ok) readathonEndDate=(await response.json()).endDate||null; }
  catch(error) { console.error('Could not read the readathon end date:',error); }
  const date=currentDate();
  $('latestDate').textContent=date?prettyDate(date,{month:'short',day:'numeric',year:'numeric'}):'—';
  const saved=readRoomParentClass();
  const key=enrollment.some(c=>classKey(c)===saved)?saved:'';
  $('rpClassSelect').innerHTML=classOptionsHtml(key);
  $('rpClassSelect').value=key;
  regenerateAll();
}
initialize();
