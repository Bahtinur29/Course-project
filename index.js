const fs = require('fs');
const path = require('path');
const readline = require('readline');

const TASKS_FILE = path.join(__dirname, 'tasks.json');

const CATEGORIES = ['Учёба', 'Работа', 'Дом', 'Личное', 'Здоровье', 'Финансы', 'Другое'];

const COLORS = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
};

let tasks = [];

function supportsColor() {
  return process.stdout.isTTY && process.env.TERM !== 'dumb';
}

let c = {};
if (supportsColor()) {
  c = COLORS;
} else {
  for (const key of Object.keys(COLORS)) {
    c[key] = '';
  }
}

function generateId(taskList) {
  if (taskList.length === 0) return 1;
  const maxId = Math.max(...taskList.map(t => t.id));
  return maxId + 1;
}


function validateDate(dateStr) {
  const trimmed = dateStr.trim();
  let year, month, day;

  const isoPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
  const isoMatch = trimmed.match(isoPattern);
  if (isoMatch) {
    year = parseInt(isoMatch[1]);
    month = parseInt(isoMatch[2]);
    day = parseInt(isoMatch[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      const ds = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { valid: true, dateStr: ds, displayDate: `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}` };
    }
  }

  const ruPattern = /^(\d{2})\.(\d{2})\.(\d{4})$/;
  const ruMatch = trimmed.match(ruPattern);
  if (ruMatch) {
    day = parseInt(ruMatch[1]);
    month = parseInt(ruMatch[2]);
    year = parseInt(ruMatch[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      const ds = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { valid: true, dateStr: ds, displayDate: `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}` };
    }
  }

  return { valid: false, dateStr: null, displayDate: null };
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateStr;
  return `${m[3]}.${m[2]}.${m[1]}`;
}


function isOverdue(task) {
  if (task.completed || !task.dueDate) return false;
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return task.dueDate < today;
}

function urgencyLabel(isUrgent) {
  return isUrgent ? '!!' : ' -';
}

function statusLabel(completed) {
  return completed ? 'Выполнена' : 'Активна';
}

function truncate(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + '...';
}


function loadTasks() {
  try {
    if (!fs.existsSync(TASKS_FILE)) return [];
    const data = fs.readFileSync(TASKS_FILE, 'utf-8');
    if (!data.trim()) return [];
    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    if (err instanceof SyntaxError) {
      console.warn(`${c.yellow}Файл tasks.json повреждён. Начинаем с пустого списка.${c.reset}`);
      return [];
    }
    console.error(`${c.red}Ошибка загрузки: ${err.message}${c.reset}`);
    return [];
  }
}


function saveTasks(taskList) {
  try {
    const data = JSON.stringify(taskList, null, 2);
    fs.writeFileSync(TASKS_FILE, data, 'utf-8');
    return true;
  } catch (err) {
    console.error(`${c.red}Ошибка сохранения: ${err.message}${c.reset}`);
    return false;
  }
}

function createRL() {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
}

function ask(rl, question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer);
    });
  });
}

function showWelcome() {
  console.log('');
  console.log(`${c.cyan}╔══════════════════════════════════════════════════════════╗${c.reset}`);
  console.log(`${c.cyan}║${c.reset}  ТЕРМИНАЛЬНЫЙ ПЛАНИРОВЩИК ЗАДАЧ                    ${c.cyan}║${c.reset}`);
  console.log(`${c.cyan}║${c.reset}  Курсовой проект — JavaScript/Node.js              ${c.cyan}║${c.reset}`);
  console.log(`${c.cyan}╚══════════════════════════════════════════════════════════╝${c.reset}`);
  console.log('');
}

