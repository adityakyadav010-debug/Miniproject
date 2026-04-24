// DOM Elements
const modalBackdrop = document.getElementById("modal-backdrop");
const textInput = document.getElementById("text");
const amountInput = document.getElementById("amount");
const dateInput = document.getElementById("transaction-date");
const categoryInput = document.getElementById("category");
const transactionList = document.getElementById("transaction-list");
const totalBalanceEl = document.getElementById("total-balance");
const totalIncomeEl = document.getElementById("total-income");
const totalExpenseEl = document.getElementById("total-expense");
const clearAllBtn = document.getElementById("clear-all-btn");
const pieChartCanvas = document.getElementById("pie-chart");
const lineChartCanvas = document.getElementById("line-chart");

let transactions = JSON.parse(localStorage.getItem('transactions')) || [];
let pieChart = null, lineChart = null;

// Helpers
const generateID = () => Date.now() + Math.floor(Math.random() * 1000000);
const escapeHtml = (text) => { const div = document.createElement('div'); div.textContent = text; return div.innerHTML; };
const formatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const formatterShort = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const getDate = (t) => t.date ? new Date(t.date) : new Date(parseInt(t.id.toString().substring(0, 13)));
const getCategory = (t) => t.category || "Uncategorized";

// Category Colors
const categoryColors = {
  "Salary": ["rgba(56, 161, 105, 0.8)", "rgba(56, 161, 105, 1)"],
  "Freelance": ["rgba(34, 197, 94, 0.8)", "rgba(34, 197, 94, 1)"],
  "Investment": ["rgba(49, 151, 149, 0.8)", "rgba(49, 151, 149, 1)"],
  "Business": ["rgba(59, 130, 246, 0.8)", "rgba(59, 130, 246, 1)"],
  "Other Income": ["rgba(147, 51, 234, 0.8)", "rgba(147, 51, 234, 1)"],
  "Food & Dining": ["rgba(229, 62, 62, 0.8)", "rgba(229, 62, 62, 1)"],
  "Shopping": ["rgba(236, 72, 153, 0.8)", "rgba(236, 72, 153, 1)"],
  "Transport": ["rgba(237, 137, 54, 0.8)", "rgba(237, 137, 54, 1)"],
  "Bills & Utilities": ["rgba(251, 191, 36, 0.8)", "rgba(251, 191, 36, 1)"],
  "Entertainment": ["rgba(168, 85, 247, 0.8)", "rgba(168, 85, 247, 1)"],
  "Healthcare": ["rgba(239, 68, 68, 0.8)", "rgba(239, 68, 68, 1)"],
  "Education": ["rgba(14, 165, 233, 0.8)", "rgba(14, 165, 233, 1)"],
  "Travel": ["rgba(20, 184, 166, 0.8)", "rgba(20, 184, 166, 1)"],
  "Other Expense": ["rgba(107, 114, 128, 0.8)", "rgba(107, 114, 128, 1)"],
  "Uncategorized": ["rgba(156, 163, 175, 0.8)", "rgba(156, 163, 175, 1)"]
};
const getColor = (cat) => categoryColors[cat] || ["rgba(156, 163, 175, 0.8)", "rgba(156, 163, 175, 1)"];

