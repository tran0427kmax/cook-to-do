
// ========================================
// MY TODO
// STEP 11：日時設定・タスク管理
// ========================================

// データの読み込み
let projects = JSON.parse(
    localStorage.getItem("myTodoProjects") || "[]"
);

// データの保存
function saveData() {
    localStorage.setItem(
        "myTodoProjects",
        JSON.stringify(projects)
    );
}

// タスクの作成
function createTask(name) {
    return {
        name: name,
        markerColor: Math.floor(Math.random()*4),
        done: false,
        expanded: false,
        startDate: "",
        startTime: "",
        endDate: "",
        endTime: "",
        startAlarm: false,
        endAlarm: false,
        alarmBefore: 0,
        memo: "",
        scheduleMode: "manual", durationMinutes: null, shoppingMinutes: 60, bufferMinutes: 15,
        parallelAllowed: false, materials: [], children: []
    };
}

// 旧データへの対応
function migrateTask(task) {
    const defaults = createTask(task.name);

    Object.keys(defaults).forEach(key => {
        if (task[key] === undefined) {
            task[key] = defaults[key];
        }
    });

    task.children.forEach(migrateTask);
}

projects.forEach(migrateTask);
saveData();
projects.forEach(t => t.expanded = false);

// ========================================
// 進捗管理
// ========================================

function getTasks(task) {
    if (task.children.length === 0) {
        return [task];
    }

    return task.children.flatMap(getTasks);
}

function getCounts(tasks) {
    const all = tasks.flatMap(getTasks);

    return {
        total: all.length,
        done: all.filter(t => t.done).length
    };
}

function getProgress(tasks) {
    const counts = getCounts(tasks);

    return counts.total
        ? Math.round(counts.done / counts.total * 100)
        : 0;
}

function setDone(task, value) {
    task.done = value;

    task.children.forEach(child => {
        setDone(child, value);
    });
}

// ========================================
// タスク設定画面
// ========================================

const dialog = document.getElementById("task-dialog");
const form = document.getElementById("task-form");

let editingTask = null;
let targetList = null;
let parentTask = null;
let editingLevel = 0;

function field(id) {
    return document.getElementById(id);
}

function openTaskDialog(
    task,
    level,
    list,
    parent = null,
    path = ""
) {
    editingTask = task;
    targetList = list;
    parentTask = parent;
    editingLevel = level;

    const data = task || createTask("");

    const labels = ["大分類", "中分類", "小分類"];

    field("dialog-title").textContent =
        labels[level] + (task ? "の設定" : "の作成");

    field("task-path").textContent =
        path || labels[level];

    field("task-name").value = data.name;

    field("start-date").value = data.startDate;
    field("start-time").value = data.startTime;

    field("end-date").value = data.endDate;
    field("end-time").value = data.endTime;

    field("start-alarm").checked = data.startAlarm;
    field("end-alarm").checked = data.endAlarm;

    field("alarm-before").value = data.alarmBefore;
    field("task-memo").value = data.memo;
    field("parallel-setting").hidden = level === 0;
    field("parallel-allowed").checked = !!data.parallelAllowed;

    // 大分類でも時刻を表示し、アラームのみ非表示
    document.querySelectorAll(".alarm-check")
        .forEach(el => el.hidden = level === 0);

    field("alarm-setting").hidden = level === 0;

    const root = level === 0 ? data : projects.find(p => containsTask(p, parent || task));
    field("reverse-root").hidden = level !== 0;
    field("schedule-mode").value = data.scheduleMode || "manual";
    field("shopping-minutes").value = data.shoppingMinutes ?? 60;
    field("buffer-minutes").value = data.bufferMinutes ?? 15;
    field("duration-minutes").value = data.durationMinutes ?? existingDuration(data) ?? "";
    configureReverseForm(level, root, data);
    dialog.showModal();
}

// キャンセル
field("cancel-task").onclick = () => {
    dialog.close();
};

// 保存
form.onsubmit = event => {
    event.preventDefault();

    const name = field("task-name").value.trim();

    if (!name) {
        alert("項目名を入力してください。");
        return;
    }

    const autoRoot = editingLevel === 0 && field("schedule-mode").value === "auto";
    const autoChild = editingLevel > 0 && !field("reverse-child").hidden;
    const duration = field("duration-minutes").valueAsNumber;
    if (autoRoot && (!field("end-date").value || !field("end-time").value)) { alert("完成予定日と時刻を入力してください。"); return; }
    if (autoChild && !(editingTask?.children.length) && (!Number.isInteger(duration) || duration < 1 || duration > 10080)) { alert("所要時間を1～10080分で入力してください。"); return; }
    const startDate = autoRoot || autoChild ? "" : field("start-date").value;
    const endDate = autoChild ? "" : field("end-date").value;

    const startTime = autoRoot || autoChild ? "" : field("start-time").value;

    const endTime = autoChild ? "" : field("end-time").value;

    const startAlarm = editingLevel > 0
        && field("start-alarm").checked;

    const endAlarm = editingLevel > 0
        && field("end-alarm").checked;

    // 日時の入力チェック
    if (startTime && !startDate) {
        alert("開始日を設定してください。");
        return;
    }

    if (endTime && !endDate) {
        alert("完了予定日を設定してください。");
        return;
    }

    if (!autoChild && startAlarm && (!startDate || !startTime)) {
        alert("開始アラームには開始日と時刻が必要です。");
        return;
    }

    if (!autoChild && endAlarm && (!endDate || !endTime)) {
        alert("終了アラームには完了予定日と時刻が必要です。");
        return;
    }

    if (startDate && endDate) {
        const start = new Date(
            startDate + "T" + (startTime || "00:00")
        );

        const end = new Date(
            endDate + "T" + (endTime || "23:59")
        );

        if (end < start) {
            alert("終了日時は開始日時以降にしてください。");
            return;
        }
    }

    const data = {
        name,
        startDate,
        startTime,
        endDate,
        endTime,
        startAlarm,
        endAlarm,
        alarmBefore: Number(field("alarm-before").value),
        parallelAllowed: editingLevel > 0 && field("parallel-allowed").checked,
        memo: field("task-memo").value
    };

    if (editingLevel === 0) Object.assign(data, {scheduleMode: autoRoot ? "auto" : "manual", shoppingMinutes: Number(field("shopping-minutes").value || 0), bufferMinutes: Number(field("buffer-minutes").value || 0)});
    if (autoChild && Number.isInteger(duration)) data.durationMinutes = duration;
    if (editingTask) {
        Object.assign(editingTask, data);
    } else {
        const newTask = createTask(name);

        Object.assign(newTask, data);
        targetList.push(newTask);

        if (parentTask) {
            parentTask.expanded = true;
        }
    }

    dialog.close();
    update();
};

// 大分類の追加
field("add-project").onclick = () => {
    openTaskDialog(null, 0, projects);
};

// ========================================
// 日時表示
// ========================================

function formatDate(date) {
    if (!date) return "";

    const d = new Date(date + "T00:00:00");
    const days = ["日", "月", "火", "水", "木", "金", "土"];

    return (
        (d.getMonth() + 1) + "/" +
        d.getDate() + "(" +
        days[d.getDay()] + ")"
    );
}

function isOverdue(task) {
    if (!task.endDate) return false;

    if (getTasks(task).every(t => t.done)) {
        return false;
    }

    const end = new Date(
        task.endDate + "T" +
        (task.endTime || "23:59:59")
    );

    return new Date() > end;
}

// ========================================
// ボタンの作成
// ========================================

function makeButton(text, action, className = "") {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.className = className;
    button.onclick = action;

    return button;
}

// ========================================
// タスク一覧の表示
// ========================================

