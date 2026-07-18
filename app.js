// --- State Management ---
let state = {
  settings: {
    title: "",
    departureDate: "",
    returnDate: "", // 帰宅日
    exchangeRate: 150 // デフォルト値
  },
  checklist: [],
  schedule: [], // デイリー予定
  expenses: []
};

// Default items if checklist is empty
const DEFAULT_CHECKLIST = [
  { id: "d1", category: "貴重品", name: "パスポート / 身分証明書", checked: false },
  { id: "d2", category: "貴重品", name: "現金 / クレジットカード", checked: false },
  { id: "d3", category: "貴重品", name: "航空券 / Eチケット", checked: false },
  { id: "d4", category: "ガジェット", name: "スマートフォン充電器", checked: false },
  { id: "d5", category: "ガジェット", name: "モバイルバッテリー", checked: false },
  { id: "d6", category: "衣服", name: "着替え (日数分)", checked: false },
  { id: "d7", category: "衣服", name: "洗面用具 / スキンケア", checked: false },
  { id: "d8", category: "その他", name: "常備薬 / ばんそうこう", checked: false }
];

// Load from LocalStorage
function loadState() {
  const saved = localStorage.getItem("tabimemo_state");
  if (saved) {
    try {
      state = JSON.parse(saved);
      // 後から追加されたプロパティの補完
      if (!state.schedule) state.schedule = [];
      if (!state.settings.returnDate) state.settings.returnDate = "";
    } catch (e) {
      console.error("データの読み込みに失敗しました", e);
    }
  } else {
    // 初回起動時はデフォルトのチェックリストをセット
    state.checklist = [...DEFAULT_CHECKLIST];
    state.schedule = [];
    saveState();
  }
}

// Save to LocalStorage
function saveState() {
  localStorage.setItem("tabimemo_state", JSON.stringify(state));
}

// --- Navigation ---
const navItems = document.querySelectorAll(".nav-item");
const views = document.querySelectorAll(".app-view");

navItems.forEach(item => {
  item.addEventListener("click", () => {
    const target = item.getAttribute("data-target");
    
    // Update active tab buttons
    navItems.forEach(btn => btn.classList.remove("active"));
    item.classList.add("active");

    // Update active views
    views.forEach(view => {
      if (view.id === target) {
        view.classList.add("active");
      } else {
        view.classList.remove("active");
      }
    });

    // Refresh view data on switch
    refreshAllViews();
  });
});

// --- Date Utils ---
function getTripCountdownState(startStr, endStr) {
  if (!startStr || !endStr) return { status: "not-set" };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = new Date(startStr);
  start.setHours(0, 0, 0, 0);

  const end = new Date(endStr);
  end.setHours(0, 0, 0, 0);

  if (today < start) {
    // 出発前
    const diffTime = start.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return { status: "before", days: diffDays };
  } else if (today >= start && today <= end) {
    // 旅行中
    const diffTime = end.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return { status: "during", days: diffDays };
  } else {
    // 旅行後
    return { status: "after" };
  }
}

// Format Date Range for UI display (e.g., 12月25日 〜 12月30日 (5泊6日))
function getTripDurationText(startStr, endStr) {
  if (!startStr || !endStr) return "未設定";
  const start = new Date(startStr);
  const end = new Date(endStr);
  
  const startText = `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日`;
  const endText = `${end.getFullYear()}年${end.getMonth() + 1}月${end.getDate()}日`;
  
  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    return `${startText} 〜 ${endText} (日付エラー)`;
  } else if (diffDays === 0) {
    return `${startText} (日帰り)`;
  } else {
    return `${startText} 〜 ${endText} (${diffDays}泊${diffDays + 1}日)`;
  }
}

// --- DOM Rendering & Logic ---
let activeScheduleDate = ""; // 現在選択中の予定日 (YYYY-MM-DD)

// Refresh everything
function refreshAllViews() {
  updateHomeView();
  updateScheduleView();
  updateChecklistView();
  updateExpensesView();
  updateSettingsView();
}