// Chart Options
const chartOptions = {
  pie: {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: { position: "bottom", labels: { padding: 15, font: { size: 12, weight: "500" }, boxWidth: 12 } },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
            const pct = total > 0 ? ((ctx.parsed || 0) / total * 100).toFixed(1) : 0;
            return `${ctx.label}: ${formatter.format(ctx.parsed || 0)} (${pct}%)`;
          }
        }
      }
    }
  },
  line: {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: { position: "bottom", labels: { padding: 10, font: { size: 11, weight: "500" }, boxWidth: 12 } },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${formatter.format(ctx.parsed.y)}`
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { callback: (v) => formatterShort.format(v) },
        grid: { color: "rgba(0, 0, 0, 0.05)" }
      },
      x: { grid: { display: false } }
    }
  }
};

// Functions
function addTransaction(type) {
  const text = textInput.value.trim();
  const amount = +amountInput.value;
  const category = categoryInput.value;
  const dateValue = dateInput.value;

  if (!text) { alert("Please enter a description."); textInput.focus(); return; }
  if (amount <= 0 || isNaN(amount)) { alert("Please enter a valid amount."); amountInput.focus(); return; }
  if (!category) { alert("Please select a category."); categoryInput.focus(); return; }
  if (!dateValue) { alert("Please select a date."); dateInput.focus(); return; }

  transactions.push({
    id: generateID(),
    text,
    amount,
    type,
    category,
    date: new Date(dateValue + 'T00:00:00').toISOString()
  });

  saveTransactions();
  updateDOM();
  [textInput, amountInput, dateInput, categoryInput].forEach(el => el.value = "");
  closeModal();
}

function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveTransactions();
  updateDOM();
}

function clearAllTransactions() {
  if (transactions.length && confirm("Are you sure you want to delete all transactions? This action cannot be undone.")) {
    transactions = [];
    saveTransactions();
    updateDOM();
  }
}

function saveTransactions() {
  localStorage.setItem('transactions', JSON.stringify(transactions));
}

function updateSummary() {
  const totals = transactions.reduce((acc, t) => {
    if (t.type === "credit") acc.income += t.amount;
    else acc.expense += t.amount;
    return acc;
  }, { income: 0, expense: 0 });

  totalBalanceEl.textContent = formatter.format(totals.income - totals.expense);
  totalIncomeEl.textContent = formatter.format(totals.income);
  totalExpenseEl.textContent = formatter.format(totals.expense);
}

function renderTransactionList() {
  transactionList.innerHTML = "";
  
  if (transactions.length === 0) {
    transactionList.innerHTML = '<li class="placeholder">No transactions yet.<br><small>Add your first transaction to get started!</small></li>';
    clearAllBtn.style.display = 'none';
    return;
  }

  clearAllBtn.style.display = 'block';
  [...transactions].reverse().forEach(t => {
    const item = document.createElement("li");
    item.classList.add("transaction-item");
    const isCredit = t.type === "credit";
    const category = getCategory(t);
    item.innerHTML = `
      <div>
        <span>${escapeHtml(t.text)}</span>
        <small style="display: block; color: var(--text-gray-500); margin-top: 0.25rem; font-size: 0.875rem;">${escapeHtml(category)}</small>
      </div>
      <div class="transaction-details">
        <span class="${isCredit ? 'text-green' : 'text-red'}">
          ${isCredit ? '+' : '-'}${formatter.format(t.amount)}
        </span>
        <button class="delete-btn" onclick="deleteTransaction(${t.id})" aria-label="Delete">&times;</button>
      </div>
    `;
    transactionList.appendChild(item);
  });
}

function updatePieChart() {
  const categoryMap = new Map();
  transactions.forEach(t => {
    const cat = getCategory(t);
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + t.amount);
  });

  if (categoryMap.size === 0) {
    if (pieChart) { pieChart.destroy(); pieChart = null; }
    return;
  }

  const sorted = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const labels = sorted.map(([cat]) => cat);
  const data = sorted.map(([, amt]) => amt);
  const colors = ["rgba(56, 161, 105, 0.8)", "rgba(229, 62, 62, 0.8)", "rgba(49, 151, 149, 0.8)", "rgba(237, 137, 54, 0.8)", "rgba(147, 51, 234, 0.8)", "rgba(59, 130, 246, 0.8)", "rgba(236, 72, 153, 0.8)", "rgba(34, 197, 94, 0.8)", "rgba(251, 191, 36, 0.8)", "rgba(168, 85, 247, 0.8)"];
  const borders = colors.map(c => c.replace('0.8', '1'));

  if (pieChart) pieChart.destroy();
  if (pieChartCanvas) {
    pieChart = new Chart(pieChartCanvas.getContext("2d"), {
      type: "pie",
      data: { labels, datasets: [{ data, backgroundColor: colors.slice(0, labels.length), borderColor: borders.slice(0, labels.length), borderWidth: 2 }] },
      options: chartOptions.pie
    });
  }
}

function updateLineChart() {
  if (lineChart) lineChart.destroy();
  if (!lineChartCanvas || transactions.length === 0) return;

  const sorted = [...transactions].sort((a, b) => getDate(a) - getDate(b));
  const dateMap = new Map();
  
  sorted.forEach(t => {
    const date = getDate(t);
    const dateKey = date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
    if (!dateMap.has(dateKey)) dateMap.set(dateKey, { dateObj: date, categories: new Map() });
    const cat = getCategory(t);
    const catMap = dateMap.get(dateKey).categories;
    catMap.set(cat, (catMap.get(cat) || 0) + t.amount);
  });

  const sortedDates = Array.from(dateMap.entries()).sort((a, b) => a[1].dateObj - b[1].dateObj).map(([key]) => key);
  const categoryTotals = new Map();
  transactions.forEach(t => {
    const cat = getCategory(t);
    categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + t.amount);
  });

  const topCategories = Array.from(categoryTotals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([cat]) => cat);
  const datasets = topCategories.map(cat => {
    const data = sortedDates.map(dateKey => {
      const dateData = dateMap.get(dateKey);
      return dateData?.categories.has(cat) ? dateData.categories.get(cat) : 0;
    });
    const [bg, border] = getColor(cat);
    return { label: cat, data, borderColor: border, backgroundColor: bg, borderWidth: 2, fill: false, tension: 0.4, pointRadius: 4, pointHoverRadius: 6 };
  });

  lineChart = new Chart(lineChartCanvas.getContext("2d"), {
    type: "line",
    data: { labels: sortedDates, datasets },
    options: chartOptions.line
  });
}

function updateCharts() {
  updatePieChart();
  updateLineChart();
}

function updateDOM() {
  updateSummary();
  renderTransactionList();
  updateCharts();
}

function openModal() {
  if (dateInput) {
    const today = new Date();
    dateInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  }
  modalBackdrop.classList.remove("hidden");
}

function closeModal() {
  if (dateInput) dateInput.value = "";
  modalBackdrop.classList.add("hidden");
}

// Event Listeners
document.getElementById("add-transaction-btn")?.addEventListener("click", openModal);
document.getElementById("close-modal-btn")?.addEventListener("click", closeModal);
modalBackdrop?.addEventListener("click", (e) => { if (e.target === modalBackdrop) closeModal(); });

const USE_AI_API = true; 
const AI_API_KEY = 'AIzaSyBg2HI1r36EhiHqYEyRYEYw7rc0DWq8-xo'; 
const AI_API_URL = 'https://generativelanguage.googleapis.com';

// Helper to get financial data
const getFinancialData = () => {
  const totals = transactions.reduce((acc, t) => {C
    acc[t.type === "credit" ? "income" : "expense"] += t.amount;
    return acc;
  }, { income: 0, expense: 0 });
  const categoryMap = new Map();
  transactions.filter(t => t.type === "debit").forEach(t => {
    const cat = getCategory(t);
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + t.amount);
  });
  return { totals, categoryMap, balance: totals.income - totals.expense };
};

// AI Responses - Consolidated
const aiResponses = {
  summary: () => {
    if (transactions.length === 0) return "📊 <strong>Summary:</strong><br>No transactions yet. Start adding your income and expenses!";
    const { totals, balance, categoryMap } = getFinancialData();
    const topExpense = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1])[0];
    return `📊 <strong>Financial Summary:</strong><br><br>💰 Income: ${formatter.format(totals.income)}<br>💸 Expenses: ${formatter.format(totals.expense)}<br>💵 Balance: <strong>${formatter.format(balance)}</strong><br>📉 Ratio: ${totals.income > 0 ? ((totals.expense / totals.income) * 100).toFixed(1) : 0}%${topExpense ? `<br>🔝 Top: <strong>${topExpense[0]}</strong> (${formatter.format(topExpense[1])})` : ''}`;
  },
  tips: () => {
    if (transactions.length === 0) return "💡 <strong>Tips:</strong><br>Start tracking expenses for personalized advice!";
    const { totals, balance, categoryMap } = getFinancialData();
    const ratio = totals.income > 0 ? totals.expense / totals.income : 1;
    const topExpense = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1])[0];
    let tips = `💡 <strong>Budgeting Tips:</strong><br><br>`;
    if (balance < 0) tips += `⚠️ <strong>Spending exceeds income!</strong><br>• Cut unnecessary expenses<br>• Increase income sources<br>• Build emergency fund<br>`;
    else if (ratio > 0.8) tips += `⚠️ <strong>High ratio (${(ratio * 100).toFixed(1)}%)</strong><br>• Keep expenses <70%<br>• Save 20%+ of income<br>• Track small expenses<br>`;
    else if (ratio < 0.5) tips += `✅ <strong>Great savings!</strong><br>• Consider investing<br>• Build 3-6 month fund<br>• Set financial goals<br>`;
    else tips += `✅ <strong>Good balance!</strong><br>• Track regularly<br>• Set category limits<br>• Review monthly<br>`;
    if (topExpense && topExpense[1] > totals.expense * 0.3) tips += `<br>💡 Review "${topExpense[0]}" - your biggest expense category.`;
    return tips;
  },
  analysis: () => {
    if (transactions.length === 0) return "📈 <strong>Analysis:</strong><br>Add transactions to see spending patterns!";
    const { categoryMap } = getFinancialData();
    const sorted = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]);
    const totalExpense = sorted.reduce((sum, [, amt]) => sum + amt, 0);
    let analysis = `📈 <strong>Spending Analysis:</strong><br><br>📊 Transactions: ${transactions.length}<br>💸 Total: ${formatter.format(totalExpense)}<br><br><strong>Top Categories:</strong><br>`;
    sorted.slice(0, 5).forEach(([cat, amt], idx) => {
      analysis += `${idx + 1}. ${cat}: ${formatter.format(amt)} (${totalExpense > 0 ? ((amt / totalExpense) * 100).toFixed(1) : 0}%)<br>`;
    });
    const recent = transactions.filter(t => t.type === "debit").slice(-5);
    if (recent.length) {
      analysis += `<br><strong>Recent:</strong><br>`;
      recent.forEach(t => analysis += `• ${t.text}: ${formatter.format(t.amount)}<br>`);
    }
    return analysis;
  },
  suggestions: () => {
    if (transactions.length === 0) return "🎯 <strong>Suggestions:</strong><br>Add transactions for personalized suggestions!";
    const { totals, balance, categoryMap } = getFinancialData();
    const topExpense = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1])[0];
    let sug = `🎯 <strong>Suggestions:</strong><br><br>`;
    if (balance < 0) sug += `1. Reduce spending by ${formatter.format(Math.abs(balance))}<br>`;
    if (topExpense && topExpense[1] > totals.expense * 0.25) sug += `2. Review "${topExpense[0]}" (${((topExpense[1] / totals.expense) * 100).toFixed(1)}%)<br>`;
    if (totals.income > 0 && totals.expense / totals.income < 0.5) sug += `3. Consider investing ${formatter.format(totals.income * 0.2)}/month<br>`;
    sug += `4. Track weekly<br>5. Set category limits`;
    return sug;
  }
};

// Handle questions (local or API)
async function handleAIQuestion(question) {
  const q = question.toLowerCase().trim();
  
  // Use API if enabled
  if (USE_AI_API && AI_API_KEY) {
    try {
      updateAIResponse('🤔 Connecting to AI...');
      const financialData = getFinancialData();
      const dataSummary = {
        totalIncome: formatter.format(financialData.totals.income),
        totalExpense: formatter.format(financialData.totals.expense),
        balance: formatter.format(financialData.balance),
        topCategories: Array.from(financialData.categoryMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([cat, amt]) => `${cat}: ${formatter.format(amt)}`)
      };
      
      const response = await fetch(AI_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${AI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [{
            role: 'system',
            content: `You are a helpful financial advisor. The user has these financial stats: Income: ${dataSummary.totalIncome}, Expenses: ${dataSummary.totalExpense}, Balance: ${dataSummary.balance}. Top categories: ${dataSummary.topCategories.join(', ')}. Provide concise, actionable advice in HTML format with <br> tags.`
          }, {
            role: 'user',
            content: question
          }],
          max_tokens: 300,
          temperature: 0.7
        })
      });
      
      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }
      
      const data = await response.json();
      const aiResponse = data.choices[0]?.message?.content || aiResponses.summary();
      return aiResponse.replace(/\n/g, '<br>'); // Convert newlines to HTML
    } catch (e) {
      console.error('API Error:', e);
      return `⚠️ <strong>API Error:</strong> ${e.message}<br><br>Falling back to local analysis:<br><br>${aiResponses.summary()}`;
    }
  }
  
  // Local responses
  if (q.includes('balance') || q.includes('total')) return aiResponses.summary();
  if (q.includes('tip') || q.includes('advice') || q.includes('help')) return aiResponses.tips();
  if (q.includes('analysis') || q.includes('analyze') || q.includes('spending')) return aiResponses.analysis();
  if (q.includes('suggest') || q.includes('recommend')) return aiResponses.suggestions();
  if (q.includes('category')) {
    const { categoryMap } = getFinancialData();
    const sorted = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]);
    return `📂 <strong>Categories:</strong><br><br>${sorted.map(([cat, amt]) => `• ${cat}: ${formatter.format(amt)}`).join('<br>')}` || "No categories found.";
  }
  if (q.includes('income')) {
    const income = transactions.filter(t => t.type === "credit").reduce((sum, t) => sum + t.amount, 0);
    return `💰 <strong>Income:</strong> ${formatter.format(income)} (${transactions.filter(t => t.type === "credit").length} transactions)`;
  }
  if (q.includes('expense') || q.includes('spend')) {
    const expense = transactions.filter(t => t.type === "debit").reduce((sum, t) => sum + t.amount, 0);
    return `💸 <strong>Expenses:</strong> ${formatter.format(expense)} (${transactions.filter(t => t.type === "debit").length} transactions)`;
  }
  return `🤔 Here's your summary:<br><br>${aiResponses.summary()}`;
}

