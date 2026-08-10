"use strict";

// unit data
const categories = {
  length: {
    label: "Length",
    units: {
      mm: { label: "Millimeters", symbol: "mm", factor: 0.001 },
      cm: { label: "Centimeters", symbol: "cm", factor: 0.01 },
      m: { label: "Meters", symbol: "m", factor: 1 },
      km: { label: "Kilometers", symbol: "km", factor: 1000 },
      in: { label: "Inches", symbol: "in", factor: 0.0254 },
      ft: { label: "Feet", symbol: "ft", factor: 0.3048 },
      yd: { label: "Yards", symbol: "yd", factor: 0.9144 },
      mi: { label: "Miles", symbol: "mi", factor: 1609.344 },
    },
    defaultFrom: "cm",
    defaultTo: "in",
  },
  weight: {
    label: "Weight",
    units: {
      mg: { label: "Milligrams", symbol: "mg", factor: 0.001 },
      g: { label: "Grams", symbol: "g", factor: 1 },
      kg: { label: "Kilograms", symbol: "kg", factor: 1000 },
      oz: { label: "Ounces", symbol: "oz", factor: 28.3495 },
      lb: { label: "Pounds", symbol: "lb", factor: 453.592 },
      st: { label: "Stone", symbol: "st", factor: 6350.29 },
      t: { label: "Tonnes", symbol: "t", factor: 1000000 },
    },
    defaultFrom: "kg",
    defaultTo: "lb",
  },
  temperature: {
    label: "Temperature",
    units: {
      c: { label: "Celsius", symbol: "°C" },
      f: { label: "Fahrenheit", symbol: "°F" },
      k: { label: "Kelvin", symbol: "K" },
    },
    defaultFrom: "c",
    defaultTo: "f",
  },
  volume: {
    label: "Volume",
    units: {
      ml: { label: "Milliliters", symbol: "ml", factor: 0.001 },
      l: { label: "Liters", symbol: "l", factor: 1 },
      m3: { label: "Cubic Meters", symbol: "m³", factor: 1000 },
      tsp: { label: "Teaspoons", symbol: "tsp", factor: 0.00492892 },
      tbsp: { label: "Tablespoons", symbol: "tbsp", factor: 0.0147868 },
      floz: {
        label: "Fluid Ounces",
        symbol: "fl oz",
        factor: 0.0295735,
      },
      cup: { label: "Cups", symbol: "cup", factor: 0.236588 },
      pt: { label: "Pints", symbol: "pt", factor: 0.473176 },
      qt: { label: "Quarts", symbol: "qt", factor: 0.946353 },
      gal: { label: "Gallons", symbol: "gal", factor: 3.78541 },
    },
    defaultFrom: "l",
    defaultTo: "gal",
  },
};
const CATEGORY_ORDER = ["length", "weight", "temperature", "volume"];

const tempSlope = {
  "c-f": 9 / 5,
  "f-c": 5 / 9,
  "c-k": 1,
  "k-c": 1,
  "f-k": 5 / 9,
  "k-f": 9 / 5,
  "c-c": 1,
  "f-f": 1,
  "k-k": 1,
};

function toBase(value, categoryKey, unitKey) {
  if (categoryKey === "temperature") {
    if (unitKey === "c") return value;
    if (unitKey === "f") return ((value - 32) * 5) / 9;
    if (unitKey === "k") return value - 273.15;
  }
  return value * categories[categoryKey].units[unitKey].factor;
}
function fromBase(value, categoryKey, unitKey) {
  if (categoryKey === "temperature") {
    if (unitKey === "c") return value;
    if (unitKey === "f") return (value * 9) / 5 + 32;
    if (unitKey === "k") return value + 273.15;
  }
  return value / categories[categoryKey].units[unitKey].factor;
}
function convert(value, categoryKey, fromUnit, toUnit) {
  return fromBase(toBase(value, categoryKey, fromUnit), categoryKey, toUnit);
}

