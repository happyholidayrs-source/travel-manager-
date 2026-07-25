// --- State Management ---
let state = {
  activeTripId: "",
  trips: {}
};

// Default items if checklist is empty (For new trips)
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

// Get active trip helper
function getActiveTrip() {
  return state.trips[state.activeTripId];
}

// Migrate old data structure to new one
function migrateData(oldState) {
  const newTripId = "trip_" + Date.now();
  const defaultTrip = {
    id: newTripId,
    settings: oldState.settings || { title: "最初の旅行", departureDate: "", returnDate: "", exchangeRate: 150 },
    members: ["自分", "友達"],
    checklist: oldState.checklist || [...DEFAULT_CHECKLIST],
    schedule: oldState.schedule || [],
    expenses: oldState.expenses || []
  };

  // Ensure initial dates are set
  if (!defaultTrip.settings.departureDate) {
    defaultTrip.settings.departureDate = new Date().toISOString().split("T")[0];
  }
  if (!defaultTrip.settings.returnDate) {
    defaultTrip.settings.returnDate = defaultTrip.settings.departureDate;
  }
  if (!defaultTrip.settings.exchangeRate) {
    defaultTrip.settings.exchangeRate = 150;
  }

  return {
    activeTripId: newTripId,
    trips: {
      [newTripId]: defaultTrip
    }
  };
}

// Initialize Default State if empty
function initDefaultState() {
  const defaultTripId = "trip_" + Date.now();
  state = {
    activeTripId: defaultTripId,
    trips: {
      [defaultTripId]: {
        id: defaultTripId,
        settings: {
          title: "温泉旅行",
          departureDate: new Date().toISOString().split("T")[0],
          returnDate: new Date().toISOString().split("T")[0],
          exchangeRate: 150
        },
        members: ["自分", "友達A", "友達B"],
        checklist: [...DEFAULT_CHECKLIST],
        schedule: [],
        expenses: []
      }
    }
  };
  saveState();
}