const updateAIResponse = (content) => {
  const el = document.getElementById('ai-response');
  if (el) { el.innerHTML = `<p>${content}</p>`; el.scrollTop = 0; }
};

// AI Popup Event Listeners
const aiBtn = document.getElementById('ai-btn');
const aiPopup = document.getElementById('ai-popup');
const closeAiBtn = document.getElementById('close-ai-btn');
const aiQuestionInput = document.getElementById('ai-question');
const aiAskBtn = document.getElementById('ai-ask-btn');

if (aiBtn && aiPopup) {
  aiBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    aiPopup.classList.toggle('show');
    aiPopup.setAttribute('aria-hidden', aiPopup.classList.contains('show') ? 'false' : 'true');
  });
  document.addEventListener('click', (ev) => {
    if (!aiPopup.contains(ev.target) && ev.target !== aiBtn) {
      aiPopup.classList.remove('show');
      aiPopup.setAttribute('aria-hidden', 'true');
    }
  });
  closeAiBtn?.addEventListener('click', () => {
    aiPopup.classList.remove('show');
    aiPopup.setAttribute('aria-hidden', 'true');
  });

  // Quick action buttons
  document.querySelectorAll('.ai-action-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      if (aiResponses[action]) updateAIResponse(aiResponses[action]());
    });
  });

  // Ask button (supports async API)
  aiAskBtn?.addEventListener('click', async () => {
    const question = aiQuestionInput?.value.trim();
    if (question) {
      updateAIResponse('🤔 Thinking...');
      const response = await handleAIQuestion(question);
      updateAIResponse(response);
      aiQuestionInput.value = '';
    }
  });

  // Enter key in input
  aiQuestionInput?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      aiAskBtn?.click();
    }
  });
}

document.getElementById("add-income-btn")?.addEventListener("click", (e) => { e.preventDefault(); addTransaction("credit"); });
document.getElementById("add-expense-btn")?.addEventListener("click", (e) => { e.preventDefault(); addTransaction("debit"); });
clearAllBtn?.addEventListener("click", clearAllTransactions);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modalBackdrop.classList.contains("hidden")) closeModal(); });

updateDOM();