function formatNumber(n) {
  if (!isFinite(n)) return "—";
  const rounded = Math.round(n * 100000) / 100000;
  return rounded.toString();
}

let activeCategory = "length";
let lastEdited = "from";
const history = [];

// DOM
const tabsEl = document.getElementById("tabs"),
  fromField = document.getElementById("fromField"),
  toField = document.getElementById("toField"),
  fromValue = document.getElementById("fromValue"),
  toValue = document.getElementById("toValue"),
  fromUnit = document.getElementById("fromUnit"),
  toUnit = document.getElementById("toUnit"),
  swapBtn = document.getElementById("swapBtn"),
  errorMsg = document.getElementById("errorMsg"),
  tbSheet = document.getElementById("tbSheet"),
  tbScale = document.getElementById("tbScale"),
  tbRev = document.getElementById("tbRev"),
  logList = document.getElementById("logList"),
  clearLogBtn = document.getElementById("clearLog");

function renderTabs() {
  tabsEl.innerHTML = "";
  CATEGORY_ORDER.forEach((key) => {
    const btn = document.createElement("button");
    btn.className = "tab" + (key === activeCategory ? " active" : "");
    btn.textContent = categories[key].label;
    btn.setAttribute("role", "tab");
    btn.setAttribute(
      "aria-selected",
      key === activeCategory ? "true" : "false",
    );
    btn.addEventListener("click", () => switchCategory(key));
    tabsEl.appendChild(btn);
  });
}

function switchCategory(key) {
  activeCategory = key;
  const cat = categories[key];
  populateUnitSelect(fromUnit, cat, cat.defaultFrom);
  populateUnitSelect(toUnit, cat, cat.defaultTo);
  fromValue.value = "";
  toValue.value = "";
  lastEdited = "from";
  clearError();
  renderTabs();
  updateTitleBlock(null, null);
}

