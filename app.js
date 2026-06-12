const els = {
  startDate: document.querySelector("#startDate"),
  endDate: document.querySelector("#endDate"),
  staffCount: document.querySelector("#staffCount"),
  staffNames: document.querySelector("#staffNames"),
  workDays: document.querySelector("#workDays"),
  offDays: document.querySelector("#offDays"),
  maxRepeat: document.querySelector("#maxRepeat"),
  rotationOffset: document.querySelector("#rotationOffset"),
  assignSurplus: document.querySelector("#assignSurplus"),
  highlightWeekends: document.querySelector("#highlightWeekends"),
  shiftCount: document.querySelector("#shiftCount"),
  shiftRows: document.querySelector("#shiftRows"),
  generateBtn: document.querySelector("#generateBtn"),
  excelBtn: document.querySelector("#excelBtn"),
  pdfBtn: document.querySelector("#pdfBtn"),
  message: document.querySelector("#message"),
  rosterTable: document.querySelector("#rosterTable"),
  summaryTable: document.querySelector("#summaryTable"),
  summaryStrip: document.querySelector("#summaryStrip"),
  rosterMeta: document.querySelector("#rosterMeta"),
  summaryMeta: document.querySelector("#summaryMeta"),
};

const defaultShiftNames = ["Day shift", "Night shift", "Evening shift", "Morning shift", "Relief shift", "Late shift", "Standby shift", "Cover shift"];
const defaultShiftTimes = [
  ["08:00", "16:00"],
  ["16:00", "00:00"],
  ["00:00", "08:00"],
  ["06:00", "14:00"],
  ["14:00", "22:00"],
  ["22:00", "06:00"],
  ["09:00", "17:00"],
  ["12:00", "20:00"],
];
const defaultShiftColors = ["#1f78b4", "#6b5fd2", "#18835f", "#c77b20", "#b84242", "#58707c", "#7b6f37", "#9b4d83"];
const dayFormatter = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dateFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

let latestRoster = null;

