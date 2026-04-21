const fs = require('fs/promises');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '..', 'config.json');
const BOOKINGS_PATH = path.join(__dirname, '..', 'data', 'bookings.json');

async function loadConfig() {
  const raw = await fs.readFile(CONFIG_PATH, 'utf8');
  return JSON.parse(raw);
}

async function loadBookings() {
  try {
    const raw = await fs.readFile(BOOKINGS_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

async function saveBookings(bookings) {
  await fs.mkdir(path.dirname(BOOKINGS_PATH), { recursive: true });
  await fs.writeFile(BOOKINGS_PATH, JSON.stringify(bookings, null, 2), 'utf8');
}

function parseTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
  const m = (totalMinutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function datesInMonth(year, month) {
  const dates = [];
  const daysInMonth = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, '0');
  for (let d = 1; d <= daysInMonth; d++) {
    dates.push(`${year}-${mm}-${String(d).padStart(2, '0')}`);
  }
  return dates;
}

function weekdayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

function todayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function currentMinutesOfDay() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function slotsForDay(dateStr, config, bookings) {
  if ((config.blockedDates || []).includes(dateStr)) return [];

  const today = todayStr();
  if (dateStr < today) return [];

  const schedule = config.weeklySchedule?.[weekdayOf(dateStr)];
  if (!schedule) return [];

  const startMin = parseTime(schedule.start);
  const endMin = parseTime(schedule.end);
  const step = config.slotDurationMinutes || 60;

  const bookedTimes = new Set(
    bookings.filter(b => b.date === dateStr).map(b => b.time)
  );

  const isToday = dateStr === today;
  const nowMin = currentMinutesOfDay();

  const slots = [];
  for (let t = startMin; t + step <= endMin; t += step) {
    const timeStr = formatTime(t);
    if (bookedTimes.has(timeStr)) continue;
    if (isToday && t <= nowMin) continue;
    slots.push(timeStr);
  }
  return slots;
}

async function availabilityForMonth(year, month) {
  const config = await loadConfig();
  const bookings = await loadBookings();
  const result = {};
  for (const dateStr of datesInMonth(year, month)) {
    const slots = slotsForDay(dateStr, config, bookings);
    if (slots.length > 0) result[dateStr] = slots;
  }
  return result;
}

async function isSlotAvailable(date, time) {
  const config = await loadConfig();
  const bookings = await loadBookings();
  return slotsForDay(date, config, bookings).includes(time);
}

async function addBooking(booking) {
  const bookings = await loadBookings();
  bookings.push(booking);
  await saveBookings(bookings);
}

module.exports = {
  loadConfig,
  loadBookings,
  availabilityForMonth,
  isSlotAvailable,
  addBooking,
};