// 2. SCHEDULE VIEW
function updateScheduleView() {
  const dateTabsEl = document.getElementById("schedule-date-tabs");
  const timelineListEl = document.getElementById("timeline-list");
  const dateLabelEl = document.getElementById("current-schedule-date-label");

  const dates = getTripDates(state.settings.departureDate, state.settings.returnDate);

  if (dates.length === 0) {
    dateTabsEl.innerHTML = "";
    timelineListEl.innerHTML = `<div class="text-muted" style="text-align: center; padding: 24px;">設定画面から旅行期間（出発日・帰宅日）を設定してください。</div>`;
    dateLabelEl.textContent = "日程が設定されていません";
    return;
  }

  // アクティブな日付の初期設定 (現在設定値がない、または範囲外の場合)
  if (!activeScheduleDate || !dates.includes(activeScheduleDate)) {
    activeScheduleDate = dates[0];
  }

  // 1. 日付タブボタンの描画
  dateTabsEl.innerHTML = "";
  dates.forEach((dateStr, idx) => {
    const btn = document.createElement("button");
    btn.className = `date-tab-btn ${dateStr === activeScheduleDate ? 'active' : ''}`;
    
    // 表示テキスト (例: 1日目 (7/18))
    const dateObj = new Date(dateStr);
    const dayOfWeek = ["日", "月", "火", "水", "木", "金", "土"][dateObj.getDay()];
    const dateLabel = `${dateObj.getMonth() + 1}/${dateObj.getDate()}(${dayOfWeek})`;
    btn.textContent = dateLabel;
    
    btn.addEventListener("click", () => {
      activeScheduleDate = dateStr;
      updateScheduleView();
    });
    dateTabsEl.appendChild(btn);
  });

  // ラベル更新
  const activeDateObj = new Date(activeScheduleDate);
  dateLabelEl.textContent = `${activeDateObj.getFullYear()}年${activeDateObj.getMonth() + 1}月${activeDateObj.getDate()}日のタイムライン`;

  // 2. タイムラインの描画
  timelineListEl.innerHTML = "";
  
  // 該当日の予定をフィルタリング＆ソート
  const daySchedule = state.schedule.filter(item => item.date === activeScheduleDate);
  sortScheduleItems(daySchedule);

  if (daySchedule.length === 0) {
    timelineListEl.innerHTML = `<div class="text-muted" style="text-align: center; padding: 24px; font-size: 13px;">この日の予定は登録されていません。</div>`;
    return;
  }

  const timelineContainer = document.createElement("div");
  timelineContainer.className = "timeline";

  daySchedule.forEach(item => {
    const itemEl = document.createElement("div");
    itemEl.className = "timeline-item";

    const displayTime = item.time 
      ? `<span class="timeline-time">${item.time}</span>` 
      : `<span class="timeline-time" style="color: var(--text-muted);">時間未定</span>`;

    itemEl.innerHTML = `
      <div class="timeline-badge"></div>
      <div class="timeline-content-card">
        <div class="timeline-details">
          <div class="timeline-time-row">
            ${displayTime}
            <span class="category-badge cat-${item.category}">
              ${getCategoryIcon(item.category)} ${getCategoryName(item.category)}
            </span>
          </div>
          <span class="timeline-activity">${escapeHtml(item.activity)}</span>
        </div>
        <button class="btn-delete-item" onclick="deleteScheduleItem('${item.id}')" title="削除">
          <span class="material-symbols-outlined" style="font-size: 18px;">delete</span>
        </button>
      </div>
    `;
    timelineContainer.appendChild(itemEl);
  });

  timelineListEl.appendChild(timelineContainer);
}