function showMenu() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const active = total - done;
  const overdue = tasks.filter(t => isOverdue(t)).length;

  console.log(`${c.bold}${c.white}╔══════════════════════════════════════╗${c.reset}`);
  console.log(`${c.bold}${c.white}║${c.reset}         Г Л А В Н О Е   М Е Н Ю         ${c.bold}${c.white}║${c.reset}`);
  console.log(`${c.bold}${c.white}╠══════════════════════════════════════╣${c.reset}`);
  console.log(`${c.bold}${c.white}║${c.reset}  ${c.green}1.${c.reset}  Добавить задачу                  ${c.bold}${c.white}║${c.reset}`);
  console.log(`${c.bold}${c.white}║${c.reset}  ${c.green}2.${c.reset}  Просмотр, фильтрация и сортировка${c.bold}${c.white}║${c.reset}`);
  console.log(`${c.bold}${c.white}║${c.reset}  ${c.green}3.${c.reset}  Редактировать задачу             ${c.bold}${c.white}║${c.reset}`);
  console.log(`${c.bold}${c.white}║${c.reset}  ${c.green}4.${c.reset}  Удалить задачу                   ${c.bold}${c.white}║${c.reset}`);
  console.log(`${c.bold}${c.white}║${c.reset}  ${c.red}0.${c.reset}  Выход                            ${c.bold}${c.white}║${c.reset}`);
  console.log(`${c.bold}${c.white}╚══════════════════════════════════════╝${c.reset}`);
  console.log('');
  console.log(`${c.dim}Всего: ${total} | Выполнено: ${done} | Активно: ${active}${overdue > 0 ? c.red + ' | Просрочено: ' + overdue : ''}${c.reset}`);
  console.log('');
}


function displayTasks(taskList) {
  if (taskList.length === 0) {
    console.log(`${c.yellow}Задачи не найдены.${c.reset}`);
    return;
  }

  const idWidth = 4;
  const titleWidth = 30;
  const catWidth = 12;
  const dateWidth = 12;
  const urgWidth = 6;
  const statusWidth = 10;

  console.log(`${c.bold}${c.white}┌${'─'.repeat(idWidth + 1)}┬${'─'.repeat(titleWidth + 1)}┬${'─'.repeat(catWidth + 1)}┬${'─'.repeat(dateWidth + 1)}┬${'─'.repeat(urgWidth + 1)}┬${'─'.repeat(statusWidth + 1)}┐${c.reset}`);
  console.log(`${c.bold}${c.white}│${c.reset} ${c.bold}ID${' '.repeat(idWidth - 2)}│${c.bold} Название${' '.repeat(titleWidth - 8)}│${c.bold} Категория${' '.repeat(catWidth - 9)}│${c.bold} Срок        │${c.bold} Срочн${' '.repeat(urgWidth - 5)}│${c.bold} Статус${' '.repeat(statusWidth - 6)}│${c.reset}`);
  console.log(`${c.bold}${c.white}├${'─'.repeat(idWidth + 1)}┼${'─'.repeat(titleWidth + 1)}┼${'─'.repeat(catWidth + 1)}┼${'─'.repeat(dateWidth + 1)}┼${'─'.repeat(urgWidth + 1)}┼${'─'.repeat(statusWidth + 1)}┤${c.reset}`);

  for (let i = 0; i < taskList.length; i++) {
    const task = taskList[i];
    const displayId = String(task.id);
    const title = truncate(task.title || 'Без названия', titleWidth);
    const category = truncate(task.category || '-', catWidth);
    const date = task.dueDate ? formatDisplayDate(task.dueDate) : 'Без срока';
    const urg = urgencyLabel(task.isUrgent);
    const status = statusLabel(task.completed);

    let rowColor = c.reset;
    let statusColor = task.completed ? c.green : c.yellow;
    if (isOverdue(task)) {
      rowColor = c.red;
      statusColor = c.red;
    } else if (task.isUrgent && !task.completed) {
      rowColor = c.yellow;
    }

    console.log(
      `${rowColor}│${' '.repeat(idWidth - displayId.length + 1)}${displayId}│ ${title}${' '.repeat(titleWidth - title.length)}│ ${category}${' '.repeat(catWidth - category.length)}│ ${date}${' '.repeat(dateWidth - date.length - 1)} │ ${urg}${' '.repeat(urgWidth - 2)}│${statusColor} ${status}${' '.repeat(statusWidth - status.length)}${rowColor}│${c.reset}`
    );
  }

  console.log(`${c.bold}${c.white}└${'─'.repeat(idWidth + 1)}┴${'─'.repeat(titleWidth + 1)}┴${'─'.repeat(catWidth + 1)}┴${'─'.repeat(dateWidth + 1)}┴${'─'.repeat(urgWidth + 1)}┴${'─'.repeat(statusWidth + 1)}┘${c.reset}`);
  console.log(`${c.dim}Найдено: ${taskList.length} задач${c.reset}`);
}