function renderTask(task, level, parent, parentPath = "") {
    const card = document.createElement("div");

    card.className = "task-card level-" + level;
    card.dataset.taskPath = JSON.stringify(taskIndexPath(task));

    const path = parentPath
        ? parentPath + " ＞ " + task.name
        : task.name;

    const row = document.createElement("div");
    row.className = "task-row";

    // 完了チェック
    const counts = getCounts([task]);
    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";
    checkbox.checked = counts.done === counts.total;

    checkbox.indeterminate =
        counts.done > 0 && counts.done < counts.total;

    checkbox.onchange = () => {
        setDone(task, checkbox.checked);
        update();
    };

    const checkHit = document.createElement("label");
    checkHit.className = "task-check-hit";
    checkbox.setAttribute("aria-label", task.name + " 完了");
    checkHit.appendChild(checkbox);
    row.appendChild(checkHit);

    // 項目名
    const title = document.createElement("span");

    title.textContent = task.name;
    title.className = "task-title";
    if(level===0){if(!Number.isInteger(task.markerColor)||task.markerColor<0||task.markerColor>3){task.markerColor=Math.floor(Math.random()*4);saveData();} title.dataset.marker=task.markerColor;}

    if (checkbox.checked) {
        title.classList.add("task-done");
    }

    {
        title.onclick = () => {
            task.expanded = !task.expanded;
            update();
        };
    }

    row.appendChild(title);

    // アラームマーク
    if (task.startAlarm || task.endAlarm) {
        const bell = document.createElement("span");

        bell.textContent = "🔔";
        bell.className = "alarm-icon";
        bell.title = "アラーム設定あり";

        row.appendChild(bell);
    }

    // 進捗率
    if (level === 1) {
        const progress = document.createElement("span");

        progress.className = "task-progress";
        progress.textContent = getProgress([task]) + "%";

        row.appendChild(progress);
    }

    // 操作メニュー
    const menu = document.createElement("div");

    menu.className = "task-menu";
    menu.hidden = true;

    const editButton = makeButton("⋮", () => {
        const wasHidden = menu.hidden;

        document.querySelectorAll(".task-menu")
            .forEach(m => m.hidden = true);

        menu.hidden = !wasHidden;
    }, "menu-btn");
    editButton.setAttribute("aria-label", "編集メニュー");
    const expandButton = makeButton(task.expanded ? "⌃" : "⌄", () => { task.expanded = !task.expanded; update(); }, "toggle-btn");
    expandButton.setAttribute("aria-expanded", String(!!task.expanded));
    expandButton.setAttribute("aria-label", task.expanded ? "収納" : "展開");
    row.appendChild(expandButton);
    card.appendChild(row);
    if (task.expanded) { const actions = document.createElement("div"); actions.className = "task-detail-actions"; actions.appendChild(editButton); card.appendChild(actions); }
    if (level === 0 && task.expanded && scheduleOverlaps(projects).some(x => x.a.root === task || x.b.root === task)) {
        const note = document.createElement("small"); note.className = "overlap-card-note"; note.textContent = "◷ 作業時間の重なりがあります"; card.append(note);
    }

    // 開始・終了日時
    if (task.startDate || task.endDate) {
        const schedule = document.createElement("div");

        schedule.className = "task-schedule";

        if (isOverdue(task)) {
            schedule.classList.add("overdue");
        }

        if (task.startDate) {
            const start = document.createElement("div");

            start.textContent =
                formatDate(task.startDate) + " " + (task.startTime || "") + (level === 0 ? " 作成開始" : " 開始");

            schedule.appendChild(start);
        }

        if (task.endDate) {
            const end = document.createElement("div");

            end.textContent =
                (task.endDate === task.startDate ? "" : formatDate(task.endDate) + " ") + (task.endTime || "") + (level === 0 ? " 完成予定" : " 終了予定");

            schedule.appendChild(end);
        }

        if (isOverdue(task)) {
            const warning = document.createElement("div");

            warning.textContent = "⚠ 期限超過";
            schedule.appendChild(warning);
        }

        card.appendChild(schedule);
    }

    if (level === 0 && task.expanded && task.scheduleMode === "auto") {
        const notice = document.createElement("div"); notice.className = "reverse-notice";
        const plan = reversePlan(task);
        notice.textContent = plan ? `材料準備期限：${formatDate(toDateKey(plan.deadline))} ${clockKey(plan.deadline)} ／ 買い出し開始 ${formatDate(toDateKey(plan.shopping))} ${clockKey(plan.shopping)}` : "逆算するには各工程の所要時間を登録してください。";
        card.appendChild(notice);
    }
    if (level === 0 && task.expanded) {
        card.appendChild(makeButton(`材料を編集（${(task.materials || []).length}件）`, () => openMaterials(task), "material-edit"));
    }
    // メモ
    if (task.memo && task.expanded) {
        const memo = document.createElement("div");

        memo.className = "task-memo";
        memo.textContent = "メモ： " + task.memo;

        card.appendChild(memo);
    }

    // 子分類の追加
    function addChild() {
        openTaskDialog(
            null,
            level + 1,
            task.children,
            task,
            path
        );
    }

    if (level < 2) {
        menu.appendChild(makeButton(
            level === 0 ? "中分類を追加" : "小分類を追加",
            addChild
        ));
    }

    // タスク設定
    menu.appendChild(makeButton(
        "タスク設定・編集",
        () => openTaskDialog(
            task,
            level,
            parent,
            null,
            path
        )
    ));

    // 削除
    menu.appendChild(makeButton("削除", () => {
        if (!confirm(task.name + " を削除しますか？")) {
            return;
        }

        parent.splice(parent.indexOf(task), 1);
        update();
    }, "delete-btn"));

    card.appendChild(menu);

    // 完了件数
    if (level < 2) {
        const detail = document.createElement("div");

        detail.className = "task-count";
        detail.textContent =
            counts.done + " / " + counts.total + " 完了";

        card.appendChild(detail);
    }

    if (level === 0) {
        const progressLabel = document.createElement("div");
        progressLabel.className = "recipe-progress-label";
        progressLabel.textContent = "作業進捗　" + getProgress([task]) + "%";
        const bar = document.createElement("progress");
        bar.max = 100; bar.value = getProgress([task]);
        card.append(progressLabel, bar);
    }
    // 子分類の表示
    if (level < 2 && task.expanded) {
        const children = document.createElement("div");

        children.className = "task-children";

        task.children.forEach(child => {
            children.appendChild(
                renderTask(
                    child,
                    level + 1,
                    task.children,
                    path
                )
            );
        });

        children.appendChild(makeButton(
            level === 0
                ? "＋ 中分類を追加"
                : "＋ 小分類を追加",
            addChild,
            "add-child-btn"
        ));

        card.appendChild(children);
    }

    return card;
}

// ========================================
// 画面更新
// ========================================

function render() {
    const list = field("project-list");

    list.innerHTML = "";

    projects.forEach(project => {
        list.appendChild(
            renderTask(project, 0, projects)
        );
    });

    refreshShoppingSummary();
    refreshScheduleNotice();
    const progress = getProgress(projects);
    const counts = getCounts(projects);

    field("progress-text").textContent = progress + "%";
    field("progress-bar").value = progress;

    let detail = field("total-count");

    if (!detail) {
        detail = document.createElement("div");
        detail.id = "total-count";

        field("progress-bar").after(detail);
    }

    detail.textContent =
        counts.done + " / " + counts.total + " 項目完了";
}

function update() {
    projects.forEach(recalculateReverse);
    saveData();
    render();
}

// 初回表示
render();


// ========================================
// STEP 12：カレンダー機能
// ========================================

let currentPage = "home";

const today = new Date();

let calendarYear = today.getFullYear();
let calendarMonth = today.getMonth();
let selectedDate = toDateKey(today);

// 日付をYYYY-MM-DD形式に変換
function toDateKey(date) {
    const y = date.getFullYear();

    const m = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const d = String(
        date.getDate()
    ).padStart(2, "0");

    return `${y}-${m}-${d}`;
}

// 全分類のタスクを取得
function getAllCalendarTasks() {
    const result = [];

    function walk(tasks, level, parentPath) {
        tasks.forEach(task => {

            const path = parentPath
                ? parentPath + " ＞ " + task.name
                : task.name;

            result.push({
                task: task,
                level: level,
                parent: tasks,
                path: path,
                parentPath: parentPath
            });

            walk(
                task.children,
                level + 1,
                path
            );
        });
    }

    walk(projects, 0, "");

    return result;
}

// 指定日のタスクを取得
function getTasksForDate(date) {
    return getAllCalendarTasks()
        .filter(item => {

            const task = item.task;

            if (!task.startDate && !task.endDate) {
                return false;
            }

            const start =
                task.startDate || task.endDate;

            const end =
                task.endDate || task.startDate;

            return date >= start && date <= end;
        })
        .sort((a, b) => {

            const timeA =
                a.task.startDate === date
                    ? a.task.startTime || ""
                    : "";

            const timeB =
                b.task.startDate === date
                    ? b.task.startTime || ""
                    : "";

            return timeA.localeCompare(timeB);
        });
}

// ========================================
// 画面切り替え
// ========================================

const homePage = document.querySelector("main");

function showPage(page) {
    currentPage = page;
    document.body.dataset.page = page;

    homePage.hidden = page !== "home";
    field("archive-page").hidden = page !== "archive";
    field("settings-page").hidden = page !== "settings";

    field("calendar-page").hidden =
        page !== "calendar";

    document.querySelectorAll(".bottom-nav button")
        .forEach(button => {
            button.classList.remove("active");
        });

    field(page + "-btn").classList.add("active");

    if (page === "home") {
        render();
    }

    if (page === "calendar") {
        renderCalendar();
    }

    window.scrollTo(0, 0);
}

field("home-btn").onclick = () => {
    showPage("home");
};

field("calendar-btn").onclick = () => {
    showPage("calendar");
};

// ========================================
// 月の切り替え
// ========================================

function changeMonth(amount) {
    const date = new Date(
        calendarYear,
        calendarMonth + amount,
        1
    );

    calendarYear = date.getFullYear();
    calendarMonth = date.getMonth();
    selectedDate = toDateKey(date);

    renderCalendar();
}

field("prev-month").onclick = () => {
    changeMonth(-1);
};

field("next-month").onclick = () => {
    changeMonth(1);
};

field("today-btn").onclick = () => {
    const now = new Date();

    calendarYear = now.getFullYear();
    calendarMonth = now.getMonth();
    selectedDate = toDateKey(now);

    renderCalendar();
};

// ========================================
// カレンダーの表示
// ========================================