function getTripDates(startStr, endStr) {
  if (!startStr || !endStr) return [];
  const start = new Date(startStr);
  const end = new Date(endStr);
  
  const dates = [];
  let current = new Date(start);
  
  while (current <= end) {
    dates.push(current.toISOString().split("T")[0]);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

function sortScheduleItems(items) {
  return items.sort((a, b) => {
    if (!a.time && b.time) return -1;
    if (a.time && !b.time) return 1;
    if (!a.time && !b.time) return 0;
    return a.time.localeCompare(b.time);
  });
}

function getCategoryIcon(cat) {
  switch (cat) {
    case "flight": return "✈️";
    case "train": return "🚆";
    case "sightseeing": return "📍";
    case "food": return "🍽️";
    case "hotel": return "🏨";
    default: return "📝";
  }
}

function getCategoryName(cat) {
  switch (cat) {
    case "flight": return "飛行機";
    case "train": return "交通";
    case "sightseeing": return "観光";
    case "food": return "食事";
    case "hotel": return "宿泊";
    default: return "その他";
  }
}

function deleteScheduleItem(id) {
  state.schedule = state.schedule.filter(item => item.id !== id);
  saveState();
  updateScheduleView();
}

// 1. HOME VIEW
function updateHomeView() {
  const titleEl = document.getElementById("home-trip-title");
  const countdownEl = document.getElementById("countdown-days");
  const periodEl = document.getElementById("home-trip-period");
  const rateEl = document.getElementById("home-exchange-rate");
  const statusMessageEl = document.getElementById("trip-status-message");
  const countdownLabelEl = document.querySelector(".countdown-label");

  // Title & Period
  if (state.settings.title) {
    titleEl.textContent = state.settings.title;
  } else {
    titleEl.textContent = "未設定の旅行";
  }
  periodEl.textContent = getTripDurationText(state.settings.departureDate, state.settings.returnDate);

  // Rate display
  if (state.settings.exchangeRate) {
    rateEl.textContent = `1外貨 = ${parseFloat(state.settings.exchangeRate).toLocaleString("ja-JP", { maximumFractionDigits: 2 })} 円`;
  } else {
    rateEl.textContent = "1外貨 = -- 円";
  }

  // Countdown State
  const countdownState = getTripCountdownState(state.settings.departureDate, state.settings.returnDate);
  if (countdownState.status === "not-set") {
    countdownEl.textContent = "--";
    countdownLabelEl.textContent = "Days Left";
    statusMessageEl.textContent = "「設定」タブから旅行のタイトル、出発日、帰宅日、為替レートを設定しましょう！";
  } else if (countdownState.status === "before") {
    countdownEl.textContent = countdownState.days;
    countdownLabelEl.textContent = "Days Left";
    statusMessageEl.textContent = `出発まであと ${countdownState.days} 日です。忘れ物がないかチェックリストを確認し、計画を整えましょう！`;
  } else if (countdownState.status === "during") {
    countdownEl.textContent = countdownState.days;
    countdownLabelEl.textContent = "Days to Return";
    if (countdownState.days === 0) {
      statusMessageEl.textContent = "旅行中！本日は最終日（帰宅日）です。最後まで安全に楽しみましょう！";
    } else {
      statusMessageEl.textContent = `旅行中！帰宅（最終日）まであと ${countdownState.days} 日です。快適な旅をお楽しみください！`;
    }
  } else if (countdownState.status === "after") {
    countdownEl.textContent = "✔";
    countdownLabelEl.textContent = "Finished";
    statusMessageEl.textContent = "旅行は終了しました。支出の清算や旅の思い出整理を行いましょう。";
  }

  // Home Quick Stats
  // Checklist
  const totalCheck = state.checklist.length;
  const checkedCount = state.checklist.filter(item => item.checked).length;
  document.getElementById("home-checklist-progress").textContent = `${checkedCount}/${totalCheck}`;

  // Expenses
  const totalExpense = state.expenses.reduce((sum, item) => sum + item.jpyAmount, 0);
  document.getElementById("home-total-expenses").textContent = `¥${Math.round(totalExpense).toLocaleString()}`;
}

// 2. CHECKLIST VIEW
function updateChecklistView() {
  const progressPercentageEl = document.getElementById("checklist-percentage");
  const progressBarFillEl = document.getElementById("checklist-progress-bar");
  
  const total = state.checklist.length;
  const checked = state.checklist.filter(item => item.checked).length;
  const percent = total > 0 ? Math.round((checked / total) * 100) : 0;

  progressPercentageEl.textContent = `${percent}%`;
  progressBarFillEl.style.width = `${percent}%`;

  // Render categories
  const categories = ["貴重品", "ガジェット", "衣服", "その他"];
  categories.forEach(cat => {
    const listEl = document.getElementById(getCategoryListId(cat));
    listEl.innerHTML = "";
    
    const items = state.checklist.filter(item => item.category === cat);
    
    if (items.length === 0) {
      listEl.innerHTML = `<li class="text-muted" style="font-size: 12px; padding: 8px 4px;">アイテムがありません</li>`;
      return;
    }

    items.forEach(item => {
      const li = document.createElement("li");
      li.className = `checklist-item ${item.checked ? 'checked' : ''}`;
      li.innerHTML = `
        <div class="checklist-item-left" onclick="toggleChecklistItem('${item.id}')">
          <div class="checkbox-custom">
            <span class="material-symbols-outlined">check</span>
          </div>
          <span class="item-text">${escapeHtml(item.name)}</span>
        </div>
        <button class="btn-delete-item" onclick="deleteChecklistItem('${item.id}')" title="削除">
          <span class="material-symbols-outlined" style="font-size: 18px;">delete</span>
        </button>
      `;
      listEl.appendChild(li);
    });
  });
}

function getCategoryListId(category) {
  switch (category) {
    case "貴重品": return "list-valuable";
    case "ガジェット": return "list-gadget";
    case "衣服": return "list-clothing";
    default: return "list-other";
  }
}

function toggleChecklistItem(id) {
  const item = state.checklist.find(i => i.id === id);
  if (item) {
    item.checked = !item.checked;
    saveState();
    updateChecklistView();
    updateHomeView(); // stats need update
  }
}

function deleteChecklistItem(id) {
  state.checklist = state.checklist.filter(i => i.id !== id);
  saveState();
  updateChecklistView();
  updateHomeView();
}

// Add Item
document.getElementById("checklist-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const category = document.getElementById("item-category").value;
  const name = document.getElementById("item-name").value.trim();

  if (name) {
    const newItem = {
      id: Date.now().toString(),
      category: category,
      name: name,
      checked: false
    };
    state.checklist.push(newItem);
    saveState();
    updateChecklistView();
    updateHomeView();
    
    document.getElementById("item-name").value = "";
  }
});

// 3. EXPENSES VIEW & SETTLEMENT
const expenseAmountInput = document.getElementById("expense-amount");
const expenseCurrencyInput = document.getElementById("expense-currency");
const convertedPreviewEl = document.getElementById("converted-preview");

// Live conversion preview
function updateConversionPreview() {
  const amount = parseFloat(expenseAmountInput.value);
  const currency = expenseCurrencyInput.value;
  const rate = parseFloat(state.settings.exchangeRate) || 1;

  if (isNaN(amount) || amount <= 0) {
    convertedPreviewEl.textContent = "";
    return;
  }

  if (currency === "FC") {
    const jpy = Math.round(amount * rate);
    convertedPreviewEl.textContent = `日本円換算: 約 ¥${jpy.toLocaleString()} (1外貨 = ¥${rate.toLocaleString()})`;
  } else {
    convertedPreviewEl.textContent = "";
  }
}

expenseAmountInput.addEventListener("input", updateConversionPreview);
expenseCurrencyInput.addEventListener("change", updateConversionPreview);

// Add Expense
document.getElementById("expense-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("expense-name").value.trim();
  const date = document.getElementById("expense-date").value;
  const amount = parseFloat(document.getElementById("expense-amount").value);
  const currency = document.getElementById("expense-currency").value;
  const payer = document.getElementById("expense-payer").value;
  const rate = parseFloat(state.settings.exchangeRate) || 1;

  if (name && date && !isNaN(amount)) {
    const jpyAmount = currency === "FC" ? Math.round(amount * rate) : Math.round(amount);
    
    const newExpense = {
      id: Date.now().toString(),
      name: name,
      date: date,
      amount: amount,
      currency: currency,
      payer: payer,
      jpyAmount: jpyAmount
    };

    state.expenses.push(newExpense);
    // 日付順にソート (新しいのが上)
    state.expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    saveState();
    updateExpensesView();
    updateHomeView();

    // Reset Form (except date and currency for quick continuous entries)
    document.getElementById("expense-name").value = "";
    document.getElementById("expense-amount").value = "";
    convertedPreviewEl.textContent = "";
  }
});