function showTaskDetails(task) {
  console.log(`\n${c.bold}Задача #${task.id}${c.reset}`);
  console.log(`  Название:    ${task.title}`);
  console.log(`  Описание:    ${task.description || '—'}`);
  console.log(`  Категория:   ${task.category || '—'}`);
  console.log(`  Срок:        ${task.dueDate ? formatDisplayDate(task.dueDate) : '—'}`);
  console.log(`  Срочность:   ${task.isUrgent ? 'Да' : 'Нет'}`);
  console.log(`  Статус:      ${task.completed ? 'Выполнена' : 'Активна'}`);
  if (isOverdue(task)) {
    console.log(`  ${c.red}ПРОСРОЧЕНА!${c.reset}`);
  }
}

function showSuccess(msg) { console.log(`${c.green}${msg}${c.reset}`); }
function showError(msg) { console.log(`${c.red}${msg}${c.reset}`); }
function showInfo(msg) { console.log(`${c.cyan}${msg}${c.reset}`); }

async function pressEnter(rl) {
  await ask(rl, `${c.dim}Нажмите Enter...${c.reset}`);
}



async function addTask(rl) {
  console.log('');
  console.log(`${c.bold}${c.green}  НОВАЯ ЗАДАЧА${c.reset}`);

  let title = '';
  while (!title.trim()) {
    title = await ask(rl, `${c.bold}Название:${c.reset} `);
    if (!title.trim()) showError('Название не может быть пустым.');
  }

  const description = await ask(rl, `${c.bold}Описание:${c.reset} `);

  console.log(`${c.dim}Категории:${c.reset}`);
  CATEGORIES.forEach((cat, i) => console.log(`  ${i + 1}. ${cat}`));
  let category = '';
  while (!category) {
    const catInput = await ask(rl, `${c.bold}Выберите категорию (1-${CATEGORIES.length}) или введите свою:${c.reset} `);
    const catNum = parseInt(catInput, 10);
    if (!isNaN(catNum) && catNum >= 1 && catNum <= CATEGORIES.length) {
      category = CATEGORIES[catNum - 1];
    } else if (catInput.trim()) {
      category = catInput.trim();
    } else {
      showError('Выберите категорию или введите свою.');
    }
  }

  let dueDate = null;
  while (dueDate === null) {
    const dateInput = await ask(rl, `${c.bold}Срок (ДД.ММ.ГГГГ, ГГГГ-ММ-ДД или Enter — без срока):${c.reset} `);
    if (!dateInput.trim()) break;
    const validation = validateDate(dateInput);
    if (validation.valid) {
      dueDate = validation.dateStr;
    } else {
      showError('Некорректный формат даты.');
    }
  }

  const urgInput = await ask(rl, `${c.bold}Срочная? (д/н):${c.reset} `);
  const isUrgent = urgInput.trim().toLowerCase() === 'д';

  const newTask = {
    id: generateId(tasks),
    title: title.trim(),
    description: description.trim() || '',
    category: category,
    dueDate: dueDate,
    isUrgent: isUrgent,
    completed: false,
  };

  const updated = [...tasks, newTask];
  if (saveTasks(updated)) {
    tasks = updated;
    showSuccess(`Задача #${newTask.id} добавлена.`);
  } else {
    showError('Ошибка сохранения. Задача не добавлена.');
  }

  await pressEnter(rl);
}

