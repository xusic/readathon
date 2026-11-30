// Room parent toolkit (/roomparent): pick a class, get an editable WhatsApp message, copy it.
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
  const asOf=currentDate()?` (as of ${prettyDate(currentDate())})`:'';
  const lines=[`📚 *${classTitle(stats)} Readathon update*`, daysLine(days), ''];
  if(stats.met) {
    lines.push(`🎉 We've met the *80-80 challenge*! Amazing work, ${stats.className} families!`,
      `✅ Reading: ${stats.readers} of ${stats.totalStudents} students logging minutes (${pct}%)`,
      `🙌 Pledges: ${stats.pledges} so far`,
      '', `Let's keep the reading going${days!==null&&days>=0?' to the finish line':''}! 💪`);
  } else {
    lines.push(`Our class is going for the *80-80 challenge* 🎯${asOf}`,
      `✅ Reading: ${stats.readers} of ${stats.totalStudents} students logging minutes (${pct}%). We need *${plural(needReaders,'more reader','more readers')}* to reach 80%.`,
      `🙌 Pledges: ${stats.pledges} of ${CHALLENGE_PLEDGES}. Just *${plural(needPledges,'more pledge','more pledges')}* to go.`,
      `Hitting either one gets us there!`);
  }
  lines.push('', `📊 See our class page with live progress and top readers: ${classPageLink(stats)}`);
  lines.push('', `👉 Not signed up yet? Register at ${REGISTER_URL} and then log your reader's minutes and share your pledge page with family and friends.`, '', 'Thank you! 💛');
  return lines.join('\n');
}

function selectedStats() { return classStats().get($('rpClassSelect').value)||null; }
function regeneratePost() {
  const stats=selectedStats();
  $('composer').hidden=!stats;
  document.querySelector('.class-picker').classList.toggle('chosen',!!stats);
  if(!stats) return;
  $('composerSub').textContent=`Message for ${classTitle(stats)} at ${stats.campus}. Edit anything you like, then copy it into WhatsApp.`;
  $('post').value=buildPost(stats,daysRemaining(readathonEndDate));
  $('copyStatus').textContent='';
}

async function copyPost() {
  const text=$('post').value;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for browsers without the async clipboard API (or non-secure contexts).
    $('post').select(); document.execCommand('copy'); $('post').setSelectionRange(text.length,text.length);
  }
  $('copyStatus').textContent='Copied! Paste it into your WhatsApp group.';
  $('copyPost').textContent='Copied ✓';
  clearTimeout(copyPost.timer);
  copyPost.timer=setTimeout(()=>{ $('copyPost').textContent='Copy message'; },2500);
}

$('rpClassSelect').addEventListener('change',()=>{ saveRoomParentClass($('rpClassSelect').value); regeneratePost(); });
$('post').addEventListener('input',()=>{ $('copyStatus').textContent=''; });
$('resetPost').addEventListener('click',regeneratePost);
$('copyPost').addEventListener('click',copyPost);

async function initialize(){
  await loadSnapshotsAndEnrollment();
  try { const response=await fetch('/site-data/goals.json'); if(response.ok) readathonEndDate=(await response.json()).endDate||null; }
  catch(error) { console.error('Could not read the readathon end date:',error); }
  const date=currentDate();
  $('latestDate').textContent=date?prettyDate(date,{month:'short',day:'numeric',year:'numeric'}):'—';
  const saved=readRoomParentClass();
  const key=enrollment.some(c=>classKey(c)===saved)?saved:'';
  $('rpClassSelect').innerHTML=classOptionsHtml(key);
  $('rpClassSelect').value=key;
  regeneratePost();
}
initialize();