// Load from LocalStorage
function loadState() {
  const saved = localStorage.getItem("tabimemo_state");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed.trips && parsed.activeTripId) {
        state = parsed;
        // Fix any missing trip settings properties
        for (const id in state.trips) {
          const trip = state.trips[id];
          if (!trip.members) trip.members = ["自分", "友達"];
          if (!trip.checklist) trip.checklist = [];
          if (!trip.schedule) trip.schedule = [];
          if (!trip.expenses) trip.expenses = [];
          if (!trip.settings) {
            trip.settings = { title: "旅行", departureDate: "", returnDate: "", exchangeRate: 150 };
          }
        }
      } else {
        // 旧データ移行
        state = migrateData(parsed);
        saveState();
      }
    } catch (e) {
      console.error("データの読み込みに失敗しました", e);
      initDefaultState();
    }
  } else {
    initDefaultState();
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
    
    navItems.forEach(btn => btn.classList.remove("active"));
    item.classList.add("active");

    views.forEach(view => {
      if (view.id === target) {
        view.classList.add("active");
      } else {
        view.classList.remove("active");
      }
    });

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
    const diffTime = start.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return { status: "before", days: diffDays };
  } else if (today >= start && today <= end) {
    const diffTime = end.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return { status: "during", days: diffDays };
  } else {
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

function refreshAllViews() {
  updateTripSelector();
  updateHomeView();
  updateScheduleView();
  updateChecklistView();
  updateExpensesView();
  updateSettingsView();
}

// Update trip switcher dropdown in header
function updateTripSelector() {
  const selector = document.getElementById("trip-selector");
  if (!selector) return;
  
  selector.innerHTML = "";
  for (const id in state.trips) {
    const trip = state.trips[id];
    const option = document.createElement("option");
    option.value = id;
    option.textContent = trip.settings.title || "未設定の旅行";
    if (id === state.activeTripId) {
      option.selected = true;
    }
    selector.appendChild(option);
  }
}

// 1. HOME VIEW
function updateHomeView() {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const titleEl = document.getElementById("home-trip-title");
  const countdownEl = document.getElementById("countdown-days");
  const periodEl = document.getElementById("home-trip-period");
  const rateEl = document.getElementById("home-exchange-rate");
  const statusMessageEl = document.getElementById("trip-status-message");
  const countdownLabelEl = document.querySelector(".countdown-label");

  // Title & Period
  titleEl.textContent = activeTrip.settings.title || "未設定の旅行";
  periodEl.textContent = getTripDurationText(activeTrip.settings.departureDate, activeTrip.settings.returnDate);

  // Rate display
  if (activeTrip.settings.exchangeRate) {
    rateEl.textContent = `1外貨 = ${parseFloat(activeTrip.settings.exchangeRate).toLocaleString("ja-JP", { maximumFractionDigits: 2 })} 円`;
  } else {
    rateEl.textContent = "1外貨 = -- 円";
  }

  // Countdown State
  const countdownState = getTripCountdownState(activeTrip.settings.departureDate, activeTrip.settings.returnDate);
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

  // Stats
  const totalCheck = activeTrip.checklist.length;
  const checkedCount = activeTrip.checklist.filter(item => item.checked).length;
  document.getElementById("home-checklist-progress").textContent = `${checkedCount}/${totalCheck}`;

  const totalExpense = activeTrip.expenses.reduce((sum, item) => sum + item.jpyAmount, 0);
  document.getElementById("home-total-expenses").textContent = `¥${Math.round(totalExpense).toLocaleString()}`;
}

// 2. SCHEDULE VIEW
function updateScheduleView() {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const dateTabsEl = document.getElementById("schedule-date-tabs");
  const timelineListEl = document.getElementById("timeline-list");
  const dateLabelEl = document.getElementById("current-schedule-date-label");

  const dates = getTripDates(activeTrip.settings.departureDate, activeTrip.settings.returnDate);

  if (dates.length === 0) {
    dateTabsEl.innerHTML = "";
    timelineListEl.innerHTML = `<div class="text-muted" style="text-align: center; padding: 24px;">設定画面から旅行期間（出発日・帰宅日）を設定してください。</div>`;
    dateLabelEl.textContent = "日程が設定されていません";
    return;
  }

  if (!activeScheduleDate || !dates.includes(activeScheduleDate)) {
    activeScheduleDate = dates[0];
  }

  // Render Date selector tabs
  dateTabsEl.innerHTML = "";
  dates.forEach((dateStr) => {
    const btn = document.createElement("button");
    btn.className = `date-tab-btn ${dateStr === activeScheduleDate ? 'active' : ''}`;
    
    const dateObj = new Date(dateStr);
    const dayOfWeek = ["日", "月", "火", "水", "木", "金", "土"][dateObj.getDay()];
    btn.textContent = `${dateObj.getMonth() + 1}/${dateObj.getDate()}(${dayOfWeek})`;
    
    btn.addEventListener("click", () => {
      activeScheduleDate = dateStr;
      updateScheduleView();
    });
    dateTabsEl.appendChild(btn);
  });

  const activeDateObj = new Date(activeScheduleDate);
  const dayOfWeekActive = ["日", "月", "火", "水", "木", "金", "土"][activeDateObj.getDay()];
  dateLabelEl.textContent = `${activeDateObj.getFullYear()}年${activeDateObj.getMonth() + 1}月${activeDateObj.getDate()}日(${dayOfWeekActive}) のタイムライン`;

  // Render Timeline
  timelineListEl.innerHTML = "";
  const daySchedule = activeTrip.schedule.filter(item => item.date === activeScheduleDate);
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
  const activeTrip = getActiveTrip();
  activeTrip.schedule = activeTrip.schedule.filter(item => item.id !== id);
  saveState();
  updateScheduleView();
  updateHomeView();
}

// Add Schedule Item
document.getElementById("schedule-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;
  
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
    
    activeTrip.schedule.push(newItem);
    saveState();
    updateScheduleView();
    updateHomeView();

    document.getElementById("schedule-activity").value = "";
    document.getElementById("schedule-time").value = "";
    document.getElementById("schedule-no-time").checked = false;
    document.getElementById("schedule-time").disabled = false;
  }
});

