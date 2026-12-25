const PAIR_TIMES = {
  "1": "09:00 – 10:30",
  "2": "10:40 – 12:10",
  "3": "12:20 – 13:50",
  "4": "14:30 – 16:00",
  "5": "16:10 – 17:40",
  "6": "17:50 – 19:20",
  "7": "19:30 – 21:00"
};

let currentDate = new Date();
let activeHwKey = "";
let activeHwHeader = "";

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

async function initSchedule() {
  const isCustomUser = localStorage.getItem('poly_is_custom') === 'true';
  if (!isCustomUser) {
    try {
      const resMain = await fetch('./schedule.json?t=' + Date.now(), { cache: 'no-store' });
      if (resMain.ok) {
        const dataMain = await resMain.json();
        if (dataMain && dataMain.grid) {
          localStorage.setItem('poly_schedule', JSON.stringify(dataMain));
        }
      }
    } catch (e) {}

    try {
      const resSess = await fetch('./session.json?t=' + Date.now(), { cache: 'no-store' });
      if (resSess.ok) {
        const dataSess = await resSess.json();
        if (dataSess && dataSess.grid) {
          localStorage.setItem('poly_session', JSON.stringify(dataSess));
        }
      }
    } catch (e) {}
  }
  render();
}

function collectFromGrid(raw, dow, iso, outArray) {
  if (!raw || !raw.grid) return;

  const dayKey = String(dow);
  const dayGrid = raw.grid[dayKey] || raw.grid[iso];
  if (!dayGrid) return;

  Object.keys(dayGrid).forEach(function(pairNum) {
    const list = dayGrid[pairNum];
    if (!Array.isArray(list)) return;

    list.forEach(function(lesson) {
      const df = lesson.df ? String(lesson.df).slice(0, 10) : '';
      const dt = lesson.dt ? String(lesson.dt).slice(0, 10) : '';

      if ((!df || iso >= df) && (!dt || iso <= dt)) {
        const auds = Array.isArray(lesson.auditories) ? lesson.auditories : new Array();
        const rooms = auds.map(function(a) {
          return String(a.title || '').replace(/<[^>]*>/g, '').trim();
        }).filter(Boolean).join(', ');

        outArray.push({
          pair: pairNum,
          title: lesson.sbj || 'Без названия',
          type: lesson.type || '',
          room: rooms || lesson.location || '',
          teacher: lesson.teacher || ''
        });
      }
    });
  });
}

function render() {
  const iso = toIsoDate(currentDate);
  document.getElementById('dayName').textContent = currentDate.toLocaleDateString('ru-RU', { weekday: 'long' });
  document.getElementById('dateText').textContent = currentDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

  const rawMain = JSON.parse(localStorage.getItem('poly_schedule') || 'null');
  const rawSess = JSON.parse(localStorage.getItem('poly_session') || 'null');
  const custom = JSON.parse(localStorage.getItem('poly_custom') || '{}');
  const hwMap = JSON.parse(localStorage.getItem('poly_hw') || '{}');

  const groupObj = (rawMain && rawMain.group) || (rawSess && rawSess.group);
  if (groupObj && groupObj.title) {
    document.getElementById('groupLabel').textContent = 'Группа ' + groupObj.title;
  } else {
    document.getElementById('groupLabel').textContent = 'Группа не загружена';
  }

  const dow = currentDate.getDay() === 0 ? 7 : currentDate.getDay();
  const items = new Array();

  collectFromGrid(rawMain, dow, iso, items);
  collectFromGrid(rawSess, dow, iso, items);

  if (custom[iso]) {
    custom[iso].forEach(function(c) { items.push(c); });
  }

  items.sort(function(a, b) { return Number(a.pair) - Number(b.pair); });

  const container = document.getElementById('lessonsList');
  container.innerHTML = '';

  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = 'На этот день пар нет 🎉<br><small>Переключи дату стрелками сверху или загрузи JSON во вкладке «Настройки»</small>';
    container.appendChild(empty);
    return;
  }

  items.forEach(function(item) {
    const hwKey = iso + '_' + item.pair + '_' + item.title;
    const savedHw = hwMap[hwKey] || '';

    const card = document.createElement('div');
    card.className = 'lesson-card';

    const head = document.createElement('div');
    head.className = 'lesson-head';

    const timeSpan = document.createElement('span');
    timeSpan.className = 'pair-time';
    timeSpan.textContent = item.pair + ' пара • ' + (PAIR_TIMES[item.pair] || '');
    head.appendChild(timeSpan);

    if (item.type) {
      const typeSpan = document.createElement('span');
      typeSpan.className = 'pair-type';
      typeSpan.textContent = item.type;
      head.appendChild(typeSpan);
    }
    card.appendChild(head);

    const titleDiv = document.createElement('div');
    titleDiv.className = 'lesson-title';
    titleDiv.textContent = item.title;
    card.appendChild(titleDiv);

    const metaDiv = document.createElement('div');
    metaDiv.className = 'lesson-meta';
    if (item.room) {
      const roomSpan = document.createElement('span');
      roomSpan.textContent = '📍 ' + item.room;
      metaDiv.appendChild(roomSpan);
    }
    if (item.teacher) {
      const teacherSpan = document.createElement('span');
      teacherSpan.textContent = '👤 ' + item.teacher;
      metaDiv.appendChild(teacherSpan);
    }
    card.appendChild(metaDiv);

    if (savedHw) {
      const hwDiv = document.createElement('div');
      hwDiv.className = 'hw-preview';
      hwDiv.textContent = savedHw;
      card.appendChild(hwDiv);
    }

    const btn = document.createElement('button');
    btn.className = 'hw-btn';
    btn.textContent = savedHw ? '✏️ Изменить ДЗ / заметку' : '+ Записать ДЗ';
    btn.addEventListener('click', function() {
      openHwModal(hwKey, item.title);
    });
    card.appendChild(btn);

    container.appendChild(card);
  });
}

