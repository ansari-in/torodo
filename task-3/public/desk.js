// Front-desk day sheet. Talks to the API in docs/desk-rules.md (section D6).
import { formatHour, formatRupees } from './format.js';

const $ = (id) => document.getElementById(id);
const els = {
  pick: $('pick'), venue: $('venue'), date: $('date'), print: $('print'), title: $('title'), status: $('status'),
  totals: $('totals'), thead: document.querySelector('#sheet thead'), tbody: document.querySelector('#sheet tbody'),
  payDialog: $('pay-dialog'), payForm: $('pay-form'), paySummary: $('pay-summary'), payAmount: $('pay-amount'),
  payError: $('pay-error'), payCancel: $('pay-cancel'),
};
let paying = null;

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.error?.message || `Request failed (${res.status})`);
  return data;
}

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) if (c !== null && c !== undefined) node.append(c);
  return node;
};

function renderTotals(t) {
  els.totals.replaceChildren(
    el('span', {}, `Bookings: ${t.bookings}`),
    el('span', {}, `Arrived: ${t.arrived}`),
    el('span', {}, `No-show: ${t.noShow}`),
    el('span', {}, `Value: ${formatRupees(t.amountPaise)}`),
    el('span', {}, `Paid: ${formatRupees(t.paidPaise)}`),
    el('span', {}, `Due: ${formatRupees(t.duePaise)}`),
  );
}

function bookingCell(b) {
  const actions = el('div', { class: 'actions no-print' });
  if (b.checkin) {
    actions.append(el('button', { type: 'button', onclick: () => checkin(b, null) }, 'Undo'));
  } else {
    actions.append(
      el('button', { type: 'button', onclick: () => checkin(b, 'arrived') }, 'Arrived'),
      el('button', { type: 'button', onclick: () => checkin(b, 'no_show') }, 'No-show'),
    );
  }
  if (b.duePaise > 0) {
    actions.append(el('button', { type: 'button', onclick: () => openPayment(b) }, 'Take payment'));
  }
  return el(
    'div',
    { class: `booking ${b.checkin ? `state-${b.checkin}` : ''}` },
    el('div', { class: 'head' },
      el('strong', {}, b.name),
      el('span', { class: `badge badge-${b.source}` }, b.source),
    ),
    el('div', { class: 'meta' }, `Phone ending ${b.phoneLast4}`),
    el('div', { class: 'money' },
      `${formatRupees(b.amountPaise)} · Paid ${formatRupees(b.paidPaise)} · Due ${formatRupees(b.duePaise)}`,
    ),
    b.checkin ? el('div', { class: 'checkin' }, b.checkin === 'arrived' ? 'Arrived' : 'No-show') : null,
    actions,
  );
}

function renderSheet(day) {
  els.title.textContent = `${day.venue.name} - ${day.weekday} ${day.date}`;
  renderTotals(day.totals);
  els.thead.replaceChildren();
  els.tbody.replaceChildren();

  if (day.closed) {
    els.status.textContent = `${day.venue.name} is closed on ${day.weekday}.`;
    return;
  }
  els.status.textContent = '';

  const headerRow = el('tr', {}, el('th', {}, 'Time'));
  for (const p of day.venue.pitches) headerRow.append(el('th', {}, p.label));
  els.thead.append(headerRow);

  const byKey = new Map(day.bookings.map((b) => [`${b.pitchId}-${b.hour}`, b]));
  for (const hour of day.hours) {
    const tr = el('tr', {}, el('th', { class: 'time' }, formatHour(hour)));
    for (const p of day.venue.pitches) {
      const b = byKey.get(`${p.id}-${hour}`);
      tr.append(b ? el('td', {}, bookingCell(b)) : el('td', { class: 'free' }, 'free'));
    }
    els.tbody.append(tr);
  }
}

async function loadDay() {
  const params = new URLSearchParams({ venue: els.venue.value, date: els.date.value });
  history.replaceState(null, '', `?${params}`);
  els.status.textContent = 'Loading...';
  try {
    renderSheet(await api('GET', `/api/desk/day?${params}`));
  } catch (err) {
    els.status.textContent = err.message;
  }
}

async function checkin(b, status) {
  try {
    await api('POST', `/api/desk/bookings/${b.id}/checkin`, { status });
    await loadDay();
  } catch (err) {
    els.status.textContent = err.message;
  }
}

function openPayment(b) {
  paying = b;
  els.paySummary.textContent = `${b.name} (${b.ref}) — Due: ${formatRupees(b.duePaise)}`;
  els.payAmount.value = String(b.duePaise / 100);
  els.payError.textContent = '';
  els.payDialog.showModal();
}

els.payForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!paying) return;
  const rupees = Number(els.payAmount.value);
  const method = new FormData(els.payForm).get('method') || 'cash';
  try {
    await api('POST', `/api/desk/bookings/${paying.id}/payments`, {
      amountPaise: Math.round(rupees * 100),
      method,
    });
    els.payDialog.close();
    await loadDay();
  } catch (err) {
    els.payError.textContent = err.message;
  }
});
els.payCancel.addEventListener('click', () => els.payDialog.close());
els.pick.addEventListener('submit', (event) => { event.preventDefault(); loadDay(); });
els.print.addEventListener('click', () => window.print());

const { venues } = await api('GET', '/api/venues');
for (const v of venues) els.venue.append(el('option', { value: v.id }, v.name));
const params = new URLSearchParams(location.search);
els.venue.value = params.get('venue') || 'VN';
els.date.value = params.get('date') || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
loadDay();