function deleteExpense(id) {
  state.expenses = state.expenses.filter(e => e.id !== id);
  saveState();
  updateExpensesView();
  updateHomeView();
}

function updateExpensesView() {
  const listEl = document.getElementById("expense-list");
  const countBadge = document.getElementById("expense-count-badge");
  
  listEl.innerHTML = "";
  countBadge.textContent = `${state.expenses.length} 件`;

  if (state.expenses.length === 0) {
    listEl.innerHTML = `<li class="text-muted" style="text-align: center; padding: 24px;">登録された支出はありません。</li>`;
    return;
  }

  state.expenses.forEach(exp => {
    const li = document.createElement("li");
    li.className = "expense-item";
    
    const displayAmountFC = exp.currency === "FC" 
      ? `<span class="amount-fc">${exp.amount.toLocaleString()} 外貨</span>` 
      : "";
      
    li.innerHTML = `
      <div class="expense-item-info">
        <span class="expense-item-name">${escapeHtml(exp.name)}</span>
        <div class="expense-item-meta">
          <span>${exp.date}</span>
          <span class="payer-badge ${exp.payer === 'me' ? 'payer-me' : 'payer-friend'}">
            ${exp.payer === 'me' ? '自分' : '友達'}
          </span>
        </div>
      </div>
      <div class="expense-item-amount-group">
        <div class="expense-item-amount">
          <span class="amount-jpy">¥${exp.jpyAmount.toLocaleString()}</span>
          ${displayAmountFC}
        </div>
        <button class="btn-delete-item" onclick="deleteExpense('${exp.id}')" title="削除">
          <span class="material-symbols-outlined" style="font-size: 18px;">delete</span>
        </button>
      </div>
    `;
    listEl.appendChild(li);
  });
}