function openHwModal(key, title) {
  activeHwKey = key;
  activeHwHeader = title + ' (' + toIsoDate(currentDate) + ')';
  const hwMap = JSON.parse(localStorage.getItem('poly_hw') || '{}');
  document.getElementById('hwModalTitle').textContent = title;
  document.getElementById('hwModalSub').textContent = 'Дата: ' + currentDate.toLocaleDateString('ru-RU');
  document.getElementById('hwText').value = hwMap[key] || '';
  document.getElementById('hwModal').classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

document.getElementById('prevDayBtn').addEventListener('click', function() {
  currentDate.setDate(currentDate.getDate() - 1);
  render();
});

document.getElementById('nextDayBtn').addEventListener('click', function() {
  currentDate.setDate(currentDate.getDate() + 1);
  render();
});

document.getElementById('todayBtn').addEventListener('click', function() {
  currentDate = new Date();
  render();
});

document.querySelectorAll('nav button').forEach(function(btn) {
  btn.addEventListener('click', function() {
    const name = btn.getAttribute('data-tab');
    document.querySelectorAll('.tab-view').forEach(function(el) { el.classList.remove('active'); });
    document.getElementById('tab-' + name).classList.add('active');
    document.querySelectorAll('nav button').forEach(function(b) { b.classList.remove('active'); });
    btn.classList.add('active');
    document.getElementById('scheduleHeader').style.display = name === 'schedule' ? 'block' : 'none';
  });
});

document.getElementById('openAddBtn').addEventListener('click', function() {
  document.getElementById('addModal').classList.add('open');
});

document.getElementById('closeAddBtn').addEventListener('click', function() {
  closeModal('addModal');
});

document.getElementById('saveCustomBtn').addEventListener('click', function() {
  const iso = toIsoDate(currentDate);
  const custom = JSON.parse(localStorage.getItem('poly_custom') || '{}');
  if (!custom[iso]) custom[iso] = new Array();
  custom[iso].push({
    pair: document.getElementById('addPairNum').value,
    title: document.getElementById('addTitle').value.trim() || 'Пара',
    type: document.getElementById('addType').value.trim(),
    room: document.getElementById('addRoom').value.trim(),
    teacher: document.getElementById('addTeacher').value.trim()
  });
  localStorage.setItem('poly_custom', JSON.stringify(custom));
  closeModal('addModal');
  render();
});

document.getElementById('saveHwBtn').addEventListener('click', function() {
  const hwMap = JSON.parse(localStorage.getItem('poly_hw') || '{}');
  const val = document.getElementById('hwText').value.trim();
  if (val) hwMap[activeHwKey] = val;
  else delete hwMap[activeHwKey];
  localStorage.setItem('poly_hw', JSON.stringify(hwMap));
  closeModal('hwModal');
  render();
});

document.getElementById('shareHwBtn').addEventListener('click', async function() {
  const text = '📚 ' + activeHwHeader + '\n' + document.getElementById('hwText').value.trim();
  if (navigator.share) {
    await navigator.share({ text: text });
  } else {
    await navigator.clipboard.writeText(text);
    alert('Скопировано в буфер обмена!');
  }
});

document.getElementById('closeHwBtn').addEventListener('click', function() {
  closeModal('hwModal');
});

document.getElementById('importJsonBtn').addEventListener('click', function() {
  try {
    const parsed = JSON.parse(document.getElementById('jsonInput').value.trim());
    if (!parsed.grid) throw new Error('В JSON нет поля grid');
    localStorage.setItem('poly_schedule', JSON.stringify(parsed));
    localStorage.setItem('poly_is_custom', 'true');
    alert('Своё расписание сохранено!');
    document.querySelector('nav button[data-tab="schedule"]').click();
    render();
  } catch (e) {
    alert('Ошибка в JSON: ' + e.message);
  }
});

document.getElementById('resetJsonBtn').addEventListener('click', async function() {
  localStorage.removeItem('poly_is_custom');
  await initSchedule();
  alert('Возвращено встроенное расписание.');
  document.querySelector('nav button[data-tab="schedule"]').click();
});
document.getElementById('backupBtn').addEventListener('click', async function() {
const hw = localStorage.getItem('poly_hw') || '{}';
await navigator.clipboard.writeText(hw);
alert('Все заметки ДЗ скопированы в буфер обмена.');
});
if ('serviceWorker' in navigator) {
navigator.serviceWorker.register('./sw.js');
}
initSchedule();