function renderCalendar() {
    const grid = field("calendar-grid");

    grid.innerHTML = "";

    field("calendar-month").textContent =
        calendarYear + "年 " +
        (calendarMonth + 1) + "月";

    const firstDay = new Date(
        calendarYear,
        calendarMonth,
        1
    ).getDay();

    const lastDay = new Date(
        calendarYear,
        calendarMonth + 1,
        0
    ).getDate();

    const todayKey = toDateKey(new Date());

    // 月初までの空白
    for (let i = 0; i < firstDay; i++) {
        grid.appendChild(
            document.createElement("div")
        );
    }

    // 日付の作成
    for (let day = 1; day <= lastDay; day++) {

        const date = new Date(
            calendarYear,
            calendarMonth,
            day
        );

        const key = toDateKey(date);

        const button = document.createElement("button");

        button.type = "button";
        button.className = "calendar-day";

        if (date.getDay() === 0) {
            button.classList.add("sunday");
        }

        if (date.getDay() === 6) {
            button.classList.add("saturday");
        }

        if (key === todayKey) {
            button.classList.add("today");
        }

        if (key === selectedDate) {
            button.classList.add("selected");
        }

        const number = document.createElement("span");

        number.textContent = day;
        button.appendChild(number);

        // タスクがある日のマーク
        if (getTasksForDate(key).length > 0) {

            const dot = document.createElement("span");

            dot.className = "calendar-dot";
            button.appendChild(dot);
        }

        button.onclick = () => {
            selectedDate = key;
            renderCalendar();
        };

        grid.appendChild(button);
    }

    renderDailyTasks();
}

// ========================================
// 日別スケジュール
// ========================================

function renderDailyTasks() {
    const list = field("daily-tasks");

    list.innerHTML = "";

    const items = getTasksForDate(selectedDate);

    field("selected-date").textContent =
        formatDate(selectedDate) + " の予定";

    field("daily-count").textContent =
        items.length + "件";

    // 予定がない場合
    if (items.length === 0) {
        const empty = document.createElement("div");

        empty.className = "empty-schedule";
        empty.textContent = "予定はありません";

        list.appendChild(empty);
        return;
    }

    items.forEach(item => {

        const task = item.task;

        const card = document.createElement("div");

        card.className = "daily-task";

        const counts = getCounts([task]);

        const done =
            counts.done === counts.total;

        if (done) {
            card.classList.add("is-done");
        }

        if (isOverdue(task)) {
            card.classList.add("is-overdue");
        }

        // 時刻表示
        const time = document.createElement("div");

        time.className = "daily-time";

        const start =
            task.startDate === selectedDate
                ? task.startTime
                : "";

        const end =
            task.endDate === selectedDate
                ? task.endTime
                : "";

        if (start && end) {
            time.textContent = start + " ～ " + end;
        } else if (start) {
            time.textContent = start + " 開始";
        } else if (end) {
            time.textContent = end + " 期限";
        } else {
            time.textContent = "時刻指定なし";
        }

        if (task.startAlarm || task.endAlarm) {
            time.textContent += "  🔔";
        }

        card.appendChild(time);

        // タスク名とチェック
        const row = document.createElement("div");

        row.className = "daily-title";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = done;

        checkbox.indeterminate =
            counts.done > 0 &&
            counts.done < counts.total;

        checkbox.onchange = () => {
            setDone(task, checkbox.checked);
            update();
        };

        const name = document.createElement("span");

        name.className = "daily-name";
        name.textContent = task.name;

        if (done) {
            name.classList.add("task-done");
        }

        const edit = makeButton("⋮", () => {
            openTaskDialog(
                task,
                item.level,
                item.parent,
                null,
                item.path
            );
        }, "daily-edit");

        row.append(checkbox, name, edit);

        card.appendChild(row);

        // 親分類の表示
        if (item.parentPath) {
            const path = document.createElement("div");

            path.className = "daily-path";
            path.textContent = item.parentPath;

            card.appendChild(path);
        }

        // メモ
        if (task.memo) {
            const memo = document.createElement("div");

            memo.className = "task-memo";
            memo.textContent = task.memo;

            card.appendChild(memo);
        }

        list.appendChild(card);
    });
}

// ========================================
// ホーム・カレンダーの同期
// ========================================

const originalUpdate = update;

update = function () {
    originalUpdate();

    if (currentPage === "calendar") {
        renderCalendar();
    }
};

// 初期画面
showPage("home");

// Service Workerの登録
if ("serviceWorker" in navigator &&
    location.protocol !== "file:") {

    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js")
            .then(() => {
                console.log("Service Worker 登録成功");
            })
            .catch(error => {
                console.error("Service Worker 登録失敗", error);
            });
    });

}// ========================================
// STEP 20：アラーム機能
// ========================================

let alarmAudioContext = null;
let alarmSoundTimer = null;
let alarmStopTimer = null;
let alarmEnabled = false;

const alarmHistory = new Set(
    JSON.parse(
        localStorage.getItem("cookAlarmHistory") || "[]"
    )
);

// ========================================
// アラーム操作ボタン
// ========================================

const alarmPanel = document.createElement("div");

alarmPanel.style.cssText = `
    max-width: 500px;
    margin: 12px auto;
    padding: 0 20px;
    box-sizing: border-box;
`;

const alarmEnableButton = document.createElement("button");

alarmEnableButton.textContent =
    "🔔 アラーム有効化・音テスト";

alarmEnableButton.style.cssText = `
    width: 100%;
    padding: 12px;
    background: #ff9f43;
    color: #121212;
    border: none;
    border-radius: 10px;
    font-size: 14px;
    font-weight: bold;
    cursor: pointer;
`;

const alarmMessage = document.createElement("div");

alarmMessage.style.cssText = `
    color: #ff9f43;
    text-align: center;
    font-size: 13px;
    padding: 10px;
`;

const alarmStopButton = document.createElement("button");

alarmStopButton.textContent = "アラーム停止";

alarmStopButton.style.cssText = `
    width: 100%;
    padding: 12px;
    background: #444;
    color: white;
    border: none;
    border-radius: 10px;
    font-weight: bold;
`;

alarmStopButton.hidden = true;

alarmPanel.append(
    alarmEnableButton,
    alarmMessage,
    alarmStopButton
);

field("alarm-settings").append(alarmPanel);
alarmPanel.style.padding = "0";

// ========================================
// アラーム音の有効化
// ========================================

async function enableAlarmAudio() {

    const AudioContextClass =
        window.AudioContext ||
        window.webkitAudioContext;

    if (!AudioContextClass) {
        alarmMessage.textContent =
            "音声再生に対応していません";
        return false;
    }

    try {

        if (!alarmAudioContext) {
            alarmAudioContext =
                new AudioContextClass();
        }

        await alarmAudioContext.resume();

        alarmEnabled =
            alarmAudioContext.state === "running";

        return alarmEnabled;

    } catch (error) {

        alarmMessage.textContent =
            "音声を有効化できませんでした";

        return false;
    }
}

// ========================================
// アラーム音の生成
// ========================================

function playAlarmBeep() {

    if (!alarmAudioContext) return;

    if (alarmAudioContext.state !== "running") {
        return;
    }

    const now = alarmAudioContext.currentTime;

    [0, 0.3, 0.6].forEach(offset => {

        const oscillator =
            alarmAudioContext.createOscillator();

        const gain =
            alarmAudioContext.createGain();

        oscillator.type = "sine";
        oscillator.frequency.value = 880;

        gain.gain.setValueAtTime(
            0.25,
            now + offset
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            now + offset + 0.2
        );

        oscillator.connect(gain);

        gain.connect(
            alarmAudioContext.destination
        );

        oscillator.start(now + offset);

        oscillator.stop(
            now + offset + 0.2
        );
    });
}

// ========================================
// アラーム開始
// ========================================

function startAlarmSound(message, test = false) {

    stopAlarmSound();

    alarmMessage.textContent = message;

    alarmStopButton.hidden = false;

    playAlarmBeep();

    alarmSoundTimer = setInterval(
        playAlarmBeep,
        1500
    );

    alarmStopTimer = setTimeout(
        stopAlarmSound,
        test ? 5000 : 60000
    );
}

// ========================================
// アラーム停止
// ========================================

function stopAlarmSound() {

    clearInterval(alarmSoundTimer);
    clearTimeout(alarmStopTimer);

    alarmSoundTimer = null;
    alarmStopTimer = null;

    alarmStopButton.hidden = true;

    alarmMessage.textContent = alarmEnabled
        ? "アラーム監視中"
        : "アラーム未有効化";
}

alarmStopButton.onclick = stopAlarmSound;

// ========================================
// テストボタン
// ========================================

alarmEnableButton.onclick = async () => {

    const success = await enableAlarmAudio();

    if (!success) return;

    alarmEnableButton.textContent =
        "🔔 アラーム有効・音テスト";

    startAlarmSound(
        "アラーム音のテスト中",
        true
    );

};

// ========================================
// アラーム日時の計算
// ========================================

function getAlarmTime(date, time, before) {

    if (!date || !time) return null;

    const target = new Date(
        date + "T" + time
    ).getTime();

    if (!Number.isFinite(target)) return null;

    return target -
        Number(before || 0) * 60000;
}

// ========================================
// アラームの監視
// ========================================