async function listTasks(rl) {
  console.log('');
  console.log(`${c.bold}${c.cyan}  ПРОСМОТР ЗАДАЧ${c.reset}`);

  if (tasks.length === 0) {
    showInfo('Нет задач.');
    await pressEnter(rl);
    return;
  }

  console.log(`${c.dim}Фильтр:${c.reset}`);
  console.log(`  1. Все задачи`);
  console.log(`  2. По категории`);
  console.log(`  3. Срочные`);
  console.log(`  4. Выполненные`);
  console.log(`  5. Активные`);
  console.log(`  6. Просроченные`);
  console.log(`  0. Назад\n`);

  const choice = await ask(rl, `${c.bold}Выбор:${c.reset} `);
  if (choice.trim() === '0') return;

  let filtered = [...tasks];

  switch (choice.trim()) {
    case '2': {
      console.log(`${c.dim}Категории:${c.reset}`);
      CATEGORIES.forEach((cat, i) => {
        const cnt = tasks.filter(t => t.category === cat).length;
        console.log(`  ${i + 1}. ${cat}${cnt > 0 ? ` (${cnt})` : ''}`);
      });
      const catInput = await ask(rl, `${c.bold}Категория (номер или название):${c.reset} `);
      const catNum = parseInt(catInput, 10);
      const cat = !isNaN(catNum) && catNum >= 1 && catNum <= CATEGORIES.length
        ? CATEGORIES[catNum - 1]
        : catInput.trim();
      filtered = tasks.filter(t => t.category === cat);
      if (filtered.length === 0) {
        showInfo(`В категории "${cat}" задач нет.`);
        await pressEnter(rl);
        return;
      }
      break;
    }
    case '3':
      filtered = tasks.filter(t => t.isUrgent && !t.completed);
      if (filtered.length === 0) { showInfo('Срочных задач нет.'); await pressEnter(rl); return; }
      break;
    case '4':
      filtered = tasks.filter(t => t.completed);
      if (filtered.length === 0) { showInfo('Выполненных задач нет.'); await pressEnter(rl); return; }
      break;
    case '5':
      filtered = tasks.filter(t => !t.completed);
      if (filtered.length === 0) { showInfo('Активных задач нет.'); await pressEnter(rl); return; }
      break;
    case '6':
      filtered = tasks.filter(t => isOverdue(t));
      if (filtered.length === 0) { showInfo('Просроченных задач нет.'); await pressEnter(rl); return; }
      break;
    default:
      break;
  }

  filtered.sort((a, b) => {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0;
  });

  displayTasks(filtered);


  console.log(`\n${c.dim}Дополнительная сортировка:${c.reset}`);
  console.log(`  1. По сроку (возрастание) — уже`);
  console.log(`  2. По сроку (убывание)`);
  console.log(`  3. По названию (А-Я)`);
  console.log(`  4. По названию (Я-А)`);
  console.log(`  5. По категории`);
  console.log(`  6. Сначала срочные`);
  console.log(`  0. Пропустить\n`);

  const sortChoice = await ask(rl, `${c.bold}Сортировка:${c.reset} `);

  switch (sortChoice.trim()) {
    case '2':
      filtered.sort((a, b) => {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate > b.dueDate ? -1 : a.dueDate < b.dueDate ? 1 : 0;
      });
      break;
    case '3':
      filtered.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
      break;
    case '4':
      filtered.sort((a, b) => b.title.localeCompare(a.title, 'ru'));
      break;
    case '5':
      filtered.sort((a, b) => (a.category || '').localeCompare(b.category || '', 'ru'));
      break;
    case '6':
      filtered.sort((a, b) => {
        if (a.isUrgent && !b.isUrgent) return -1;
        if (!a.isUrgent && b.isUrgent) return 1;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0;
      });
      break;
    default:
      break;
  }

  if (sortChoice.trim() !== '0') {
    console.log('');
    displayTasks(filtered);
  }

  await pressEnter(rl);
}