// Settlement / Bill Split Logic
document.getElementById("btn-settle").addEventListener("click", () => {
  const resultEl = document.getElementById("settlement-result");
  
  if (state.expenses.length === 0) {
    resultEl.innerHTML = `
      <div class="settlement-result-empty">
        支出が記録されていないため、清算できません。
      </div>`;
    return;
  }

  // Calculate totals
  let myTotal = 0;
  let friendTotal = 0;

  state.expenses.forEach(exp => {
    if (exp.payer === "me") {
      myTotal += exp.jpyAmount;
    } else {
      friendTotal += exp.jpyAmount;
    }
  });

  const totalExpense = myTotal + friendTotal;
  const halfExpense = totalExpense / 2;
  
  // Calculate who owes who
  let conclusionText = "";
  let conclusionIcon = "handshake";
  
  if (myTotal > friendTotal) {
    const oweAmount = Math.round(myTotal - halfExpense);
    conclusionText = `友達から自分へ <span style="font-size: 18px; color: var(--success); font-family: var(--font-display);">¥${oweAmount.toLocaleString()}</span> 支払ってください。`;
    conclusionIcon = "call_made"; // Arrow pointing out (receive)
  } else if (friendTotal > myTotal) {
    const oweAmount = Math.round(friendTotal - halfExpense);
    conclusionText = `自分から友達へ <span style="font-size: 18px; color: var(--danger); font-family: var(--font-display);">¥${oweAmount.toLocaleString()}</span> 支払ってください。`;
    conclusionIcon = "call_received"; // Arrow pointing in (pay)
  } else {
    conclusionText = "支払額が同じです。清算の必要はありません！";
    conclusionIcon = "check_circle";
  }

  resultEl.innerHTML = `
    <div class="settlement-active-card">
      <div class="settlement-row">
        <span class="label">全体の総支出:</span>
        <span class="val">¥${Math.round(totalExpense).toLocaleString()}</span>
      </div>
      <div class="settlement-row">
        <span class="label">1人あたりの負担額:</span>
        <span class="val">¥${Math.round(halfExpense).toLocaleString()}</span>
      </div>
      <div class="settlement-row" style="margin-top: 4px; padding-top: 4px; border-top: 1px dashed rgba(6, 95, 70, 0.2);">
        <span class="label">自分の支払い総額:</span>
        <span class="val">¥${Math.round(myTotal).toLocaleString()}</span>
      </div>
      <div class="settlement-row">
        <span class="label">友達の支払い総額:</span>
        <span class="val">¥${Math.round(friendTotal).toLocaleString()}</span>
      </div>
      <div class="settlement-conclusion">
        <span class="material-symbols-outlined icon">${conclusionIcon}</span>
        <div>${conclusionText}</div>
      </div>
    </div>
  `;
});