function checkTaskAlarms() {

    if (!alarmEnabled) return;

    if (alarmAudioContext.state !== "running") {
        return;
    }

    const now = Date.now();

    const messages = [];

    function walk(tasks, path = "", level = 0) {

        tasks.forEach((task, index) => {

            const taskPath =
                path + "/" + index + ":" + task.name;

            const completed =
                getTasks(task).every(t => t.done);

            if (!completed && level > 0) {

                if (task.startAlarm) {

                    checkSingleAlarm(
                        task,
                        taskPath,
                        "開始",
                        task.startDate,
                        task.startTime
                    );
                }

                if (task.endAlarm) {

                    checkSingleAlarm(
                        task,
                        taskPath,
                        "終了",
                        task.endDate,
                        task.endTime
                    );
                }
            }

            walk(
                task.children || [],
                taskPath,
                level + 1
            );
        });
    }

    function checkSingleAlarm(
        task,
        path,
        type,
        date,
        time
    ) {

        const target = getAlarmTime(
            date,
            time,
            task.alarmBefore
        );

        if (target === null) return;

        const key =
            path + "|" + type + "|" + target;

        if (alarmHistory.has(key)) return;

        if (
            now >= target &&
            now < target + 60000
        ) {

            alarmHistory.add(key);

            messages.push(
                task.name + "：" + type +
                (
                    Number(task.alarmBefore) > 0
                    ? "まであと" +
                      task.alarmBefore + "分"
                    : "時刻です"
                )
            );
        }
    }

    walk(projects);

    if (messages.length > 0) {

        localStorage.setItem(
            "cookAlarmHistory",
            JSON.stringify(
                Array.from(alarmHistory)
            )
        );

        startAlarmSound(
            messages.join(" ／ ")
        );

        render();
    }
}

// 1秒ごとにアラームを確認

setInterval(checkTaskAlarms, 1000);

// 画面復帰時にも確認

document.addEventListener(
    "visibilitychange",
    () => {
        if (!document.hidden) {

            if (
                alarmEnabled &&
                alarmAudioContext.state !== "running"
            ) {
                alarmEnabled = false;

                alarmEnableButton.textContent =
                    "🔔 アラームを再有効化";

                alarmMessage.textContent =
                    "ボタンを押して再有効化してください";
            }

            checkTaskAlarms();
        }
    }
);
// ========================================
// STEP 21：バックグラウンド通知
// ========================================

const PUSH_API =
    "https://cook-to-do-notify.tran0427-k.workers.dev";

const pushButton = document.createElement("button");

pushButton.textContent = "📱 バックグラウンド通知を有効化";

pushButton.style.cssText = `
    width: 100%;
    padding: 12px;
    margin-top: 8px;
    background: #3498db;
    color: white;
    border: none;
    border-radius: 10px;
    font-size: 14px;
    font-weight: bold;
    cursor: pointer;
`;

alarmPanel.appendChild(pushButton);

pushButton.onclick = async () => {

    if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
    ) {
        alert("この環境はプッシュ通知に対応していません。");
        return;
    }

    if (location.protocol !== "https:") {
        alert("GitHub Pages上で設定してください。");
        return;
    }

    try {

        const permission =
            await Notification.requestPermission();

        if (permission !== "granted") {
            alert("通知の許可が必要です。");
            return;
        }

        const response = await fetch(
            PUSH_API + "/public-key"
        );

        if (!response.ok) {
            throw new Error("公開鍵取得失敗");
        }

        const data = await response.json();

        const registration =
            await navigator.serviceWorker.ready;

        let subscription =
            await registration.pushManager.getSubscription();

        if (!subscription) {

            subscription =
                await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey:
                        urlBase64ToUint8Array(data.publicKey)
                });
        }

        pushButton.textContent = "📱 通知購読済み";

        alarmMessage.textContent =
            "端末の通知購読が完了しました。";

    } catch (error) {

        console.error(error);

        alert("通知設定に失敗しました：" + error.message);

    }
};

// 公開鍵の形式変換
function urlBase64ToUint8Array(base64String) {

    const padding =
        "=".repeat((4 - base64String.length % 4) % 4);

    const base64 = (base64String + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const rawData = window.atob(base64);

    return Uint8Array.from(
        rawData,
        char => char.charCodeAt(0)
    );
}
// Ver.2.0 themes and navigation
field("archive-btn").onclick = () => showPage("archive");
field("settings-btn").onclick = () => showPage("settings");
field("alarm-shortcut").onclick = () => showPage("settings");
const themesV2 = ["dark", "light", "note"];
function applyThemeV2(value) {
    if (!themesV2.includes(value)) value = "dark";
    document.documentElement.dataset.theme = value;
    localStorage.setItem("cookThemeV2", value);
    field("theme-switch").textContent = {dark:"☾",light:"☀",note:"✎"}[value];
    document.querySelectorAll("[data-theme-choice]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === value)));
    document.querySelector('meta[name="theme-color"]').content = value === "dark" ? "#101113" : value === "light" ? "#efeeec" : "#f5efdf";
}
field("theme-switch").onclick = () => applyThemeV2(themesV2[(themesV2.indexOf(document.documentElement.dataset.theme)+1)%3]);
document.querySelectorAll("[data-theme-choice]").forEach(b => b.onclick = () => applyThemeV2(b.dataset.themeChoice));
applyThemeV2(localStorage.getItem("cookThemeV2") || "dark");
// Keep alarm stop reachable from every screen.
const alarmObserverV2 = new MutationObserver(() => {
    if (!alarmStopButton.hidden) showPage("settings");
});
alarmObserverV2.observe(alarmStopButton,{attributes:true,attributeFilter:["hidden"]});
async function refreshPushStatus() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        pushButton.textContent = Notification.permission === "granted" && subscription ? "📱 通知購読済み" : "📱 バックグラウンド通知を有効化";
    } catch (error) { console.error("通知状態確認失敗", error); }
}
window.addEventListener("load", refreshPushStatus);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshPushStatus(); });