async function editTask(rl) {
  console.log('');
  console.log(`${c.bold}${c.yellow}  РЕДАКТИРОВАНИЕ${c.reset}`);

  if (tasks.length === 0) {
    showInfo('Нет задач.');
    await pressEnter(rl);
    return;
  }

  displayTasks(tasks);

  const idInput = await ask(rl, `\n${c.bold}ID задачи (0 — отмена):${c.reset} `);
  const id = parseInt(idInput, 10);
  if (!idInput.trim() || isNaN(id) || id <= 0) {
    showInfo('Отменено.');
    await pressEnter(rl);
    return;
  }

  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) {
    showError(`Задача #${id} не найдена.`);
    await pressEnter(rl);
    return;
  }

  const task = { ...tasks[idx] };
  showTaskDetails(task);
  console.log('');

  const newTitle = await ask(rl, `${c.bold}Название${c.dim} (${task.title}):${c.reset} `);
  if (newTitle.trim()) task.title = newTitle.trim();

  const newDesc = await ask(rl, `${c.bold}Описание${c.dim} (${task.description || '—'}):${c.reset} `);
  if (newDesc.trim()) task.description = newDesc.trim();

  console.log(`${c.dim}Категория: ${task.category}${c.reset}`);
  CATEGORIES.forEach((cat, i) => console.log(`  ${i + 1}. ${cat}${cat === task.category ? ' (текущая)' : ''}`));
  const catInput = await ask(rl, `${c.bold}Категория (Enter — оставить):${c.reset} `);
  if (catInput.trim()) {
    const catNum = parseInt(catInput, 10);
    task.category = !isNaN(catNum) && catNum >= 1 && catNum <= CATEGORIES.length
      ? CATEGORIES[catNum - 1]
      : catInput.trim();
  }

  const curDate = task.dueDate ? formatDisplayDate(task.dueDate) : '—';
  const dateInput = await ask(rl, `${c.bold}Срок${c.dim} (${curDate}):${c.reset} `);
  if (dateInput.trim()) {
    const v = validateDate(dateInput);
    if (v.valid) task.dueDate = v.dateStr;
    else showError('Некорректный формат. Срок не изменён.');
  }

  const urgInput = await ask(rl, `${c.bold}Срочная?${c.dim} (${task.isUrgent ? 'да' : 'нет'}, д/н):${c.reset} `);
  if (urgInput.trim().toLowerCase() === 'д') task.isUrgent = true;
  else if (urgInput.trim().toLowerCase() === 'н') task.isUrgent = false;

  const statusInput = await ask(rl, `${c.bold}Выполнена?${c.dim} (${task.completed ? 'да' : 'нет'}, д/н):${c.reset} `);
  if (statusInput.trim().toLowerCase() === 'д') task.completed = true;
  else if (statusInput.trim().toLowerCase() === 'н') task.completed = false;

  const updated = [...tasks];
  updated[idx] = task;

  if (saveTasks(updated)) {
    tasks = updated;
    showSuccess(`Задача #${id} обновлена.`);
  } else {
    showError('Ошибка сохранения.');
  }

  await pressEnter(rl);
}

async function deleteTask(rl) {
  console.log('');
  console.log(`${c.bold}${c.red}  УДАЛЕНИЕ ЗАДАЧИ${c.reset}`);

  if (tasks.length === 0) {
    showInfo('Нет задач.');
    await pressEnter(rl);
    return;
  }

  displayTasks(tasks);

  const idInput = await ask(rl, `\n${c.bold}ID задачи (0 — отмена):${c.reset} `);
  const id = parseInt(idInput, 10);
  if (!idInput.trim() || isNaN(id) || id <= 0) {
    showInfo('Отменено.');
    await pressEnter(rl);
    return;
  }

  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) {
    showError(`Задача #${id} не найдена.`);
    await pressEnter(rl);
    return;
  }

  const task = tasks[idx];
  showTaskDetails(task);

  const confirm = await ask(rl, `\n${c.red}Удалить? (д/н):${c.reset} `);
  if (confirm.trim().toLowerCase() !== 'д') {
    showInfo('Отменено.');
    await pressEnter(rl);
    return;
  }

  const updated = tasks.filter(t => t.id !== id);
  if (saveTasks(updated)) {
    tasks = updated;
    showSuccess(`Задача #${id} удалена.`);
  } else {
    showError('Ошибка сохранения.');
  }

  await pressEnter(rl);
}


let rl;

async function main() {
  rl = createRL();

  rl.on('SIGINT', () => {
    process.stdout.write('\n\nВсего доброго!\n');
    rl.close();
    process.exit(0);
  });

  tasks = loadTasks();
  showWelcome();

  let running = true;
  while (running) {
    showMenu();
    const choice = await ask(rl, `${c.bold}${c.green}Ваш выбор:${c.reset} `);

    switch (choice.trim()) {
      case '1': await addTask(rl); break;
      case '2': await listTasks(rl); break;
      case '3': await editTask(rl); break;
      case '4': await deleteTask(rl); break;
      case '0':
        console.log(`\n${c.cyan}До свидания!${c.reset}\n`);
        running = false;
        break;
      default:
        showError('Неверный выбор. Используйте 1-4 или 0 для выхода.');
        await pressEnter(rl);
        break;
    }
  }

  rl.close();
}

main().catch((err) => {
  console.error(`\n${c.red}Ошибка: ${err.message}${c.reset}`);
  if (rl) rl.close();
  process.exit(1);
});