// 4. SETTINGS VIEW
function updateSettingsView() {
  document.getElementById("settings-title").value = state.settings.title || "";
  document.getElementById("settings-departure").value = state.settings.departureDate || "";
  document.getElementById("settings-return").value = state.settings.returnDate || "";
  document.getElementById("settings-rate").value = state.settings.exchangeRate || "";
}

// Save Settings Form
document.getElementById("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("settings-title").value.trim();
  const departure = document.getElementById("settings-departure").value;
  const returnDate = document.getElementById("settings-return").value;
  const rate = parseFloat(document.getElementById("settings-rate").value);

  if (new Date(returnDate) < new Date(departure)) {
    alert("帰宅日は出発日以降の日付にしてください。");
    return;
  }

  if (title && departure && returnDate && !isNaN(rate)) {
    state.settings.title = title;
    state.settings.departureDate = departure;
    state.settings.returnDate = returnDate;
    state.settings.exchangeRate = rate;
    
    saveState();
    refreshAllViews();
    
    alert("旅行の設定を保存しました！");
    
    // Switch to Home View automatically on first save or just to show the update
    document.querySelector('.nav-item[data-target="view-home"]').click();
  }
});

// Reset All Data
document.getElementById("btn-reset-all").addEventListener("click", () => {
  if (confirm("本当にすべてのデータを削除してアプリを初期化しますか？この操作は取り消せません。")) {
    localStorage.removeItem("tabimemo_state");
    state = {
      settings: { title: "", departureDate: "", returnDate: "", exchangeRate: 150 },
      checklist: [...DEFAULT_CHECKLIST],
      schedule: [],
      expenses: []
    };
    saveState();
    refreshAllViews();
    alert("データを初期化しました。");
    document.querySelector('.nav-item[data-target="view-home"]').click();
  }
});

// --- Helper Functions ---
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// --- Initialize App ---
document.addEventListener("DOMContentLoaded", () => {
  loadState();

  // Set default dates in inputs
  const todayStr = new Date().toISOString().split("T")[0];
  document.getElementById("expense-date").value = todayStr;
  
  // Set default settings values in inputs
  updateSettingsView();

  // Schedule checkbox dynamic UI handler
  const noTimeCheckbox = document.getElementById("schedule-no-time");
  const timeInput = document.getElementById("schedule-time");
  if (noTimeCheckbox && timeInput) {
    noTimeCheckbox.addEventListener("change", (e) => {
      if (e.target.checked) {
        timeInput.disabled = true;
        timeInput.value = "";
      } else {
        timeInput.disabled = false;
      }
    });
  }

  // Schedule Form submit handler
  const scheduleForm = document.getElementById("schedule-form");
  if (scheduleForm) {
    scheduleForm.addEventListener("submit", (e) => {
      e.preventDefault();
      
      const category = document.getElementById("schedule-category").value;
      const noTime = document.getElementById("schedule-no-time").checked;
      const time = noTime ? "" : document.getElementById("schedule-time").value;
      const activity = document.getElementById("schedule-activity").value.trim();

      if (activeScheduleDate && activity) {
        const newItem = {
          id: Date.now().toString(),
          date: activeScheduleDate,
          time: time,
          category: category,
          activity: activity
        };
        
        state.schedule.push(newItem);
        saveState();
        updateScheduleView();

        // Reset text & time inputs
        document.getElementById("schedule-activity").value = "";
        document.getElementById("schedule-time").value = "";
        document.getElementById("schedule-no-time").checked = false;
        timeInput.disabled = false;
      }
    });
  }
  
  // Initial refresh of active view (Home)
  refreshAllViews();
});