function containsTask(root, task) { return !!task && (root === task || root.children.some(c => containsTask(c, task))); }
function existingDuration(t) {
    if (!t.startDate || !t.startTime || !t.endDate || !t.endTime) return null;
    const n = (new Date(t.endDate+"T"+t.endTime)-new Date(t.startDate+"T"+t.startTime))/60000;
    return Number.isInteger(n) && n>0 ? n : null;
}
function durationOf(t) {
    if (t.children.length) { const ds=t.children.map(durationOf); return ds.every(n=>n>0)?ds.reduce((a,b)=>a+b,0):null; }
    return Number.isInteger(t.durationMinutes)&&t.durationMinutes>0?t.durationMinutes:existingDuration(t);
}
function clockKey(d) { return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"); }
function reversePlan(t) {
    if (!t.endDate || !t.endTime || !t.children.length) return null;
    const n=durationOf(t), end=new Date(t.endDate+"T"+t.endTime);
    if (!n || !Number.isFinite(+end)) return null;
    const start=new Date(+end-n*60000), deadline=new Date(+start-(t.bufferMinutes||0)*60000), shopping=new Date(+deadline-(t.shoppingMinutes||0)*60000);
    return {start,end,deadline,shopping};
}
function recalculateReverse(t) {
    if(t.scheduleMode!=="auto") return;
    // Preserve durations inferred from previously manually scheduled leaves before moving dates.
    function preserve(x){if(x.children.length)x.children.forEach(preserve);else if(!x.durationMinutes)x.durationMinutes=existingDuration(x);}
    t.children.forEach(preserve);
    const plan=reversePlan(t);
    function clear(x){x.startDate=x.startTime=x.endDate=x.endTime="";x.children.forEach(clear);}
    if(!plan){t.startDate=t.startTime="";t.children.forEach(clear);return;}
    function assign(x,start,end){x.startDate=toDateKey(start);x.startTime=clockKey(start);x.endDate=toDateKey(end);x.endTime=clockKey(end);let cursor=+start;for(const c of x.children){const next=cursor+durationOf(c)*60000;assign(c,new Date(cursor),new Date(next));cursor=next;}}
    assign(t,plan.start,plan.end);
}
function configureReverseForm(level,root,data){
    const autoRoot=level===0&&field("schedule-mode").value==="auto", autoChild=level>0&&root?.scheduleMode==="auto";
    field("reverse-options").hidden=!autoRoot;
    field("reverse-child").hidden=!autoChild;
    field("duration-minutes").disabled=!!(autoChild&&data.children.length);
    if(autoChild&&data.children.length)field("duration-minutes").value=durationOf(data)??"";
    field("start-section").hidden=autoRoot;
    field("end-section").hidden=false;
    for(const id of ["start-date","start-time","end-date","end-time"]){field(id).disabled=!!autoChild;field(id).hidden=!!autoChild;document.querySelector(`label[for="${id}"]`).hidden=!!autoChild;}
    field("start-date").disabled=field("start-time").disabled=!!(autoRoot||autoChild);
}
field("schedule-mode").onchange=()=>configureReverseForm(0,editingTask,editingTask||createTask(""));

// STEP 23: recipe materials and consolidated shopping list.
function materialKey(v){return String(v||'').normalize('NFKC').trim().toLowerCase();}
function materialParts(m){
    if ('count' in m || 'grams' in m) return {count:m.count??null,grams:m.grams??null,legacy:m.legacy||''};
    const u=materialKey(m.unit), q=Number(m.quantity);
    if(u==='個')return {count:q,grams:null,legacy:''};
    if(u==='g')return {count:null,grams:q,legacy:''};
    if(q===1 && /^\d+(?:\.\d+)?g$/.test(u))return {count:null,grams:Number(u.slice(0,-1)),legacy:''};
    return {count:null,grams:null,legacy:String(m.quantity??'')+' '+String(m.unit??'')};
}
function shoppingGroups(){
    const groups=new Map();
    for(const task of projects){
        if(getCounts([task]).done===getCounts([task]).total)continue;
        for(const m of task.materials||[]){
            const key=materialKey(m.name), p=materialParts(m);
            if(!groups.has(key))groups.set(key,{name:m.name,items:[],count:null,grams:null,legacy:[]});
            const g=groups.get(key);g.items.push({m,task});
            for(const k of ['count','grams'])if(p[k]!==null)g[k]=(g[k]??0)+Number(p[k]);
            if(p.legacy)g.legacy.push(p.legacy);
        }
    }return [...groups.values()];
}
function materialHistory(){
    try{return JSON.parse(localStorage.getItem('cookMaterialHistory')||'[]').filter(x=>x.name&&Date.now()-x.last<180*86400000).sort((a,b)=>b.last-a.last).slice(0,200);}catch{return [];}
}
function rememberMaterials(names){
    const h=materialHistory(), now=Date.now();
    for(const name of new Set(names)){const old=h.find(x=>materialKey(x.name)===materialKey(name));if(old){old.last=now;old.uses++;}else h.push({name,last:now,uses:1});}
    localStorage.setItem('cookMaterialHistory',JSON.stringify(h.sort((a,b)=>b.last-a.last).slice(0,200)));
}
function materialSearch(v){return materialKey(v).replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/玉ねぎ|玉葱/g,'たまねぎ');}
function refreshShoppingSummary() {
    const groups=shoppingGroups();
    refreshNextTask();
    field('shopping-summary').textContent=`${groups.length}種類 ／ ${groups.filter(g=>g.items.every(x=>x.m.bought)).length}種類 購入済み`;
}
function openMaterials(task){
    const dialog=field('materials-dialog'),rows=field('materials-rows');
    rows.replaceChildren();field('materials-title').textContent=task.name+' の材料';
    let active=null;
    const favorites=field('material-favorites');favorites.replaceChildren();
    function add(m={name:'',count:null,grams:null,bought:false}){
        const p=materialParts(m), row=document.createElement('div');row.className='material-row';
        const name=document.createElement('input');name.placeholder='材料名';name.value=m.name;name.setAttribute('aria-label','材料名');name.autocomplete='off';
        const wrap=document.createElement('div');wrap.className='material-name-wrap';const suggestions=document.createElement('div');suggestions.className='material-suggestions';suggestions.hidden=true;wrap.append(name,suggestions);
        function choose(v){name.value=v;suggestions.hidden=true;active=name;}
        function suggest(){active=name;rows.querySelectorAll('.material-suggestions').forEach(x=>x.hidden=true);suggestions.replaceChildren();const q=materialSearch(name.value);for(const h of materialHistory().filter(x=>!q||materialSearch(x.name).includes(q)).slice(0,6)){const btn=makeButton(h.name,()=>choose(h.name));btn.onpointerdown=e=>e.preventDefault();suggestions.append(btn);}suggestions.hidden=!suggestions.children.length;}
        name.addEventListener('focus',suggest);name.addEventListener('input',suggest);name.addEventListener('blur',()=>setTimeout(()=>suggestions.hidden=true,180));
        function amount(k,unit){const w=document.createElement('div');w.className='material-amount';const input=document.createElement('input');input.type='number';input.min='0.000001';input.step='any';input.inputMode='decimal';input.value=p[k]??'';input.setAttribute('aria-label',unit==='個'?'個数':'重量（g）');const label=document.createElement('span');label.textContent=unit;w.append(input,label);return [w,input];}
        const [cw,c]=amount('count','個'),[gw,g]=amount('grams','g');
        const remove=makeButton('',()=>{if(active===name)active=null;row.remove();},'material-remove');remove.setAttribute('aria-label','材料を削除');remove.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>';
        row.append(wrap,cw,gw,remove);
        if(p.legacy){const note=document.createElement('small');note.className='material-legacy';note.textContent='旧数量：'+p.legacy+'（必要に応じて修正）';row.append(note);}
        row.readMaterial=()=>{const count=c.value===''?null:Number(c.value),grams=g.value===''?null:Number(g.value),legacy=count===null&&grams===null?p.legacy:'';return {name:name.value.trim(),count,grams,legacy,bought:!!m.bought&&name.value.trim()===m.name&&count===p.count&&grams===p.grams&&legacy===p.legacy};};
        rows.append(row);return name;
    }
    (task.materials||[]).forEach(add);if(!rows.children.length)add();
    for(const h of materialHistory().sort((a,b)=>b.uses-a.uses||b.last-a.last).slice(0,8)){favorites.append(makeButton(h.name,()=>{const target=active&&active.isConnected&&!active.value.trim()?active:[...rows.querySelectorAll('.material-name-wrap input')].find(x=>!x.value.trim())||add();target.value=h.name;active=target;rows.querySelectorAll('.material-suggestions').forEach(x=>x.hidden=true);},'material-chip'));}
    favorites.hidden=!favorites.children.length;
    field('material-add').onclick=()=>add().focus();field('material-cancel').onclick=()=>dialog.close();
    field('materials-form').onsubmit=e=>{e.preventDefault();const data=[...rows.children].map(r=>r.readMaterial()).filter(m=>m.name||m.count!==null||m.grams!==null||m.legacy);if(data.some(m=>!m.name||[m.count,m.grams].some(v=>v!==null&&(!Number.isFinite(v)||v<=0)))){alert('材料名と数量を確認してください。');return;}rememberMaterials(data.map(m=>m.name));task.materials=data;dialog.close();update();};
    dialog.showModal();
}
function renderShopping() {
    const groups=shoppingGroups(), rows=field('shopping-rows'); rows.replaceChildren();
    const done=groups.filter(g=>g.items.every(x=>x.m.bought)).length;
    field('shopping-count').textContent=`買い出し進捗 ${done} / ${groups.length} 種類`;
    field('shopping-progress').value=groups.length?100*done/groups.length:0;
    const deadlines=groups.flatMap(g=>g.items.filter(x=>!x.m.bought).map(x=>x.task)).map(t=>t.scheduleMode==='auto'?reversePlan(t)?.deadline:null).filter(Boolean).sort((a,b)=>a-b);
    field('shopping-deadline').textContent=deadlines.length?`材料準備期限：${formatDate(toDateKey(deadlines[0]))} ${clockKey(deadlines[0])}（最も早い未購入材料の期限）`:'材料準備期限：設定なし／購入完了';
    if(!groups.length)rows.textContent='料理のカードを展開して材料を登録してください。';
    for(const g of groups){
        const label=document.createElement('label');label.className='shopping-row';
        const check=document.createElement('input');check.type='checkbox';check.checked=g.items.every(x=>x.m.bought);check.indeterminate=!check.checked&&g.items.some(x=>x.m.bought);
        const info=document.createElement('span');info.textContent=g.name+'　'+([g.count===null?'':Number(g.count.toPrecision(12)).toLocaleString('ja-JP')+' 個',g.grams===null?'':Number(g.grams.toPrecision(12)).toLocaleString('ja-JP')+' g',...g.legacy].filter(Boolean).join(' ／ ')||'数量未入力');
        const detail=document.createElement('small');detail.textContent=[...new Set(g.items.map(x=>x.task.name))].join('・');info.append(detail);
        check.onchange=()=>{g.items.forEach(x=>x.m.bought=check.checked);saveData();refreshShoppingSummary();renderShopping();};
        label.append(check,info);rows.append(label);
    }
}
field('shopping-open').onclick=()=>{renderShopping();field('shopping-dialog').showModal();};
field('shopping-close').onclick=()=>field('shopping-dialog').close();

if(!localStorage.getItem('cookMaterialHistoryInitialized')){rememberMaterials(projects.flatMap(t=>(t.materials||[]).map(m=>m.name)).filter(Boolean));localStorage.setItem('cookMaterialHistoryInitialized','1');}
field('material-history-clear').onclick=()=>{if(confirm('材料名の入力履歴を削除しますか？')){localStorage.removeItem('cookMaterialHistory');alert('入力履歴を削除しました。');}};

// STEP 24: next actionable scheduled task.
function taskIndexPath(target) {
    function walk(list, prefix) {
        for(let i=0;i<list.length;i++) {
            const path=[...prefix,i];
            if(list[i]===target)return path;
            const found=walk(list[i].children,path);if(found)return found;
        }
        return null;
    }
    return walk(projects,[]);
}
function nextTaskCandidates(list) {
    const candidates=[];
    function walk(task,root,parents){
        if(getTasks(task).every(t=>t.done))return;
        if(task.children.length){
            task.children.forEach(c=>walk(c,root,[...parents,task]));
            return;
        }
        const at=task.startDate&&task.startTime?+new Date(task.startDate+'T'+task.startTime):NaN;
        if(Number.isFinite(at))candidates.push({at,task,root,parents,kind:'work'});
    }
    for(const root of list){
        if(getTasks(root).every(t=>t.done))continue;
        const plan=root.scheduleMode==='auto'?reversePlan(root):null;
        if(plan&&(root.materials||[]).some(m=>!m.bought))candidates.push({at:+plan.shopping,deadline:plan.deadline,root,task:root,parents:[],kind:'shopping'});
        walk(root,root,[]);
    }
    return candidates.sort((a,b)=>a.at-b.at);
}
function refreshNextTask(){
    const button=field('next-task');if(!button)return;
    const next=nextTaskCandidates(projects)[0];
    button.disabled=!next;
    button.classList.toggle('next-overdue',!!next&&next.at<Date.now());
    field('next-time').textContent=next?formatDate(toDateKey(new Date(next.at)))+' '+clockKey(new Date(next.at)):'';
    field('next-name').textContent=next?(next.kind==='shopping'?next.root.name+'の買い出し':[...next.parents,next.task].map(t=>t.name).join(' ＞ ')):'予定された未完了作業はありません';
    const warning=next&&next.at<Date.now()?'⚠ 開始予定時刻を過ぎています。 ':'';
    field('next-detail').textContent=next?warning+(next.kind==='shopping'?formatDate(toDateKey(next.deadline))+' '+clockKey(next.deadline)+'までに材料をそろえてください。':'押すと該当する作業を表示します。'):'日時を設定するとここに表示されます。';
    button.onclick=next?()=>{
        if(next.kind==='shopping'){field('shopping-open').click();return;}
        next.parents.forEach(t=>t.expanded=true);
        next.root.expanded=true;
        if(next.task.children.length)next.task.expanded=true;
        showPage('home');
        const path=JSON.stringify(taskIndexPath(next.task));
        const card=[...document.querySelectorAll('#project-list .task-card')].find(el=>el.dataset.taskPath===path);
        if(card){card.scrollIntoView({block:'center',behavior:'smooth'});card.classList.add('next-highlight');setTimeout(()=>card.classList.remove('next-highlight'),1800);}
    }:null;
}
refreshNextTask();
setInterval(refreshNextTask,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshNextTask();});

