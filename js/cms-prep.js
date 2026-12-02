/* CMS Data Prep — independent from Mechanic Generator. */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const panel = $('cmsPrep');
    const key = 'grimripx.cms-prep.v1';
    const labels = ['KV URL', 'Link TH', 'Deeplink', 'DESC TH', 'DESC EN', 'Condition TH', 'Condition EN'];
    const clean = value => String(value ?? '').replace(/[\x00-\x1f\x7f]/g, ' ').replace(/"/g, '').trim();
    const valueOf = (value, index) => index < 3 ? clean(value).replace(/\s/g, '') : clean(value);
    const complete = row => row.data.every((v, i) => Boolean(valueOf(v, i)));
    let rows = [];
    let storageFailed = false;
    try {
        const saved = JSON.parse(localStorage.getItem(key) || '{}');
        rows = Array.isArray(saved.rows) ? saved.rows : [];
        $('prepSource').value = saved.source || '';
    } catch (error) {
        storageFailed = true;
    }
    function message(text) { $('prepMessage').textContent = text; }
    function save() {
        try {
            localStorage.setItem(key, JSON.stringify({ rows, source: $('prepSource').value }));
            storageFailed = false;
        } catch (error) {
            storageFailed = true;
            message('Auto Save unavailable — keep this tab open and copy your data.');
        }
    }
    function node(tag, text, cls) {
        const e = document.createElement(tag);
        if (text !== undefined) e.textContent = text;
        if (cls) e.className = cls;
        return e;
    }
    function button(text, action, cls) {
        const b = node('button', text, cls);
        b.type = 'button';
        b.addEventListener('click', action);
        return b;
    }
    function parse(source) {
        const blocks = [];
        let current = null;
        for (const raw of source.split(/\r?\n/)) {
            // Sheets may copy merged cells with tabs and enclosing quotes.
            const parts = raw.split('\t').map(clean).filter(Boolean);
            for (const part of parts) {
                if (/^COL_/i.test(part)) {
                    if (current) blocks.push(current);
                    current = { name: part, brand: '', order: '', data: Array(7).fill(''), locked: false, editing: false };
                } else if (current) {
                    if (/^(?:GWP\s*)?\d+$/i.test(part)) current.order = part;
                    else if (!current.brand) current.brand = part;
                }
            }
        }
        if (current) blocks.push(current);
        return blocks.filter(r => r.brand);
    }
    function stats() {
        const counts = [rows.length, rows.filter(complete).length, rows.filter(r => !complete(r)).length, rows.filter(r => r.locked).length];
        $('prepStats').replaceChildren(...['TOTAL', 'COMPLETE', 'MISSING', 'LOCKED'].map((label, i) => {
            const box = node('div', undefined, 'prep-stat');
            box.append(node('small', label), node('strong', String(counts[i])));
            return box;
        }));
    }
    async function copy(text, b) {
        try {
            await navigator.clipboard.writeText(text);
            const old = b.textContent;
            b.textContent = 'Copied!';
            setTimeout(() => { b.textContent = old; }, 900);
        } catch (error) { message('Copy failed — select the field and press Ctrl+C.'); }
    }
    function imageURL(value) {
        try {
            const u = new URL(valueOf(value, 0));
            return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
        } catch { return ''; }
    }
    let hover;
    function hideHover() { hover?.remove(); hover = null; }
    function preview(cell, row) {
        cell.replaceChildren();
        const url = imageURL(row.data[0]);
        if (!url) { cell.append(node('small', 'No image')); return; }
        const img = node('img', undefined, 'prep-thumb');
        img.alt = row.brand + ' KV';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.src = url;
        const b = button('', () => {
            hideHover();
            const dialog = $('prepPreview');
            dialog.querySelector('img').src = url;
            dialog.showModal();
        }, 'prep-image-button');
        b.setAttribute('aria-label', 'Enlarge ' + row.brand + ' image');
        b.append(img);
        img.addEventListener('error', () => { hideHover(); cell.replaceChildren(node('small', 'Preview unavailable')); });
        b.addEventListener('pointerenter', e => {
            hideHover();
            hover = node('img', undefined, 'prep-hover');
            hover.src = url;
            hover.alt = '';
            document.body.append(hover);
            hover.style.left = Math.max(8, Math.min(e.clientX + 16, innerWidth - Math.min(420, innerWidth * .45) - 8)) + 'px';
            hover.style.top = Math.max(8, Math.min(e.clientY + 12, innerHeight * .5)) + 'px';
        });
        b.addEventListener('pointerleave', hideHover);
        cell.append(b);
    }
    function rowView(row) {
        const tr = node('tr');
        const identity = node('td');
        const state = node('small', '', 'prep-state');
        identity.append(node('div', row.brand, 'prep-brand'), node('div', row.order || '—'), node('div', row.name, 'prep-card-name'), state);
        tr.append(identity);
        const pic = node('td');
        tr.append(pic);
        preview(pic, row);
        const inputs = [];
        const copies = [];
        function update() {
            const count = row.data.filter((v, i) => valueOf(v, i)).length;
            tr.classList.toggle('missing', count !== 7);
            state.textContent = row.locked ? 'LOCKED · 7/7' : `${count}/7 · ${count !== 7 ? 'MISSING DATA' : row.editing ? 'EDITING' : 'READY'}`;
            state.title = labels.filter((_, i) => !valueOf(row.data[i], i)).join(', ');
            inputs.forEach((input, i) => {
                input.readOnly = row.locked;
                input.dataset.empty = String(!valueOf(row.data[i], i));
                copies[i].disabled = !valueOf(row.data[i], i);
            });
            lock.textContent = row.locked ? 'Unlock' : 'Save & Lock';
            lock.disabled = !row.locked && !complete(row);
            remove.disabled = row.locked;
            copyRow.disabled = !complete(row);
            stats();
        }
        row.data.forEach((value, i) => {
            const td = node('td');
            const input = node('textarea', undefined, 'prep-field');
            input.rows = 3;
            input.value = value;
            input.placeholder = labels[i];
            input.setAttribute('aria-label', `${row.brand} ${row.order} ${labels[i]}`);
            const b = button('Copy', () => copy(valueOf(row.data[i], i), b), 'prep-copy');
            inputs.push(input);
            copies.push(b);
            input.addEventListener('input', () => {
                if (row.locked) return;
                row.data[i] = input.value;
                update();
                save();
            });
            input.addEventListener('blur', () => {
                if (row.locked) return;
                row.data[i] = valueOf(input.value, i);
                input.value = row.data[i];
                if (i === 0) preview(pic, row);
                if (complete(row) && !row.editing) row.locked = true;
                update();
                save();
            });
            td.append(input, b);
            tr.append(td);
        });
        const action = node('td');
        const actions = node('div', undefined, 'prep-actions');
        const lock = button('', () => {
            if (row.locked) {
                if (!confirm('Unlock this row for editing?')) return;
                row.locked = false;
                row.editing = true;
            } else if (complete(row)) {
                row.locked = true;
                row.editing = false;
            }
            update();
            save();
        });
        const copyRow = button('Copy Row', () => copy(row.data.map(valueOf).join('\t'), copyRow), 'prep-copy');
        const remove = button('Remove', () => {
            if (row.locked || !confirm('Remove this row?')) return;
            rows = rows.filter(r => r !== row);
            save();
            render();
        });
        actions.append(lock, copyRow, remove);
        action.append(actions);
        tr.append(action);
        update();
        return tr;
    }
    function render() {
        hideHover();
        const search = $('prepSearch').value.toLowerCase().trim();
        const filter = $('prepFilter').value;
        let list = rows.filter(r => `${r.name} ${r.brand} ${r.order}`.toLowerCase().includes(search) &&
            (filter === 'all' || (filter === 'missing' && !complete(r)) || (filter === 'ready' && complete(r)) || (filter === 'locked' && r.locked)));
        if ($('prepSort').value === 'brand') list.sort((a, b) => a.brand.localeCompare(b.brand) || a.order.localeCompare(b.order, undefined, { numeric: true }));
        $('prepRows').replaceChildren(...list.map(rowView));
        stats();
    }
    $('prepExtract').onclick = () => {
        const parsed = parse($('prepSource').value);
        if (!parsed.length) { message('No valid COL_ card + brand found.'); return; }
        // Append rather than replace; repeated card names may represent different GWP.
        rows.push(...parsed);
        $('prepSource').value = '';
        message(`${parsed.length} cards appended.`);
        save();
        render();
    };
    $('prepClear').onclick = () => { $('prepSource').value = ''; save(); };
    $('prepSource').oninput = save;
    $('prepSearch').oninput = render;
    $('prepFilter').onchange = render;
    $('prepSort').onchange = render;
    $('prepCopyAll').onclick = () => {
        const text = rows.filter(complete).map(r => [r.name, r.brand, r.order, ...r.data.map(valueOf)].join('\t')).join('\n');
        if (text) copy(text, $('prepCopyAll'));
        else message('No complete rows to copy.');
    };
    $('prepClosePreview').onclick = () => $('prepPreview').close();
    const tabs = [...document.querySelectorAll('[data-prep-tab]')];
    const generator = [...document.querySelectorAll('main > section')].filter(e => e !== panel);
    tabs.forEach(tab => tab.onclick = () => {
        const prep = tab.dataset.prepTab === 'prep';
        panel.hidden = !prep;
        generator.forEach(e => { e.hidden = prep; });
        tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
        hideHover();
        if (prep) render();
    });
    render();
    if (storageFailed) message('Saved data could not be loaded.');
})();