// 3. CHECKLIST VIEW
function updateChecklistView() {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const progressPercentageEl = document.getElementById("checklist-percentage");
  const progressBarFillEl = document.getElementById("checklist-progress-bar");
  
  const total = activeTrip.checklist.length;
  const checked = activeTrip.checklist.filter(item => item.checked).length;
  const percent = total > 0 ? Math.round((checked / total) * 100) : 0;

  progressPercentageEl.textContent = `${percent}%`;
  progressBarFillEl.style.width = `${percent}%`;

  const categories = ["貴重品", "ガジェット", "衣服", "その他"];
  categories.forEach(cat => {
    const listEl = document.getElementById(getCategoryListId(cat));
    listEl.innerHTML = "";
    
    const items = activeTrip.checklist.filter(item => item.category === cat);
    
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
  const activeTrip = getActiveTrip();
  const item = activeTrip.checklist.find(i => i.id === id);
  if (item) {
    item.checked = !item.checked;
    saveState();
    updateChecklistView();
    updateHomeView();
  }
}

function deleteChecklistItem(id) {
  const activeTrip = getActiveTrip();
  activeTrip.checklist = activeTrip.checklist.filter(i => i.id !== id);
  saveState();
  updateChecklistView();
  updateHomeView();
}

// Add Checklist Item
document.getElementById("checklist-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const category = document.getElementById("item-category").value;
  const name = document.getElementById("item-name").value.trim();

  if (name) {
    const newItem = {
      id: Date.now().toString(),
      category: category,
      name: name,
      checked: false
    };
    activeTrip.checklist.push(newItem);
    saveState();
    updateChecklistView();
    updateHomeView();
    
    document.getElementById("item-name").value = "";
  }
});

// 4. EXPENSES VIEW & SETTLEMENT
const expenseAmountInput = document.getElementById("expense-amount");
const expenseCurrencyInput = document.getElementById("expense-currency");
const convertedPreviewEl = document.getElementById("converted-preview");

function updateConversionPreview() {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const amount = parseFloat(expenseAmountInput.value);
  const currency = expenseCurrencyInput.value;
  const rate = parseFloat(activeTrip.settings.exchangeRate) || 1;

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
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const name = document.getElementById("expense-name").value.trim();
  const date = document.getElementById("expense-date").value;
  const amount = parseFloat(document.getElementById("expense-amount").value);
  const currency = document.getElementById("expense-currency").value;
  const payer = document.getElementById("expense-payer").value;
  const rate = parseFloat(activeTrip.settings.exchangeRate) || 1;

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

    activeTrip.expenses.push(newExpense);
    activeTrip.expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    saveState();
    updateExpensesView();
    updateHomeView();

    document.getElementById("expense-name").value = "";
    document.getElementById("expense-amount").value = "";
    convertedPreviewEl.textContent = "";
  }
});

function deleteExpense(id) {
  const activeTrip = getActiveTrip();
  activeTrip.expenses = activeTrip.expenses.filter(e => e.id !== id);
  saveState();
  updateExpensesView();
  updateHomeView();
}