function populateUnitSelect(selectEl, cat, defaultKey) {
  selectEl.innerHTML = "";
  Object.keys(cat.units).forEach((key) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = `${cat.units[key].label} (${cat.units[key].symbol})`;
    if (key === defaultKey) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

// Validation
function parseInput(raw) {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: false, empty: true };
  if (!/^-?\d*\.?\d+$/.test(trimmed)) {
    return { ok: false, message: "Enter a valid number." };
  }
  const num = parseFloat(trimmed);
  if (activeCategory !== "temperature" && num < 0) {
    return { ok: false, message: "This unit can't be negative." };
  }
  if (activeCategory === "temperature") {
    const unitKey = lastEdited === "from" ? fromUnit.value : toUnit.value;
    const celsius = toBase(num, "temperature", unitKey);
    if (celsius < -273.15) {
      return {
        ok: false,
        message: "That's below absolute zero (-273.15°C).",
      };
    }
  }
  return { ok: true, value: num };
}

function showError(field, message) {
  field.classList.add("invalid");
  errorMsg.textContent = message;
}
function clearError() {
  fromField.classList.remove("invalid");
  toField.classList.remove("invalid");
  errorMsg.textContent = "";
}

// Recompute
function recompute(source) {
  clearError();
  const sourceField = source === "from" ? fromField : toField;
  const sourceInput = source === "from" ? fromValue : toValue;
  const targetInput = source === "from" ? toValue : fromValue;
  const targetField = source === "from" ? toField : fromField;
  const sourceUnit = source === "from" ? fromUnit.value : toUnit.value;
  const targetUnit = source === "from" ? toUnit.value : fromUnit.value;

  const result = parseInput(sourceInput.value);
  if (!result.ok) {
    targetInput.value = "";
    updateTitleBlock(null, null);
    if (!result.empty) showError(sourceField, result.message);
    return;
  }

  const converted = convert(
    result.value,
    activeCategory,
    sourceUnit,
    targetUnit,
  );
  targetInput.value = formatNumber(converted);
  targetField.classList.remove("pulse");
  void targetField.offsetWidth;
  targetField.classList.add("pulse");

  const fromVal = source === "from" ? result.value : converted;
  const toVal = source === "from" ? converted : result.value;
  updateTitleBlock(fromVal, toVal);
}

function updateTitleBlock(fromVal, toVal) {
  const cat = categories[activeCategory];
  const idx = CATEGORY_ORDER.indexOf(activeCategory) + 1;
  tbSheet.textContent = `${cat.label.toUpperCase()} — ${idx}/${CATEGORY_ORDER.length}`;

  let scaleText = "—";
  if (activeCategory === "temperature") {
    const key = `${fromUnit.value}-${toUnit.value}`;
    const slope = tempSlope[key];
    if (slope)
      scaleText = `Δ1 ${cat.units[fromUnit.value].symbol} = Δ${formatNumber(slope)} ${cat.units[toUnit.value].symbol}`;
  } else {
    const ratio = convert(1, activeCategory, fromUnit.value, toUnit.value);
    scaleText = `1 ${cat.units[fromUnit.value].symbol} = ${formatNumber(ratio)} ${cat.units[toUnit.value].symbol}`;
  }
  tbScale.textContent = scaleText;
  tbRev.textContent = String(history.length).padStart(3, "0");
}

// Log
function logConversion(fromVal, fromSym, toVal, toSym) {
  const now = new Date();
  const time = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  history.unshift({
    time,
    category: categories[activeCategory].label,
    text: `${formatNumber(fromVal)} ${fromSym} → ${formatNumber(toVal)} ${toSym}`,
  });
  if (history.length > 50) history.pop();
  renderLog();
  tbRev.textContent = String(history.length).padStart(3, "0");
}

function renderLog() {
  if (history.length === 0) {
    logList.innerHTML = `<div class="log-empty">No conversions logged yet. Enter a value above to get started.</div>`;
    return;
  }
  logList.innerHTML = "";
  history.forEach((entry) => {
    const row = document.createElement("div");
    row.className = "log-entry";
    row.innerHTML = `
        <span class="log-time">${entry.time}</span>
        <span class="log-body"><span class="log-cat">${entry.category}</span> — ${entry.text}</span>
      `;
    logList.appendChild(row);
  });
}

function logIfValid(source) {
  const sourceInput = source === "from" ? fromValue : toValue,
    targetInput = source === "from" ? toValue : fromValue,
    sourceUnit = source === "from" ? fromUnit.value : toUnit.value,
    targetUnit = source === "from" ? toUnit.value : fromUnit.value;
  cat = categories[activeCategory];
  result = parseInput(sourceInput.value);
  if (!result.ok || targetInput.value === "") return;
  const fromVal =
    source === "from" ? result.value : parseFloat(targetInput.value);
  const toVal =
    source === "from" ? parseFloat(targetInput.value) : result.value;
  logConversion(
    fromVal,
    cat.units[sourceUnit].symbol,
    toVal,
    cat.units[targetUnit].symbol,
  );
}

// event
fromValue.addEventListener("input", () => {
  lastEdited = "from";
  recompute("from");
});
toValue.addEventListener("input", () => {
  lastEdited = "to";
  recompute("to");
});
fromValue.addEventListener("blur", () => logIfValid("from"));
toValue.addEventListener("blur", () => logIfValid("to"));

fromUnit.addEventListener("change", () => recompute(lastEdited));
toUnit.addEventListener("change", () => recompute(lastEdited));

swapBtn.addEventListener("click", () => {
  const tmpUnit = fromUnit.value;
  fromUnit.value = toUnit.value;
  toUnit.value = tmpUnit;
  const tmpVal = fromValue.value;
  fromValue.value = toValue.value;
  toValue.value = tmpVal;
  lastEdited = lastEdited === "from" ? "to" : "from";
  recompute(lastEdited === "from" ? "to" : "from");
});

clearLogBtn.addEventListener("click", () => {
  history.length = 0;
  renderLog();
  tbRev.textContent = "000";
});

// initialization
renderTabs();
switchCategory("length");
renderLog();
