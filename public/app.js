import { CATEGORIES, DICTIONARY, PLAYABLE_LETTERS, normalize } from './words.js';
import * as fb from './firebase.js';

// ---------- הגדרות המשחק ----------
const GAME_SECONDS = 90;
const POINTS_OK = 10;       // מילה שנמצאת במאגר
const POINTS_PARTIAL = 3;   // מילה באות הנכונה שלא במאגר
const BONUS_MIN_OK = 4;     // כמה תשובות ✅ צריך כדי לקבל בונוס זמן
const RING_LENGTH = 2 * Math.PI * 44;

// ---------- מצב ----------
const state = {
  nickname: localStorage.getItem('nickname') || '',
  letter: '',
  timeLeft: GAME_SECONDS,
  timerId: null,
  playing: false,
};

const $ = sel => document.querySelector(sel);

// ---------- ניווט בין מסכים ----------
function show(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(`#screen-${name}`).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'leaderboard') loadLeaderboard();
}

document.querySelectorAll('[data-go]').forEach(btn =>
  btn.addEventListener('click', () => show(btn.dataset.go))
);

// ---------- מסך פתיחה ----------
const nicknameInput = $('#nickname');
nicknameInput.value = state.nickname;

function validateNickname(raw) {
  const nick = raw.trim().replace(/\s+/g, ' ');
  if (nick.length < 2) return { error: 'הכינוי צריך להיות לפחות 2 תווים' };
  if (nick.length > 15) return { error: 'הכינוי יכול להיות עד 15 תווים' };
  if (/[<>]/.test(nick)) return { error: 'אי אפשר להשתמש בתווים < >' };
  if (/@|\d{6,}/.test(nick)) return { error: 'בלי אימייל או מספרי טלפון – רק כינוי 🙂' };
  return { nick };
}

$('#start-form').addEventListener('submit', e => {
  e.preventDefault();
  const { nick, error } = validateNickname(nicknameInput.value);
  $('#nickname-error').textContent = error || '';
  if (error) { nicknameInput.focus(); return; }

  if (nick !== state.nickname) {
    state.nickname = nick;
    localStorage.setItem('nickname', nick);
    fb.saveProfile(nick).catch(err => console.warn('saveProfile failed', err));
  }
  startGame();
});

// ---------- משחק ----------
function buildAnswerFields() {
  const form = $('#answers-form');
  form.innerHTML = '';
  for (const cat of CATEGORIES) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const id = `ans-${cat.id}`;
    wrap.innerHTML = `
      <label for="${id}"><span class="emoji" aria-hidden="true">${cat.emoji}</span>${cat.name}</label>
      <input type="text" id="${id}" name="${cat.id}" maxlength="30" autocomplete="off"
             autocapitalize="off" spellcheck="false" enterkeyhint="next">`;
    form.appendChild(wrap);
  }

  // Enter עובר לשדה הבא; בשדה האחרון – מסיים
  const inputs = [...form.querySelectorAll('input')];
  inputs.forEach((input, i) => {
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (i < inputs.length - 1) inputs[i + 1].focus();
      else endGame();
    });
  });
  form.addEventListener('submit', e => e.preventDefault());
}

function pickLetter() {
  let letter;
  do {
    letter = PLAYABLE_LETTERS[Math.floor(Math.random() * PLAYABLE_LETTERS.length)];
  } while (letter === state.letter && PLAYABLE_LETTERS.length > 1);
  return letter;
}

function startGame() {
  buildAnswerFields();
  state.letter = pickLetter();
  state.timeLeft = GAME_SECONDS;
  state.playing = true;
  $('#letter').textContent = state.letter;
  $('#finish-btn').disabled = false;
  renderTimer();
  show('game');
  $('#answers-form input').focus();

  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    state.timeLeft--;
    renderTimer();
    if (state.timeLeft <= 0) endGame();
  }, 1000);
}

function renderTimer() {
  $('#timer').textContent = state.timeLeft;
  const ring = $('#ring');
  ring.style.strokeDasharray = RING_LENGTH;
  ring.style.strokeDashoffset = RING_LENGTH * (1 - state.timeLeft / GAME_SECONDS);
  $('.timer-box').classList.toggle('danger', state.timeLeft <= 10);
}

$('#finish-btn').addEventListener('click', endGame);

// ---------- ניקוד ----------
/** בודק תשובה אחת ומחזיר { status: 'ok'|'partial'|'bad', points } */
export function checkAnswer(categoryId, answer, letter) {
  const word = normalize(answer);
  const hebrewOnly = /^[א-ת]+$/.test(word);
  if (!word || !word.startsWith(letter)) return { status: 'bad', points: 0 };
  if (DICTIONARY[categoryId].has(word)) return { status: 'ok', points: POINTS_OK };
  if (hebrewOnly && word.length >= 2) return { status: 'partial', points: POINTS_PARTIAL };
  return { status: 'bad', points: 0 };
}