// STEP 25: gentle schedule overlap notices. Compare leaf work only.
function scheduleOverlaps(list) {
    const work=[];
    function walk(task,root,path,parallel=false) {
        if (parallel || task.parallelAllowed) return;
        if(task.children.length){task.children.forEach(c=>walk(c,root,[...path,c.name]));return;}
        if(task.done || !task.startDate || !task.startTime || !task.endDate || !task.endTime)return;
        const start=+new Date(task.startDate+'T'+task.startTime), end=+new Date(task.endDate+'T'+task.endTime);
        if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)work.push({root,task,path:path.join(' ＞ '),start,end});
    }
    list.forEach(root=>walk(root,root,[root.name]));
    work.sort((a,b)=>a.start-b.start);
    const result=[];
    for(let i=0;i<work.length;i++)for(let j=i+1;j<work.length&&work[j].start<work[i].end;j++){
        const a=work[i],b=work[j],start=Math.max(a.start,b.start),end=Math.min(a.end,b.end);
        if(end>start)result.push({a,b,start,end});
    }
    return result;
}
function refreshScheduleNotice(){
    const panel=field('schedule-notice');if(!panel)return;
    const conflicts=scheduleOverlaps(projects);field("overlap-open").hidden=!conflicts.length;field("overlap-summary").textContent=`時間の重なり ${conflicts.length}件`;if(!conflicts.length&&panel.open)panel.close();
    const rows=field('schedule-overlap-rows');rows.replaceChildren();
    for(const x of conflicts){
        const row=document.createElement('div');row.className='overlap-item';
        const time=document.createElement('strong');const a=new Date(x.start),b=new Date(x.end);
        time.textContent=formatDate(toDateKey(a))+' '+clockKey(a)+' ～ '+(toDateKey(a)===toDateKey(b)?'':formatDate(toDateKey(b))+' ')+clockKey(b)+'（'+Math.round((x.end-x.start)/60000)+'分）';
        const names=document.createElement('div');names.textContent=x.a.path+' ／ '+x.b.path;row.append(time,names);rows.append(row);
    }
}
field("overlap-open").onclick=()=>field("schedule-notice").showModal();
field("overlap-close").onclick=()=>field("schedule-notice").close();
refreshScheduleNotice();

// STEP 26: recipe library. Completed projects and history share one persistent store.
const archiveKey='cookRecipeArchiveV1';
let archiveRecords=JSON.parse(localStorage.getItem(archiveKey)||'[]');
const archiveExpanded=new Set();
const archiveClone=x=>JSON.parse(JSON.stringify(x));
const archiveNorm=x=>String(x||'').normalize('NFKC').trim().toLowerCase();
function archiveEl(tag,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;}
function archiveSave(){localStorage.setItem(archiveKey,JSON.stringify(archiveRecords));}
function archiveId(){return crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random();}
function archivePhoto(record){const img=archiveEl('img',undefined,'archive-photo');img.alt=record.task.name; if(record.photo){img.src=record.photo;}else{const n=record.task.name;if(/カレー/.test(n)){img.src='./curry.webp';return img;}if(/スペアリブ/.test(n)){img.src='./ribs.webp';return img;}const emoji=/カレー/.test(n)?'🍛':/スペアリブ|肉/.test(n)?'🍖':'🍲';img.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#e9d9bc"/><circle cx="50" cy="50" r="39" fill="#faf5e9"/><text x="50" y="67" text-anchor="middle" font-size="49">${emoji}</text></svg>`);}return img;}
function archiveCompress(file){return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{try{const c=document.createElement('canvas'),scale=Math.min(1,480/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.72));}catch(e){reject(e);}finally{URL.revokeObjectURL(url);}};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('画像を読み込めません'));};img.src=url;});}
function archiveRecordDialog(task,record=null){
 const d=archiveEl('dialog',undefined,'shopping-dialog archive-dialog');document.body.append(d);let photo=record?.photo||'',rating=record?.rating||0,busy=false;
 const heading=archiveEl('h2',record?'調理記録を編集':'料理完成！');const name=archiveEl('strong',task.name);const recipe=archiveEl('input');recipe.value=record?.recipe||task.recipeName||'基本レシピ';recipe.placeholder='レシピ名';
 const preview=archivePhoto({task,photo});const file=archiveEl('input');file.type='file';file.accept='image/*';const remove=makeButton('写真を削除',()=>{photo='';preview.src=archivePhoto({task}).src;file.value='';});
 const stars=archiveEl('div',undefined,'archive-stars');function drawStars(){stars.replaceChildren();for(let i=1;i<=5;i++)stars.append(makeButton(i<=rating?'★':'☆',()=>{rating=rating===i?0:i;drawStars();}));}drawStars();
 const memo=archiveEl('textarea');memo.value=record?.memo||'';memo.placeholder='感想・次回へのメモ（任意）';
 const save=makeButton('書庫に保存',()=>{if(busy)return;const r={id:record?.id||archiveId(),task:archiveClone(task),recipe:recipe.value.trim()||'基本レシピ',date:record?.date||new Date().toISOString(),rating,photo,memo:memo.value};const old=archiveRecords.slice();if(record)archiveRecords=archiveRecords.map(x=>x.id===record.id?r:x);else archiveRecords.push(r);try{archiveSave();}catch(e){archiveRecords=old;alert('保存容量が不足しています。写真を削除して再度お試しください。');return;}if(!record){const idx=projects.indexOf(task);if(idx>=0)projects.splice(idx,1);update();}d.close();renderArchive();});
 file.onchange=async()=>{if(!file.files[0])return;busy=true;save.disabled=true;try{photo=await archiveCompress(file.files[0]);preview.src=photo;}catch(e){alert('写真を読み込めませんでした。JPEGまたはPNGをお試しください。');}finally{busy=false;save.disabled=false;}};
 d.append(heading,name,archiveEl('label','レシピ名'),recipe,archiveEl('label','完成写真（任意）'),preview,file,remove,archiveEl('label','自己評価（任意）'),stars,archiveEl('label','感想（任意）'),memo,save,makeButton('キャンセル',()=>d.close()));d.addEventListener('close',()=>d.remove());d.showModal();
}
function archiveReuse(r){const d=archiveEl('dialog',undefined,'shopping-dialog archive-dialog');document.body.append(d);const date=archiveEl('input');date.type='date';date.value=toDateKey(new Date());const time=archiveEl('input');time.type='time';time.value='17:00';d.append(archiveEl('h2','もう一度作る'),archiveEl('p',r.task.name+' ／ '+r.recipe),archiveEl('label','完成予定日'),date,archiveEl('label','完成予定時刻'),time,makeButton('ホームに追加',()=>{if(!date.value||!time.value)return;const t=archiveClone(r.task),oldEnd=+new Date(t.endDate+'T'+t.endTime),newEnd=+new Date(date.value+'T'+time.value);function reset(x){x.done=false;x.expanded=false;(x.materials||[]).forEach(m=>m.bought=false);for(const k of ['start','end']){const old=+new Date(x[k+'Date']+'T'+x[k+'Time']);if(Number.isFinite(old)&&Number.isFinite(oldEnd)){const v=new Date(old+newEnd-oldEnd);x[k+'Date']=toDateKey(v);x[k+'Time']=clockKey(v);}else{x[k+'Date']='';x[k+'Time']='';}}x.children.forEach(reset);}reset(t);t.endDate=date.value;t.endTime=time.value;t.recipeName=r.recipe;projects.push(t);update();d.close();showPage('home');}),makeButton('キャンセル',()=>d.close()));d.addEventListener('close',()=>d.remove());d.showModal();}
function renderArchive(){const list=field('archive-list');if(!list)return;list.replaceChildren();const q=archiveNorm(field('archive-search').value),sort=field('archive-sort').value;const groups=new Map();for(const r of archiveRecords){const k=archiveNorm(r.task.name);if(!groups.has(k))groups.set(k,new Map());const recipes=groups.get(k),rk=archiveNorm(r.recipe);if(!recipes.has(rk))recipes.set(rk,[]);recipes.get(rk).push(r);}
 field('archive-stats').textContent=`料理 ${groups.size}種類 ／ レシピ ${[...groups.values()].reduce((n,g)=>n+g.size,0)}件 ／ 調理実績 ${archiveRecords.length}回`;
 const avg=rs=>{const rated=rs.filter(r=>r.rating);return rated.length?rated.reduce((n,r)=>n+r.rating,0)/rated.length:0;};const latest=rs=>Math.max(...rs.map(r=>Date.parse(r.date)));const cmp=(a,b)=>sort==='count'?b.length-a.length:sort==='rating'?avg(b)-avg(a):latest(b)-latest(a);
 for(const [key,recipes] of [...groups].sort((a,b)=>cmp([...a[1].values()].flat(),[...b[1].values()].flat()))){const all=[...recipes.values()].flat().sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));if(q&&!key.includes(q)&&![...recipes.keys()].some(k=>k.includes(q)))continue;const group=archiveEl('details',undefined,'archive-group');group.open=archiveExpanded.has(key)||!!q;group.ontoggle=()=>{if(group.open)archiveExpanded.add(key);else archiveExpanded.delete(key);};const head=archiveEl('summary');head.append(archivePhoto(all.find(r=>r.photo)||all[0]),archiveEl('span',all[0].task.name,'archive-dish-name'));group.append(head);
 for(const [rk,rs] of [...recipes].sort((a,b)=>cmp(a[1],b[1]))){if(q&&!key.includes(q)&&!rk.includes(q))continue;rs.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));const r=rs[0],card=archiveEl('div',undefined,'archive-recipe'),row=archiveEl('div',undefined,'archive-row'),info=archiveEl('div');info.append(archiveEl('strong',r.recipe),archiveEl('small',`${avg(rs)?'★ '+avg(rs).toFixed(1):'評価なし'}`),archiveEl('small','最終：'+toDateKey(new Date(r.date))));const actions=archiveEl('div',undefined,'archive-actions');actions.append(archiveEl('span',rs.length+'回','archive-count'),makeButton('もう一度作る',()=>archiveReuse(r)));row.append(archivePhoto(rs.find(x=>x.photo)||r),info,actions);card.append(row);const detail=archiveEl('details');detail.append(archiveEl('summary','材料・工程・調理履歴'));for(const m of r.task.materials||[]){const p=materialParts(m);detail.append(archiveEl('p',m.name+' '+[p.count==null?'':p.count+'個',p.grams==null?'':p.grams+'g',p.legacy].filter(Boolean).join(' ／ ')));}function steps(t,depth){for(const c of t.children){detail.append(archiveEl('p','　'.repeat(depth)+c.name+' '+(durationOf(c)||'')+(durationOf(c)?'分':'')+(c.memo?' ／ '+c.memo:'')));steps(c,depth+1);}}steps(r.task,0);if(r.task.memo)detail.append(archiveEl('p',r.task.memo));for(const h of rs){const line=archiveEl('div',undefined,'archive-history');line.append(archiveEl('strong',toDateKey(new Date(h.date))+'　'+(h.rating?'★'.repeat(h.rating):'評価なし')),archiveEl('p',h.memo||'感想なし'));if(h.photo)line.append(archivePhoto(h));line.append(makeButton('編集',()=>archiveRecordDialog(h.task,h)),makeButton('ホームに戻す',()=>{if(!confirm('この記録をホームに戻しますか？'))return;const t=archiveClone(h.task);setDone(t,false);t.expanded=false;t.recipeName=h.recipe;projects.push(t);archiveRecords=archiveRecords.filter(x=>x.id!==h.id);archiveSave();update();renderArchive();}),makeButton('削除',()=>{if(confirm('この調理記録を削除しますか？')){archiveRecords=archiveRecords.filter(x=>x.id!==h.id);archiveSave();renderArchive();}}));detail.append(line);}card.append(detail);group.append(card);}list.append(group);}
 if(!list.children.length)list.append(archiveEl('p','保存された料理がありません。','empty-schedule'));
}
field('archive-search').oninput=renderArchive;field('archive-sort').onchange=renderArchive;field('archive-btn').onclick=()=>{archiveExpanded.clear();showPage('archive');renderArchive();};
const archivePreviousUpdate=update;update=function(){archivePreviousUpdate();const completed=projects.find(t=>getTasks(t).every(x=>x.done));if(completed&&!document.querySelector('.archive-dialog[open]'))archiveRecordDialog(completed);};