function toISODate(date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatTime(value) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function setMessage(text, type = "info") {
  els.message.textContent = text;
  els.message.className = `message ${type}`;
}

function initDates() {
  const today = new Date();
  els.startDate.value = toISODate(today);
  els.endDate.value = toISODate(addDays(today, 13));
}

function syncStaffInputs() {
  const count = clampNumber(els.staffCount.value, 1, 80);
  const existing = Array.from(els.staffNames.querySelectorAll("input")).map((input) => input.value.trim());
  els.staffNames.innerHTML = "";

  for (let i = 0; i < count; i += 1) {
    const label = document.createElement("label");
    label.textContent = `Staff ${i + 1}`;

    const input = document.createElement("input");
    input.type = "text";
    input.value = existing[i] || `Staff ${i + 1}`;
    input.dataset.staffIndex = String(i);
    input.autocomplete = "off";

    label.append(input);
    els.staffNames.append(label);
  }
}

function syncShiftInputs() {
  const count = clampNumber(els.shiftCount.value, 1, 8);
  const existing = Array.from(els.shiftRows.querySelectorAll(".shift-row")).map((row) => ({
    name: row.querySelector('[data-field="name"]').value.trim(),
    start: row.querySelector('[data-field="start"]').value,
    end: row.querySelector('[data-field="end"]').value,
    required: row.querySelector('[data-field="required"]').value,
    color: row.querySelector('[data-field="color"]').value,
  }));
  els.shiftRows.innerHTML = "";

  for (let i = 0; i < count; i += 1) {
    const row = document.createElement("div");
    row.className = "shift-row";

    const nameLabel = document.createElement("label");
    nameLabel.textContent = `Shift ${i + 1}`;
    const name = document.createElement("input");
    name.type = "text";
    name.dataset.field = "name";
    name.value = existing[i]?.name || defaultShiftNames[i] || `Shift ${i + 1}`;
    nameLabel.append(name);

    const startLabel = document.createElement("label");
    startLabel.textContent = "Start";
    const start = document.createElement("input");
    start.type = "time";
    start.dataset.field = "start";
    start.value = existing[i]?.start || defaultShiftTimes[i]?.[0] || "08:00";
    startLabel.append(start);

    const endLabel = document.createElement("label");
    endLabel.textContent = "End";
    const end = document.createElement("input");
    end.type = "time";
    end.dataset.field = "end";
    end.value = existing[i]?.end || defaultShiftTimes[i]?.[1] || "16:00";
    endLabel.append(end);

    const requiredLabel = document.createElement("label");
    requiredLabel.textContent = "Needed";
    const required = document.createElement("input");
    required.type = "number";
    required.min = "1";
    required.max = "40";
    required.dataset.field = "required";
    required.value = existing[i]?.required || "1";
    requiredLabel.append(required);

    const colorLabel = document.createElement("label");
    colorLabel.textContent = "Color";
    const color = document.createElement("input");
    color.type = "color";
    color.dataset.field = "color";
    color.value = existing[i]?.color || defaultShiftColors[i] || "#126b57";
    colorLabel.append(color);

    row.append(nameLabel, startLabel, endLabel, requiredLabel, colorLabel);
    els.shiftRows.append(row);
  }
}

function clampNumber(value, min, max) {
  const numeric = Number.parseInt(value, 10);
  if (Number.isNaN(numeric)) return min;
  return Math.min(max, Math.max(min, numeric));
}

function getConfig() {
  const staff = Array.from(els.staffNames.querySelectorAll("input"))
    .map((input, index) => input.value.trim() || `Staff ${index + 1}`)
    .map((name, index, names) => {
      const duplicatesBefore = names.slice(0, index).filter((item) => item === name).length;
      return duplicatesBefore ? `${name} ${duplicatesBefore + 1}` : name;
    });

  const shifts = Array.from(els.shiftRows.querySelectorAll(".shift-row")).map((row, index) => {
    const name = row.querySelector('[data-field="name"]').value.trim() || `Shift ${index + 1}`;
    const start = row.querySelector('[data-field="start"]').value;
    const end = row.querySelector('[data-field="end"]').value;
    const required = clampNumber(row.querySelector('[data-field="required"]').value, 1, 40);
    const color = normalizeColor(row.querySelector('[data-field="color"]').value, defaultShiftColors[index] || "#126b57");
    return { name, start, end, required, color };
  });

  return {
    staff,
    shifts,
    workDays: clampNumber(els.workDays.value, 1, 31),
    offDays: clampNumber(els.offDays.value, 1, 31),
    maxRepeat: clampNumber(els.maxRepeat.value, 1, 10),
    rotationOffset: clampNumber(els.rotationOffset.value, 0, 31),
    assignSurplus: els.assignSurplus.checked,
    highlightWeekends: els.highlightWeekends.checked,
    start: els.startDate.value,
    end: els.endDate.value,
  };
}

function normalizeColor(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function validateConfig(config) {
  if (!config.start || !config.end) return "Select both a start date and end date.";
  if (parseLocalDate(config.end) < parseLocalDate(config.start)) return "End date must be the same as or later than the start date.";
  if (!config.staff.length) return "Add at least one staff member.";
  if (!config.shifts.length) return "Add at least one shift.";
  if (config.staff.length > 80) return "Use 80 staff or fewer for this local generator.";
  return "";
}

function buildRoster(config) {
  const start = parseLocalDate(config.start);
  const end = parseLocalDate(config.end);
  const cycleLength = config.workDays + config.offDays;
  const shiftTotals = Array(config.shifts.length).fill(0);
  const requiredTotals = Array(config.shifts.length).fill(0);
  const staffStats = config.staff.map((name) => ({
    name,
    working: 0,
    off: 0,
    standby: 0,
    shifts: Array(config.shifts.length).fill(0),
  }));
  const lastShift = Array(config.staff.length).fill(null);
  const shiftStreak = Array(config.staff.length).fill(0);
  const rows = [];

  for (let date = new Date(start), dayIndex = 0; date <= end; date = addDays(date, 1), dayIndex += 1) {
    const assignments = Array(config.staff.length).fill(null);
    const workingIndexes = [];
    const dailyShiftCounts = Array(config.shifts.length).fill(0);

    config.staff.forEach((_, staffIndex) => {
      const phase = Math.floor((staffIndex * cycleLength) / config.staff.length);
      const cycleDay = (dayIndex + phase + config.rotationOffset) % cycleLength;
      const isOff = cycleDay >= config.workDays;

      if (isOff) {
        staffStats[staffIndex].off += 1;
        assignments[staffIndex] = { type: "off" };
        lastShift[staffIndex] = null;
        shiftStreak[staffIndex] = 0;
      } else {
        staffStats[staffIndex].working += 1;
        workingIndexes.push(staffIndex);
      }
    });

    const available = new Set(rotateArray(workingIndexes, dayIndex % Math.max(workingIndexes.length, 1)));
    const requiredSlots = buildRequiredSlots(config.shifts, dayIndex);

    requiredSlots.forEach((shiftIndex) => {
      const staffIndex = chooseStaffForShift(shiftIndex, Array.from(available), staffStats, lastShift, shiftStreak, config.maxRepeat, dayIndex);
      if (staffIndex === null) return;

      assignShift(staffIndex, shiftIndex, assignments, staffStats, shiftTotals, dailyShiftCounts, lastShift, shiftStreak);
      available.delete(staffIndex);
    });

    if (config.assignSurplus) {
      Array.from(available).forEach((staffIndex) => {
        const shiftIndex = chooseShiftForStaff(staffIndex, staffStats, shiftTotals, dailyShiftCounts, lastShift, shiftStreak, config);
        assignShift(staffIndex, shiftIndex, assignments, staffStats, shiftTotals, dailyShiftCounts, lastShift, shiftStreak);
        available.delete(staffIndex);
      });
    } else {
      Array.from(available).forEach((staffIndex) => {
        assignments[staffIndex] = { type: "standby" };
        staffStats[staffIndex].standby += 1;
        lastShift[staffIndex] = null;
        shiftStreak[staffIndex] = 0;
        available.delete(staffIndex);
      });
    }

    config.shifts.forEach((shift, shiftIndex) => {
      requiredTotals[shiftIndex] += shift.required;
    });

    const shortages = dailyShiftCounts.map((count, shiftIndex) => {
      const required = config.shifts[shiftIndex].required;
      return Math.max(0, required - count);
    });

    rows.push({
      date: new Date(date),
      assignments,
      dailyShiftCounts,
      shortages,
      isWeekend: date.getDay() === 0 || date.getDay() === 6,
    });
  }

  return {
    config,
    rows,
    staffStats,
    shiftTotals,
    requiredTotals,
    totalDays: rows.length,
  };
}

function buildRequiredSlots(shifts, dayIndex) {
  const slots = [];
  shifts.forEach((shift, shiftIndex) => {
    for (let i = 0; i < shift.required; i += 1) {
      slots.push(shiftIndex);
    }
  });
  return rotateArray(slots, dayIndex % Math.max(slots.length, 1));
}

function assignShift(staffIndex, shiftIndex, assignments, staffStats, shiftTotals, dailyShiftCounts, lastShift, shiftStreak) {
  assignments[staffIndex] = { type: "shift", shiftIndex };
  staffStats[staffIndex].shifts[shiftIndex] += 1;
  shiftTotals[shiftIndex] += 1;
  dailyShiftCounts[shiftIndex] += 1;

  if (lastShift[staffIndex] === shiftIndex) {
    shiftStreak[staffIndex] += 1;
  } else {
    lastShift[staffIndex] = shiftIndex;
    shiftStreak[staffIndex] = 1;
  }
}

function chooseStaffForShift(shiftIndex, candidates, staffStats, lastShift, shiftStreak, maxRepeat, dayIndex) {
  if (!candidates.length) return null;

  let bestStaff = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;

  candidates.forEach((staffIndex, orderIndex) => {
    const personalShiftLoad = staffStats[staffIndex].shifts[shiftIndex] * 5;
    const totalShiftLoad = staffStats[staffIndex].shifts.reduce((sum, count) => sum + count, 0) * 0.7;
    const repeatPenalty = lastShift[staffIndex] === shiftIndex ? 4 + shiftStreak[staffIndex] * 3 : 0;
    const repeatLimitPenalty = lastShift[staffIndex] === shiftIndex && shiftStreak[staffIndex] >= maxRepeat ? 60 : 0;
    const tieBreaker = ((staffIndex + dayIndex + orderIndex) % 17) * 0.001;
    const score = personalShiftLoad + totalShiftLoad + repeatPenalty + repeatLimitPenalty + tieBreaker;

    if (score < bestScore) {
      bestScore = score;
      bestStaff = staffIndex;
    }
  });

  return bestStaff;
}

function chooseShiftForStaff(staffIndex, staffStats, shiftTotals, dailyShiftCounts, lastShift, shiftStreak, config) {
  if (config.shifts.length === 1) return 0;

  let bestIndex = 0;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let shiftIndex = 0; shiftIndex < config.shifts.length; shiftIndex += 1) {
    const required = config.shifts[shiftIndex].required;
    const overCoverage = Math.max(0, dailyShiftCounts[shiftIndex] - required) * 2.5;
    const personalLoad = staffStats[staffIndex].shifts[shiftIndex] * 4;
    const dailyLoad = dailyShiftCounts[shiftIndex] * 1.6;
    const globalLoad = shiftTotals[shiftIndex] * 0.3;
    const repeatPenalty = lastShift[staffIndex] === shiftIndex ? 3 + shiftStreak[staffIndex] * 2.5 : 0;
    const repeatLimitPenalty = lastShift[staffIndex] === shiftIndex && shiftStreak[staffIndex] >= config.maxRepeat ? 50 : 0;
    const score = personalLoad + dailyLoad + globalLoad + overCoverage + repeatPenalty + repeatLimitPenalty + shiftIndex * 0.01;

    if (score < bestScore) {
      bestScore = score;
      bestIndex = shiftIndex;
    }
  }

  return bestIndex;
}

function rotateArray(items, offset) {
  if (!items.length) return items;
  return items.slice(offset).concat(items.slice(0, offset));
}

function renderRoster(roster) {
  const headCells = ["Date", "Day", "Coverage", ...roster.config.staff].map((label) => `<th>${escapeHtml(label)}</th>`).join("");
  const bodyRows = roster.rows.map((row) => {
    const staffCells = row.assignments.map((assignment) => renderAssignment(assignment, roster.config.shifts)).join("");
    const rowClass = roster.config.highlightWeekends && row.isWeekend ? ' class="weekend-row"' : "";
    return `
      <tr${rowClass}>
        <td class="date-cell">${escapeHtml(dateFormatter.format(row.date))}</td>
        <td>${escapeHtml(dayFormatter.format(row.date))}</td>
        <td class="coverage-cell">${renderCoverage(row, roster.config.shifts)}</td>
        ${staffCells}
      </tr>
    `;
  }).join("");

  els.rosterTable.innerHTML = `<thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody>`;
  els.rosterMeta.textContent = `${roster.totalDays} days, ${roster.config.staff.length} staff`;
}

function renderCoverage(row, shifts) {
  return `
    <div class="coverage-list">
      ${shifts.map((shift, shiftIndex) => {
        const count = row.dailyShiftCounts[shiftIndex];
        const shortClass = count < shift.required ? " short" : "";
        return `
          <div class="coverage-item${shortClass}">
            <span>${escapeHtml(shift.name)}</span>
            <strong>${count}/${shift.required}</strong>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderAssignment(assignment, shifts) {
  if (assignment.type === "off") {
    return `
      <td class="staff-cell">
        <div class="assignment">
          <strong><span class="badge off">Off</span></strong>
          <span>Required rest day</span>
        </div>
      </td>
    `;
  }

  if (assignment.type === "standby") {
    return `
      <td class="staff-cell">
        <div class="assignment">
          <strong><span class="badge standby">Standby</span></strong>
          <span>Working cycle, no fixed shift</span>
        </div>
      </td>
    `;
  }

  const shift = shifts[assignment.shiftIndex];
  const time = `${formatTime(shift.start)} - ${formatTime(shift.end)}`;
  return `
    <td class="staff-cell">
      <div class="assignment">
        <strong><span class="badge shift-custom" ${shiftBadgeStyle(shift)}>${escapeHtml(shift.name)}</span></strong>
        <span>${escapeHtml(time)}</span>
      </div>
    </td>
  `;
}

function renderSummary(roster) {
  const shiftHeaders = roster.config.shifts.map((shift) => `<th>${escapeHtml(shift.name)}</th>`).join("");
  const rows = roster.staffStats.map((staff) => {
    const shiftCells = staff.shifts.map((count) => `<td>${count}</td>`).join("");
    return `
      <tr>
        <td class="totals">${escapeHtml(staff.name)}</td>
        <td>${staff.working}</td>
        <td>${staff.off}</td>
        <td>${staff.standby}</td>
        ${shiftCells}
      </tr>
    `;
  }).join("");
  const totalsCells = roster.shiftTotals.map((count) => `<td class="totals">${count}</td>`).join("");
  const totalWorking = roster.staffStats.reduce((sum, staff) => sum + staff.working, 0);
  const totalOff = roster.staffStats.reduce((sum, staff) => sum + staff.off, 0);
  const totalStandby = roster.staffStats.reduce((sum, staff) => sum + staff.standby, 0);

  els.summaryTable.innerHTML = `
    <thead>
      <tr>
        <th>Staff</th>
        <th>Total working days</th>
        <th>Total off days</th>
        <th>Standby days</th>
        ${shiftHeaders}
      </tr>
    </thead>
    <tbody>
      ${rows}
      <tr>
        <td class="totals">Roster totals</td>
        <td class="totals">${totalWorking}</td>
        <td class="totals">${totalOff}</td>
        <td class="totals">${totalStandby}</td>
        ${totalsCells}
      </tr>
    </tbody>
  `;

  els.summaryMeta.textContent = `${totalWorking} working-cycle days, ${totalOff} off days`;
  renderSummaryStrip(roster, totalWorking, totalOff, totalStandby);
}

function renderSummaryStrip(roster, totalWorking, totalOff, totalStandby) {
  const primaryShiftMetrics = roster.config.shifts.slice(0, 2).map((shift, index) => ({
    label: shift.name,
    value: roster.shiftTotals[index],
  }));
  const required = roster.requiredTotals.reduce((sum, count) => sum + count, 0);
  const assigned = roster.shiftTotals.reduce((sum, count) => sum + count, 0);
  const metrics = [
    { label: "Staff", value: roster.config.staff.length },
    { label: "Roster days", value: roster.totalDays },
    { label: "Working days", value: totalWorking },
    { label: "Off days", value: totalOff },
    { label: "Standby days", value: totalStandby },
    { label: "Coverage", value: `${Math.min(assigned, required)}/${required}` },
    ...primaryShiftMetrics,
  ];

  els.summaryStrip.innerHTML = metrics.map((metric) => `
    <div class="metric">
      <span>${escapeHtml(metric.label)}</span>
      <strong>${metric.value}</strong>
    </div>
  `).join("");
  els.summaryStrip.hidden = false;
}

function shiftBadgeStyle(shift) {
  const background = tintColor(shift.color, 0.84);
  const border = tintColor(shift.color, 0.62);
  const text = shadeColor(shift.color, 0.6);
  return `style="background:${background};color:${text};border-color:${border}"`;
}

function tintColor(hex, amount) {
  const rgb = hexToRgb(hex);
  return `rgb(${Math.round(rgb.r + (255 - rgb.r) * amount)}, ${Math.round(rgb.g + (255 - rgb.g) * amount)}, ${Math.round(rgb.b + (255 - rgb.b) * amount)})`;
}

function shadeColor(hex, amount) {
  const rgb = hexToRgb(hex);
  return `rgb(${Math.round(rgb.r * amount)}, ${Math.round(rgb.g * amount)}, ${Math.round(rgb.b * amount)})`;
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function generateRoster() {
  const config = getConfig();
  const error = validateConfig(config);

  if (error) {
    setMessage(error, "error");
    return;
  }

  latestRoster = buildRoster(config);
  renderRoster(latestRoster);
  renderSummary(latestRoster);

  const shortageCount = latestRoster.rows.reduce((sum, row) => sum + row.shortages.reduce((rowSum, count) => rowSum + count, 0), 0);
  const message = shortageCount
    ? `Roster generated with ${shortageCount} uncovered shift slot${shortageCount === 1 ? "" : "s"}. Add staff, reduce required coverage, or adjust the work/off cycle.`
    : "Roster generated with balanced work/off rotation, required coverage, and shift distribution.";

  setMessage(message, shortageCount ? "warning" : "success");
  els.excelBtn.disabled = false;
  els.pdfBtn.disabled = false;
}

function exportExcel() {
  if (!latestRoster) return;

  const html = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          table { border-collapse: collapse; }
          th, td { border: 1px solid #999; padding: 6px; text-align: left; }
          th { background: #e9eee9; }
        </style>
      </head>
      <body>
        <h1>Duty Roster</h1>
        ${els.rosterTable.outerHTML}
        <h2>Staff Summary</h2>
        ${els.summaryTable.outerHTML}
      </body>
    </html>
  `;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" });
  downloadBlob(blob, `duty-roster-${latestRoster.config.start}-to-${latestRoster.config.end}.xls`);
}

function exportPdf() {
  if (!latestRoster) return;
  window.print();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  els.staffCount.addEventListener("change", () => {
    els.staffCount.value = clampNumber(els.staffCount.value, 1, 80);
    syncStaffInputs();
  });
  els.shiftCount.addEventListener("change", () => {
    els.shiftCount.value = clampNumber(els.shiftCount.value, 1, 8);
    syncShiftInputs();
  });
  els.generateBtn.addEventListener("click", generateRoster);
  els.excelBtn.addEventListener("click", exportExcel);
  els.pdfBtn.addEventListener("click", exportPdf);
}

function init() {
  initDates();
  syncStaffInputs();
  syncShiftInputs();
  bindEvents();
  generateRoster();
}

init();