function updateExpensesView() {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const listEl = document.getElementById("expense-list");
  const countBadge = document.getElementById("expense-count-badge");
  
  listEl.innerHTML = "";
  countBadge.textContent = `${activeTrip.expenses.length} 件`;

  // Update payer selector dynamically
  updateExpensePayerSelector();

  if (activeTrip.expenses.length === 0) {
    listEl.innerHTML = `<li class="text-muted" style="text-align: center; padding: 24px;">登録された支出はありません。</li>`;
    return;
  }

  activeTrip.expenses.forEach(exp => {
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
          <span class="payer-badge payer-friend" style="background-color: var(--primary-light); color: var(--primary-hover);">
            ${escapeHtml(exp.payer)}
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

function updateExpensePayerSelector() {
  const selector = document.getElementById("expense-payer");
  if (!selector) return;
  const activeTrip = getActiveTrip();
  
  const currentVal = selector.value;
  selector.innerHTML = "";
  
  activeTrip.members.forEach(member => {
    const option = document.createElement("option");
    option.value = member;
    option.textContent = member;
    if (member === currentVal) {
      option.selected = true;
    }
    selector.appendChild(option);
  });
}

// 3+ People Settlement Logic
document.getElementById("btn-settle").addEventListener("click", () => {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const resultEl = document.getElementById("settlement-result");
  const members = activeTrip.members;
  const expenses = activeTrip.expenses;

  if (expenses.length === 0) {
    resultEl.innerHTML = `
      <div class="settlement-result-empty">
        支出が記録されていないため、清算できません。
      </div>`;
    return;
  }

  if (members.length < 2) {
    resultEl.innerHTML = `
      <div class="settlement-result-empty">
        清算するにはメンバーが2人以上必要です。「設定」タブでメンバーを追加してください。
      </div>`;
    return;
  }

  // 1. 各メンバーの支払総額を集計
  const paid = {};
  members.forEach(m => paid[m] = 0);
  
  expenses.forEach(exp => {
    if (paid[exp.payer] !== undefined) {
      paid[exp.payer] += exp.jpyAmount;
    }
  });

  const totalExpense = Object.values(paid).reduce((sum, v) => sum + v, 0);
  const averageExpense = totalExpense / members.length;

  // 2. 平均との過不足を算出
  const balances = [];
  for (const name in paid) {
    balances.push({
      name: name,
      amount: paid[name] - averageExpense
    });
  }

  // 3. 債務者（払うべき人）と債権者（もらうべき人）に分ける
  let debtors = balances.filter(b => b.amount < -0.01).map(b => ({ name: b.name, amount: -b.amount }));
  let creditors = balances.filter(b => b.amount > 0.01).map(b => ({ name: b.name, amount: b.amount }));

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  // 4. 清算プランを計算
  const transfers = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const amount = Math.min(debtor.amount, creditor.amount);
    if (amount > 0.01) {
      transfers.push({
        from: debtor.name,
        to: creditor.name,
        amount: Math.round(amount)
      });
    }

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount <= 0.01) dIdx++;
    if (creditor.amount <= 0.01) cIdx++;
  }

  // 5. UIの構築
  let detailsHtml = "";
  for (const name in paid) {
    detailsHtml += `
      <div class="settlement-row" style="font-size: 13px;">
        <span class="label">${escapeHtml(name)} の支払総額:</span>
        <span class="val">¥${Math.round(paid[name]).toLocaleString()} (${paid[name] >= averageExpense ? '+' : ''}¥${Math.round(paid[name] - averageExpense).toLocaleString()})</span>
      </div>
    `;
  }

  let transfersHtml = "";
  if (transfers.length === 0) {
    transfersHtml = `<div class="settlement-conclusion">
      <span class="material-symbols-outlined icon">check_circle</span>
      <div>全員の支払額が均衡しています。清算は不要です！</div>
    </div>`;
  } else {
    transfersHtml = transfers.map(t => `
      <div class="settlement-conclusion" style="border-top: 1px solid #a7f3d0; padding-top: 8px; margin-top: 8px;">
        <span class="material-symbols-outlined icon">arrow_forward</span>
        <div><strong>${escapeHtml(t.from)}</strong> から <strong>${escapeHtml(t.to)}</strong> へ <span style="font-size: 17px; color: var(--primary-hover); font-family: var(--font-display);">¥${t.amount.toLocaleString()}</span> 支払ってください。</div>
      </div>
    `).join("");
  }

  resultEl.innerHTML = `
    <div class="settlement-active-card">
      <div class="settlement-row" style="font-weight: 700;">
        <span class="label">全体の総支出:</span>
        <span class="val">¥${Math.round(totalExpense).toLocaleString()}</span>
      </div>
      <div class="settlement-row" style="margin-bottom: 8px; font-weight: 700;">
        <span class="label">1人あたりの負担額:</span>
        <span class="val">¥${Math.round(averageExpense).toLocaleString()}</span>
      </div>
      <div style="border-top: 1px dashed rgba(6, 95, 70, 0.2); padding-top: 8px; margin-bottom: 8px;">
        ${detailsHtml}
      </div>
      ${transfersHtml}
    </div>
  `;
});

// 5. SETTINGS VIEW & MEMBERS
function updateSettingsView() {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  document.getElementById("settings-title").value = activeTrip.settings.title || "";
  document.getElementById("settings-departure").value = activeTrip.settings.departureDate || "";
  document.getElementById("settings-return").value = activeTrip.settings.returnDate || "";
  document.getElementById("settings-rate").value = activeTrip.settings.exchangeRate || "";

  updateMembersUI();
}

// Update settings members UI
function updateMembersUI() {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const listEl = document.getElementById("settings-members-list");
  listEl.innerHTML = "";

  activeTrip.members.forEach(member => {
    const chip = document.createElement("div");
    chip.className = "member-chip";
    chip.innerHTML = `
      <span>${escapeHtml(member)}</span>
      <button class="member-chip-delete" onclick="deleteMember('${escapeHtml(member)}')" title="メンバーを削除">
        <span class="material-symbols-outlined">close</span>
      </button>
    `;
    listEl.appendChild(chip);
  });
}

function deleteMember(name) {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  if (activeTrip.members.length <= 1) {
    alert("メンバーは最低1人必要です。");
    return;
  }

  // Check if member paid any expenses
  const hasExpenses = activeTrip.expenses.some(e => e.payer === name);
  if (hasExpenses) {
    if (!confirm(`${name}さんが支払った記録が存在します。削除すると、その支出の清算計算に影響が出る可能性があります。本当に削除しますか？`)) {
      return;
    }
  }

  activeTrip.members = activeTrip.members.filter(m => m !== name);
  saveState();
  updateMembersUI();
  updateExpensePayerSelector();
  updateExpensesView(); 
}

// Add Member
document.getElementById("member-add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const input = document.getElementById("member-name-input");
  const name = input.value.trim();

  if (name) {
    if (activeTrip.members.includes(name)) {
      alert("すでに同じ名前のメンバーが存在します。");
      return;
    }
    activeTrip.members.push(name);
    saveState();
    updateMembersUI();
    updateExpensePayerSelector();
    input.value = "";
  }
});