// Recipe import: public Recipe JSON-LD, or pasted recipe text. No external paid API.
function recipeNumber(s){const a=s.split(/\s*(?:と|\+)\s*|\s+(?=\d+\/)/);return a.reduce((sum,x)=>{const f=x.split('/').map(Number);return sum+(f.length===2?f[0]/f[1]:f[0]);},0);}
const recipeNumPattern=String.raw`\d+(?:\.\d+)?(?:\s*(?:と|\+)\s*\d+\/\d+|\s+\d+\/\d+|\/\d+)?`;
function recipeNormalize(s){return String(s).replace(/[½¼¾⅓⅔⅛⅜⅝⅞]/g,x=>({'½':'1/2','¼':'1/4','¾':'3/4','⅓':'1/3','⅔':'2/3','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'}[x])).normalize('NFKC').replace(/⁄/g,'/').trim();}
function recipeAmount(s){const raw=String(s).trim(),norm=recipeNormalize(raw);const m=norm.match(new RegExp('^(大さじ|小さじ|大|中|小)?\\s*('+recipeNumPattern+')\\s*(.*)$'));if(!m)return {n:null,u:'',raw};const n=recipeNumber(m[2]);return {n:Number.isFinite(n)?n:null,u:(m[1]||'')+m[3],raw};}
function recipeScale(raw,r){if(!Number.isFinite(r)||r<=0||r===1)return raw;const s=recipeNormalize(raw);const unit=String.raw`(?:kg|mg|g|cc|ml|l|切れ|切|個|本|枚|袋|片|株|束|杯|缶|合|玉|丁|房|粒|人分|カップ|パック|尾|滴|つ|かけ|cm)`;const range=String.raw`(?:\s*[~〜～–−-]\s*`+recipeNumPattern+')?';const re=new RegExp('(大さじ|小さじ)?(\\s*)('+recipeNumPattern+range+')(\\s*)('+unit+')?(?![\\d./])','gi');return s.replace(re,(all,prefix,sp,num,sp2,u,offset)=>{if(!prefix&&!u)return all; if(u&&u.toLowerCase()==='cm')return all;const integer=/^(g|mg|cc|ml)$/i.test(u||'');const converted=num.split(/\s*[~〜～–−-]\s*/).map(x=>{const n=recipeNumber(x)*r;if(!Number.isFinite(n))return x;return String(Number(n.toFixed(integer?0:2)));}).join('～');return (prefix||'')+sp+converted+sp2+(u||'');});}
function recipeFromHTML(html){const doc=new DOMParser().parseFromString(html,'text/html');let found;function walk(x){if(!x||typeof x!=='object'||found)return;if([x['@type']].flat().includes('Recipe')){found=x;return;}Object.values(x).forEach(walk);}for(const s of doc.querySelectorAll('script[type="application/ld+json"]'))try{walk(JSON.parse(s.textContent));}catch{}if(!found)throw Error('公開レシピデータが見つかりません');const clean=x=>new DOMParser().parseFromString(String(x||''),'text/html').body.textContent;function steps(x){return typeof x==='string'?[clean(x)]:Array.isArray(x)?x.flatMap(steps):x?.itemListElement?steps(x.itemListElement):x?.text?[clean(x.text)]:[];}const mins=String(found.totalTime||'').match(/PT(?:(\d+)H)?(?:(\d+)M)?/);return {name:clean(found.name),people:parseInt(String(found.recipeYield).match(/\d+/g)?.at(-1))||1,minutes:mins?Number(mins[1]||0)*60+Number(mins[2]||0):0,ingredients:(found.recipeIngredient||[]).map(clean),steps:steps(found.recipeInstructions)};}
// OCR text stays on the device. The library and language models are downloaded on demand.
let recipeOCRLoader;
function loadRecipeOCR(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 if(!recipeOCRLoader)recipeOCRLoader=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('OCR unavailable'));
  script.onerror=()=>{script.remove();reject(Error('OCR download failed'));};document.head.append(script);
 }).catch(e=>{recipeOCRLoader=null;throw e;});return recipeOCRLoader;
}
function parseRecipeOCR(text){
 const lines=text.normalize('NFKC').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const result={name:'',people:'',minutes:'',ingredients:[],steps:[]};let section='',pending='';
 for(const line of lines){
  const heading=line.replace(/^[#【〔\[\s]+|[】〕\]\s:：]+$/g,'');
  if(/^(材料|食材|ingredients)(?:\s*[:：]|\s*\(|\s*$)/i.test(heading)){section='ingredients';continue;}
  if(/^(作り方|調理工程|手順|工程|instructions|steps)(?:\s*[:：]|\s*$)/i.test(heading)){section='steps';pending='';continue;}
  const people=line.match(/(\d+)\s*人分/);if(people&&!result.people)result.people=Number(people[1]);
  const minutes=line.match(/(?:調理時間|所要時間|全体時間)\s*[:：]?\s*約?\s*(\d+)\s*分/);if(minutes){result.minutes=Number(minutes[1]);continue;}
  if(/^\d+\s*人分$/.test(line))continue;
  if(!section){if(!result.name)result.name=line;continue;}
  if(section==='steps'){result.steps.push(line.replace(/^\s*\d+[.)、:：]\s*/,''));continue;}
  const cleaned=line.replace(/^[・●•]\s*/,'');
  const amount='(?:大さじ|小さじ|適量|少々|ひとつまみ|(?:大|中|小)?\\s*\\d)';
  const match=cleaned.match(new RegExp('^(.+?)[\\s:：]+('+amount+'.*)$'))||cleaned.match(/^(.+?)(大さじ.*|小さじ.*|少々|適量|\d+(?:[./]\d+)?\s*(?:g|kg|ml|cc|個|本|枚|切れ|袋|片|束|杯).*)$/i);
  if(match){if(pending)result.ingredients.push(pending);pending='';result.ingredients.push(match[1].trim()+' '+match[2].trim());}
  else if(pending&&new RegExp('^'+amount).test(cleaned)){result.ingredients.push(pending+' '+cleaned);pending='';}
  else{if(pending)result.ingredients.push(pending);pending=cleaned;}
 }
 if(pending)result.ingredients.push(pending);return result;
}
function openRecipeImport(){const d=archiveEl('dialog',undefined,'shopping-dialog recipe-import-dialog');document.body.append(d);const el=(tag,txt)=>archiveEl(tag,txt);const input=(type,value='')=>{const x=el('input');x.type=type;x.value=value;return x;};const url=input('url');url.placeholder='https://delishkitchen.tv/recipes/...';const status=el('p','URL取得に失敗した場合は、材料・工程を貼り付けてください。');const name=input('text'),people=input('number',''),minutes=input('number',''),date=input('date',toDateKey(new Date())),time=input('time','17:00');const ingredients=el('textarea');ingredients.placeholder='';ingredients.setAttribute('aria-label','材料');ingredients.spellcheck=false;const steps=el('textarea');steps.placeholder='';steps.setAttribute('aria-label','工程');steps.spellcheck=false;const mode=el('select');for(const [v,t] of [['weight','食材の分量'],['people','人数']]){const o=el('option',t);o.value=v;mode.append(o);}const base=el('select'),target=input('number',''),rows=el('div'),ratioLabel=el('p');target.step='any';let data=[],edits=[];function parse(){const previous=base.value;data=ingredients.value.split('\n').map(s=>s.trim()).filter(Boolean).map(s=>{const m=s.match(/^(.+?)[\t：: ]+(.+)$/)||s.match(/^(.+?)(大さじ.*|小さじ.*|\d+(?:\.\d+)?(?:g|個|本|cc|ml)|少々|適量)$/i);return {name:m?m[1]:s,...recipeAmount(m?m[2]:'')};});base.replaceChildren();data.forEach((m,i)=>{if(m.n>0){const o=el('option',m.name+' '+m.raw);o.value=i;base.append(o);}});if([...base.options].some(o=>o.value===previous))base.value=previous;if(!target.value&&data[Number(base.value)]?.n)target.value=data[Number(base.value)].n;draw();}function draw(){const b=mode.value==='people'?Number(people.value):data[Number(base.value)]?.n;const r=Number(target.value)/b;const valid=Number.isFinite(r)&&r>0;ratioLabel.textContent=valid?'変換倍率：'+r.toFixed(2)+'倍':'基準と変更後の分量を入力してください';rows.replaceChildren();edits=data.map(m=>{const row=el('div');row.className='recipe-amount-row';const v=input('text',valid?recipeScale(m.raw,r):m.raw);row.append(el('span',m.name),el('small',m.raw),v);rows.append(row);return v;});}function fill(r){name.value=r.name;people.value=r.people;minutes.value=r.minutes||'';ingredients.value=r.ingredients.join('\n');steps.value=r.steps.join('\n');target.value='';parse();}const load=makeButton('URLから読み取る',async()=>{try{const u=new URL(url.value);if(u.protocol!=='https:')throw Error('HTTPSのURLを入力してください');load.disabled=true;status.textContent='読み取り中…';let recipe;try{const res=await fetch(u.href,{signal:AbortSignal.timeout(6000)});if(!res.ok)throw Error('取得できません');recipe=recipeFromHTML(await res.text());}catch{const endpoint='https://cook-to-do-recipe.tran0427-k.workers.dev/recipe?url='+encodeURIComponent(u.href);const res=await fetch(endpoint,{signal:AbortSignal.timeout(18000)});if(!res.ok)throw Error('Worker未設定または取得不可');recipe=recipeFromHTML(await res.text());}fill(recipe);status.textContent='取得成功。内容を確認してください。';}catch(e){status.textContent='URL取得不可。レシピ専用Workerの公開状態・サイトの公開範囲を確認してください。手入力も可能です。';}finally{load.disabled=false;}});const photo=input('file');photo.accept='image/*';photo.multiple=true;photo.setAttribute('aria-label','レシピ画像');const rawOCR=el('textarea');rawOCR.placeholder='認識した文章をここで確認・修正';rawOCR.setAttribute('aria-label','認識した文章');const ocrPanel=el('details');ocrPanel.className='recipe-ocr-panel';const applyOCR=makeButton('文章を材料・工程に振り分ける',()=>{if(!rawOCR.value.trim())return;const r=parseRecipeOCR(rawOCR.value);if(!r.ingredients.length&&!r.steps.length){status.textContent='材料・作り方の見出しを文章に追加して再実行してください。';return;}if((ingredients.value||steps.value)&&!confirm('現在の材料・工程を置き換えますか？'))return;fill(r);url.value='';status.textContent='画像の文字を振り分けました。誤認識や不足を確認してください。';});const scan=makeButton('画像から文字を読み取る',async()=>{const files=[...photo.files];if(!files.length){status.textContent='画像を選択してください。';return;}if(files.length>5||files.some(f=>f.size>20*1024*1024)){status.textContent='画像は5枚まで、1枚20MB以下にしてください。';return;}scan.disabled=true;let worker;try{status.textContent='文字認識の準備中（初回は時間がかかります）…';const lib=await loadRecipeOCR();worker=await lib.createWorker('jpn+eng',1,{logger:m=>{if(d.isConnected)status.textContent='文字認識中：'+m.status+' '+Math.round((m.progress||0)*100)+'%';}});const texts=[];for(const file of files){if(!d.isConnected)break;const result=await worker.recognize(file);texts.push(result.data.text);}rawOCR.value=texts.join('\n');status.textContent='読み取り完了。文章を確認し、振り分けボタンを押してください。';}catch(e){status.textContent='画像の読み取りに失敗しました。通信環境や画像形式を確認してください。';}finally{if(worker)await worker.terminate();scan.disabled=false;}});ocrPanel.append(el('summary','画像・スクリーンショット取り込み'),el('small','画像は端末内で認識します。初回は認識用データのダウンロードが必要です。'),photo,scan,rawOCR,applyOCR);const sample=makeButton('スペアリブのテストデータ',()=>{url.value='https://delishkitchen.tv/recipes/212224715316528348';fill({name:'スペアリブの柔らか甘辛煮',people:4,minutes:40,ingredients:['豚スペアリブ 600g','塩こしょう 少々','サラダ油 小さじ1','酒 大さじ3','みりん 大さじ3','砂糖 大さじ1','しょうゆ 大さじ3','おろしにんにく 小さじ1','おろししょうが 小さじ1','水 200cc'],steps:['肉の下準備','肉を焼く','圧力調理','仕上げ']});status.textContent='固定テストデータ（URLからの取得ではありません）。元ページで内容を確認してください。';});ingredients.addEventListener('input',parse);ingredients.addEventListener('compositionend',parse); mode.onchange=()=>{target.value=mode.value==='people'?people.value:(data[Number(base.value)]?.n||'');base.hidden=mode.value==='people';draw();};base.onchange=()=>{target.value=data[Number(base.value)]?.n||'';draw();};target.oninput=people.oninput=draw;const save=makeButton('確認してタスクに登録',()=>{if(!name.value.trim()||!data.length||!date.value||!time.value){alert('料理名・材料・完成日時を確認してください');return;}const t=createTask(name.value.trim());t.recipeName=t.name;t.sourceUrl=url.value;t.recipeOriginal=data.map(m=>({name:m.name,amount:m.raw}));t.materials=data.map((m,i)=>{const a=recipeAmount(edits[i].value);return {name:m.name,count:a.u==='個'?a.n:null,grams:a.u.toLowerCase()==='g'?a.n:null,legacy:['個','g'].includes(a.u.toLowerCase())?'':edits[i].value,bought:false};});t.memo=url.value;t.endDate=date.value;t.endTime=time.value;const ss=steps.value.split('\n').map(x=>x.trim()).filter(Boolean);const total=Number(minutes.value);ss.forEach((s,i)=>{const group=createTask(s);if(Number.isInteger(total)&&total>=ss.length)group.durationMinutes=Math.floor(total/ss.length)+(i<total%ss.length?1:0);t.children.push(group);});if(ss.length&&durationOf(t)){t.scheduleMode='auto';recalculateReverse(t);}rememberMaterials(t.materials.map(m=>m.name));projects.push(t);update();d.close();showPage('home');});d.append(el('h2','レシピ取り込み'),url,load,ocrPanel,sample,status,el('label','料理名'),name,el('label','基準人数'),people,el('label','全体時間（分・工程へ均等配分する仮時間）'),minutes,el('label','材料（1行に材料名と分量）'),el('small','入力例：豚肉 600g ／ 酒 大さじ3（別々の行）'),ingredients,el('label','工程（1行ずつ）'),el('small','入力例：肉を切る'),steps,el('h3','分量変更'),mode,base,el('label','変更後の分量（基準と同じ単位）'),target,ratioLabel,rows,el('label','完成予定日'),date,time,save,makeButton('キャンセル',()=>d.close()));d.addEventListener('close',()=>d.remove());d.showModal();}
field('recipe-import').onclick=openRecipeImport;
