/* Data table with search, filters, sorting, pagination, optional card view and row actions. */
import { esc, str, $, $$, debounce, raw } from '../core/util.js';
import { icon } from '../core/icons.js';
import { paginationHTML, emptyState, skeleton, errorState } from './ui.js';

export function dataTable(root, cfg) {
  const { service, columns, filters = [], searchKeys, pageSize = 8, rowActions = () => [], card, emptyText = 'No records found', baseFilters = {}, toolbarExtra = '', onData, searchPlaceholder = 'Search…' } = cfg;
  const st = { search: '', filters: {}, sort: cfg.sort || null, page: 1, view: cfg.defaultView || 'table' };
  let items = [];
  root.classList.add('dt');
  root.innerHTML = `<div class="toolbar"><label class="search"><span class="sr-only">Search</span>${icon('search', 16)}<input type="search" placeholder="${esc(searchPlaceholder)}" data-q></label>${filters.map((f) => `<label class="filter"><span class="sr-only">${esc(f.label)}</span><select data-f="${f.key}"><option value="">${esc(f.label)}: All</option>${f.options.map((o) => { const x = typeof o === 'object' ? o : { value: o, label: o }; return `<option value="${esc(x.value)}">${esc(x.label)}</option>`; }).join('')}</select></label>`).join('')}${card ? `<div class="seg" role="group" aria-label="View"><button type="button" data-view="table" class="seg-btn" aria-label="Table view">${icon('list', 16)}</button><button type="button" data-view="cards" class="seg-btn" aria-label="Card view">${icon('grid', 16)}</button></div>` : ''}${str(toolbarExtra)}</div><div class="dt-body"></div><div class="dt-foot"></div>`;
  const body = $('.dt-body', root); const foot = $('.dt-foot', root);

  async function refresh() {
    body.innerHTML = str(skeleton(Math.min(pageSize, 5)));
    try {
      const r = await service.list({ search: st.search, searchKeys, filters: { ...baseFilters, ...st.filters }, sort: st.sort, page: st.page, pageSize });
      if (r.total && !r.items.length && st.page > 1) { st.page = 1; return refresh(); }
      items = r.items; onData?.(r);
      $$('.seg-btn', root).forEach((b) => b.classList.toggle('active', b.dataset.view === st.view));
      if (!items.length) body.innerHTML = str(emptyState(emptyText, st.search || Object.keys(st.filters).length ? 'Try changing your search or filters.' : ''));
      else if (card && st.view === 'cards') body.innerHTML = `<div class="card-grid">${items.map((it) => `<article class="rec-card" data-id="${esc(it.id)}">${str(card(it))}<div class="rec-actions">${actionsHTML(it)}</div></article>`).join('')}</div>`;
      else body.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr>${columns.map((c) => `<th scope="col" class="${c.cls || ''}">${c.sortable ? `<button type="button" class="th-sort" data-sort="${c.key}" aria-label="Sort by ${esc(c.label)}">${esc(c.label)}${st.sort?.key === c.key ? icon(st.sort.dir === 'asc' ? 'chevron-down' : 'chevron-down', 12) : ''}</button>` : esc(c.label)}</th>`).join('')}<th scope="col" class="col-actions"><span class="sr-only">Actions</span></th></tr></thead><tbody>${items.map((it) => `<tr data-id="${esc(it.id)}">${columns.map((c) => `<td class="${c.cls || ''}" data-label="${esc(c.label)}">${c.render ? str(c.render(it)) : esc(it[c.key])}</td>`).join('')}<td class="col-actions"><div class="row-actions">${actionsHTML(it)}</div></td></tr>`).join('')}</tbody></table></div>`;
      foot.innerHTML = pageSize ? paginationHTML({ page: st.page, pageSize, total: r.total }) : '';
    } catch (e) { body.innerHTML = str(errorState(e.message)); }
  }
  const actionsHTML = (it) => rowActions(it).filter((a) => !a.hidden).map((a) => `<button type="button" class="icon-btn ${a.danger ? 'danger' : ''} ${a.on ? 'on' : ''}" data-act="${a.id}" aria-label="${esc(a.label)}" title="${esc(a.label)}">${icon(a.icon, 16)}</button>`).join('');

  $('[data-q]', root).addEventListener('input', debounce((e) => { st.search = e.target.value.trim(); st.page = 1; refresh(); }, 180));
  root.addEventListener('change', (e) => { const f = e.target.closest('[data-f]'); if (f) { st.filters[f.dataset.f] = f.value; st.page = 1; refresh(); } });
  root.addEventListener('click', async (e) => {
    const pg = e.target.closest('[data-page]'); if (pg && !pg.disabled) { st.page = Number(pg.dataset.page); refresh(); return; }
    const so = e.target.closest('[data-sort]'); if (so) { const k = so.dataset.sort; st.sort = st.sort?.key === k && st.sort.dir === 'asc' ? { key: k, dir: 'desc' } : { key: k, dir: 'asc' }; refresh(); return; }
    const vw = e.target.closest('[data-view]'); if (vw) { st.view = vw.dataset.view; refresh(); return; }
    const ac = e.target.closest('[data-act]'); if (ac) {
      const id = ac.closest('[data-id]').dataset.id; const it = items.find((x) => x.id === id);
      const a = rowActions(it).find((x) => x.id === ac.dataset.act); if (a) await a.run(it, refresh);
    }
  });
  refresh();
  return { refresh, state: st };
}
export const rowAct = (id, label, ic, run, extra = {}) => ({ id, label, icon: ic, run, ...extra });
export const cell = {
  title: (main, sub) => raw(`<div class="cell-title"><strong>${esc(main)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`),
};