// Save Settings Form
document.getElementById("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  const title = document.getElementById("settings-title").value.trim();
  const departure = document.getElementById("settings-departure").value;
  const returnDate = document.getElementById("settings-return").value;
  const rate = parseFloat(document.getElementById("settings-rate").value);

  if (new Date(returnDate) < new Date(departure)) {
    alert("帰宅日は出発日以降の日付にしてください。");
    return;
  }

  if (title && departure && returnDate && !isNaN(rate)) {
    activeTrip.settings.title = title;
    activeTrip.settings.departureDate = departure;
    activeTrip.settings.returnDate = returnDate;
    activeTrip.settings.exchangeRate = rate;
    
    saveState();
    refreshAllViews();
    
    alert("旅行の設定を保存しました！");
  }
});

// Delete Current Trip
document.getElementById("btn-delete-current-trip").addEventListener("click", () => {
  const activeTrip = getActiveTrip();
  if (!activeTrip) return;

  if (confirm(`旅行「${activeTrip.settings.title || '未設定'}」のすべてのデータを完全に削除しますか？`)) {
    delete state.trips[state.activeTripId];
    
    const remainingIds = Object.keys(state.trips);
    if (remainingIds.length === 0) {
      initDefaultState();
    } else {
      state.activeTripId = remainingIds[0];
      saveState();
    }
    
    refreshAllViews();
    alert("旅行のデータを削除しました。");
    document.querySelector('.nav-item[data-target="view-home"]').click();
  }
});

// Reset All Data
document.getElementById("btn-reset-all").addEventListener("click", () => {
  if (confirm("本当にすべてのデータを削除してアプリを初期化しますか？すべての旅行データが消去されます。")) {
    localStorage.removeItem("tabimemo_state");
    initDefaultState();
    refreshAllViews();
    alert("アプリのデータをすべて初期化しました。");
    document.querySelector('.nav-item[data-target="view-home"]').click();
  }
});

// --- Multiple Trips Actions ---
const tripSelector = document.getElementById("trip-selector");
tripSelector.addEventListener("change", (e) => {
  state.activeTripId = e.target.value;
  saveState();
  
  const activeTrip = getActiveTrip();
  if (activeTrip && activeTrip.settings.departureDate) {
    activeScheduleDate = activeTrip.settings.departureDate;
  } else {
    activeScheduleDate = "";
  }
  
  refreshAllViews();
});

// Modal Actions
const addTripBtn = document.getElementById("btn-add-trip");
const newTripModal = document.getElementById("new-trip-modal");
const closeModalBtn = document.getElementById("btn-close-modal");

addTripBtn.addEventListener("click", () => {
  newTripModal.classList.add("active");
  const todayStr = new Date().toISOString().split("T")[0];
  document.getElementById("new-trip-departure").value = todayStr;
  document.getElementById("new-trip-return").value = todayStr;
});

closeModalBtn.addEventListener("click", () => {
  newTripModal.classList.remove("active");
});

newTripModal.addEventListener("click", (e) => {
  if (e.target === newTripModal) {
    newTripModal.classList.remove("active");
  }
});

// New Trip Form Submit
document.getElementById("new-trip-form").addEventListener("submit", (e) => {
  e.preventDefault();
  
  const title = document.getElementById("new-trip-title").value.trim();
  const departure = document.getElementById("new-trip-departure").value;
  const returnDate = document.getElementById("new-trip-return").value;
  const rate = parseFloat(document.getElementById("new-trip-rate").value);

  if (new Date(returnDate) < new Date(departure)) {
    alert("帰宅日は出発日以降の日付にしてください。");
    return;
  }

  if (title && departure && returnDate && !isNaN(rate)) {
    const newTripId = "trip_" + Date.now();
    state.trips[newTripId] = {
      id: newTripId,
      settings: {
        title: title,
        departureDate: departure,
        returnDate: returnDate,
        exchangeRate: rate
      },
      members: ["自分", "友達"],
      checklist: [...DEFAULT_CHECKLIST],
      schedule: [],
      expenses: []
    };
    
    state.activeTripId = newTripId;
    activeScheduleDate = departure;
    
    saveState();
    newTripModal.classList.remove("active");
    
    document.getElementById("new-trip-form").reset();
    
    refreshAllViews();
    alert("新しい旅行を作成しました！");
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

  const todayStr = new Date().toISOString().split("T")[0];
  document.getElementById("expense-date").value = todayStr;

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

  refreshAllViews();
});