function scoreGame(answers, letter, timeLeft) {
  const results = CATEGORIES.map(cat => ({
    cat,
    answer: (answers[cat.id] || '').trim(),
    ...checkAnswer(cat.id, answers[cat.id], letter),
  }));
  const correct = results.filter(r => r.status === 'ok').length;
  const base = results.reduce((sum, r) => sum + r.points, 0);
  const bonus = correct >= BONUS_MIN_OK ? Math.max(0, timeLeft) : 0;
  return { results, correct, base, bonus, total: base + bonus };
}

function endGame() {
  if (!state.playing) return;
  state.playing = false;
  clearInterval(state.timerId);
  $('#finish-btn').disabled = true;

  const answers = Object.fromEntries(new FormData($('#answers-form')).entries());
  const { results, correct, base, bonus, total } = scoreGame(answers, state.letter, state.timeLeft);

  renderResult(results, correct, base, bonus, total);
  show('result');

  const status = $('#save-status');
  if (!fb.isConfigured) {
    status.textContent = 'ℹ️ מצב לא מקוון – התוצאה לא נשמרה ללוח המובילים';
    return;
  }
  status.textContent = 'שומר תוצאה…';
  fb.saveScore({ nickname: state.nickname, score: total, letter: state.letter, correct })
    .then(() => { status.textContent = '✅ התוצאה נשמרה בלוח המובילים'; })
    .catch(err => {
      console.error(err);
      status.textContent = '⚠️ לא הצלחנו לשמור את התוצאה. בדקו את החיבור לאינטרנט.';
    });
}

function renderResult(results, correct, base, bonus, total) {
  $('#score').textContent = total;
  $('#result-title').textContent =
    total >= 100 ? 'מדהים! 🏆' : total >= 60 ? 'כל הכבוד! 🎉' : total >= 30 ? 'יפה מאוד! 👏' : 'בפעם הבאה יותר! 💪';

  $('#score-detail').textContent =
    `האות: ${state.letter} · ${correct} תשובות נכונות · ${base} נקודות` +
    (bonus ? ` + ${bonus} בונוס זמן ⚡` : '');

  const list = $('#breakdown');
  list.innerHTML = '';
  const icon = { ok: '✅', partial: '🟡', bad: '❌' };
  for (const r of results) {
    const li = document.createElement('li');
    li.className = r.status;
    const cat = document.createElement('span');
    cat.className = 'cat';
    cat.textContent = `${r.cat.emoji} ${r.cat.name}`;
    const ans = document.createElement('span');
    ans.className = 'ans';
    ans.textContent = r.answer || '—';
    const pts = document.createElement('span');
    pts.className = 'pts';
    pts.textContent = `${icon[r.status]} ${r.points}`;
    li.append(cat, ans, pts);
    list.appendChild(li);
  }
}

$('#again-btn').addEventListener('click', startGame);

// ---------- לוח מובילים ----------
async function loadLeaderboard() {
  const box = $('#leaderboard');
  if (!fb.isConfigured) {
    box.innerHTML = '<p class="lb-empty">לוח המובילים עוד לא מחובר ל-Firebase.</p>';
    return;
  }
  box.innerHTML = '<p class="lb-empty">טוען…</p>';
  try {
    const { uid, rows } = await fb.getTopScores();
    if (!rows.length) {
      box.innerHTML = '<p class="lb-empty">עוד אין תוצאות. תהיו הראשונים! 🚀</p>';
      return;
    }
    const medals = ['🥇', '🥈', '🥉'];
    const table = document.createElement('table');
    table.className = 'lb-table';
    table.innerHTML = '<thead><tr><th>#</th><th>כינוי</th><th>אות</th><th>ניקוד</th></tr></thead>';
    const tbody = document.createElement('tbody');
    rows.forEach((row, i) => {
      const tr = document.createElement('tr');
      if (row.uid === uid) tr.className = 'me';
      const cells = [medals[i] || String(i + 1), row.nickname, row.letter, String(row.score)];
      ['rank', 'name', 'letter', 'score'].forEach((cls, j) => {
        const td = document.createElement('td');
        td.className = cls;
        td.textContent = cells[j];   // textContent – מונע הזרקת קוד דרך כינויים
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    box.replaceChildren(table);
  } catch (err) {
    console.error(err);
    box.innerHTML = '<p class="lb-empty">⚠️ לא הצלחנו לטעון את לוח המובילים.</p>';
  }
}

// ---------- סטטוס חיבור ----------
const conn = $('#conn-status');
if (!fb.isConfigured) {
  conn.textContent = 'מצב לא מקוון (Firebase עוד לא הוגדר)';
} else {
  conn.textContent = 'מתחבר…';
  fb.ready()
    .then(() => { conn.textContent = '🟢 מחובר/ת כאורח/ת אנונימי/ת'; })
    .catch(err => { console.error(err); conn.textContent = '🔴 החיבור נכשל'; });
}
