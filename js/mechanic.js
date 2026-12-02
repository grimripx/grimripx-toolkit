
window.addEventListener('error', function(event) {
    const status = document.getElementById('status');
    if (status) {
        status.style.color = 'red';
        status.textContent = 'JavaScript Error: ' + event.message + ' | Line: ' + event.lineno;
    }
});
const $ = id => document.getElementById(id);
const colors = ['#FF0036','#000000','#746661'];
const keys = ['tt','te','dt','de','color','start','end','link','deep','productlist','ignoreCms'];
const blank = () => ({tt:'',te:'',dt:'',de:'',color:'#000000',start:'',end:'',link:'',deep:'',productlist:false,ignoreCms:false});
let state = {brand:'',st:'23:00',et:'22:59',rows:Array.from({length:6},blank)};
let lang = 'TH';
function cleanLink(value) {
    return String(value || '')
        .replace(/#productlist(?=$|[?&#])/gi, '')
        .replace(/([?&])ignore_cms=true(?=&|#|$)/gi, (m, sep, offset, source) => sep === '?' && source[offset + m.length] === '&' ? '?' : '')
        .replace(/^ignore_cms=true(?=&|#|$)/gi, '')
        .replace(/\?&/g, '?').replace(/[?&]+(?=#|$)/g, '');
}
function detectParameters(row,value) {
    if (/#productlist(?=$|[?&#])/i.test(value)) row.productlist = true;
    if (/(?:^|[?&])ignore_cms=true(?=$|[&#])/i.test(value)) row.ignoreCms = true;
    return cleanLink(value);
}
function updateToggle(button,enabled) {
    button.className = 'parameter-toggle ' + (enabled ? 'on' : 'off');
    button.textContent = enabled ? 'ON' : 'OFF';
    button.setAttribute('aria-pressed',String(Boolean(enabled)));
}
function buildRedirectLink(row,language) {
    let link = cleanLink(row.link).trim();
    if (language === 'EN') link = link.replaceAll('/th','/en');
    if (row.productlist && link) link = link.split('#')[0] + '#productlist';
    return link;
}
function buildDeeplink(row) {
    let deep = cleanLink(row.deep).trim();
    if (row.ignoreCms) {
        const i = deep.indexOf('#');
        const hash = i >= 0 ? deep.slice(i) : '';
        const base = (i >= 0 ? deep.slice(0,i) : deep).replace(/[?&]+$/, '');
        deep = base + '&ignore_cms=true' + hash;
    }
    return deep;
}
function normalizeBrand(value, trim = true) {
    const result = String(value || '').toUpperCase().replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/g,' ');
    return trim ? result.trim() : result;
}
try {
    const saved = JSON.parse(localStorage.getItem('promobox-v3'));
    if (saved && saved.rows.length === 6) {
        state = {...state,...saved};
        state.st = state.st || '23:00';
        state.et = state.et || '22:59';
        state.rows = saved.rows.map(old => {
            const row = {...blank(),...old};
            row.link = detectParameters(row,row.link);
            row.deep = detectParameters(row,row.deep);
            return row;
        });
    }
} catch(error) {}
state.brand = normalizeBrand(state.brand);
const normalize = text => text.replace(/<\/?br\s*\/?>/gi,'<br/>');
function save() {
    try { localStorage.setItem('promobox-v3',JSON.stringify(state)); } catch(error) {}
    preview();
}
function parseClipboard(text) {
    const matrix = [[]];
    let cell = '', quoted = false;
    text = text.replace(/\r\n?/g,'\n');
    for (let i=0;i<text.length;i++) {
        const ch = text[i];
        if (quoted) {
            if (ch === '"' && text[i+1] === '"') { cell += '"'; i++; }
            else if (ch === '"') quoted = false;
            else cell += ch;
        } else if (ch === '"' && cell === '' && /[\t\n]/.test(text) && /"(?:\t|\n|$)/.test(text.slice(i+1))) {
            quoted = true;
        } else if (ch === '\t' || ch === '\n') {
            matrix.at(-1).push(cell);
            cell = '';
            if (ch === '\n') matrix.push([]);
        } else cell += ch;
    }
    matrix.at(-1).push(cell);
    if (text.endsWith('\n') && matrix.length>1 && matrix.at(-1).length===1 && matrix.at(-1)[0]==='') matrix.pop();
    return matrix;
}
let bulkPasting = false;
function readClipboard(event) {
    const clipboard = event.clipboardData;
    if (!clipboard) return null;
    const html = clipboard.getData('text/html');
    if (html) {
        const doc = new DOMParser().parseFromString(html,'text/html');
        const table = doc.querySelector('table');
        if (table) {
            const matrix = Array.from(table.rows,tr=>Array.from(tr.cells,td=>td.textContent || ''));
            if (matrix.length>1 || matrix.some(row=>row.length>1)) return matrix;
        }
    }
    return parseClipboard(clipboard.getData('text/plain') || clipboard.getData('text'));
}
function pasteMultiple(matrix,rowIndex,startKey) {
    bulkPasting = true;
    try {
        const startColumn = keys.indexOf(startKey);
        matrix.forEach((cells,r)=>{
            const row = state.rows[rowIndex+r];
            if (!row) return;
            cells.forEach((value,c)=>{
                const key = keys[startColumn+c];
                if (!key) return;
                if (key === 'color') {
                    const color = value.trim().toUpperCase();
                    if (colors.includes(color)) row.color = color;
                } else if (['productlist','ignoreCms'].includes(key)) {
                    const flag = value.trim().toUpperCase();
                    if (['ON','TRUE','1'].includes(flag)) row[key]=true;
                    else if (['OFF','FALSE','0',''].includes(flag)) row[key]=false;
                } else if (['tt','te','dt','de'].includes(key)) row[key]=normalize(value);
                else if (['link','deep'].includes(key)) row[key]=detectParameters(row,value);
                else if (['start','end'].includes(key)) row[key]=dateText(value,key==='start'?state.st:state.et,key==='start'?'23:00':'22:59');
                else row[key]=value;
            });
        });
        render();
        save();
    } finally { bulkPasting=false; }
}
function render() {
    for (const key of ['brand','st','et']) {
        $(key).value = state[key];
        $(key).oninput = event => {
            if (key === 'brand') {
                if (event.isComposing) return;
                const input = event.target;
                const cursor = normalizeBrand(input.value.slice(0,input.selectionStart),false).length;
                input.value = normalizeBrand(input.value,false);
                input.setSelectionRange(cursor,cursor);
                state.brand = normalizeBrand(input.value);
            } else state[key]=event.target.value;
            save();
        };
        if (key !== 'brand') $(key).onchange = () => {
            const field = key==='st'?'start':'end';
            const fallback = key==='st'?'23:00':'22:59';
            state[key] = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(state[key].trim())?state[key].trim():fallback;
            state.rows.forEach(row=>{
                if (/^\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?$/.test(row[field])) row[field]=dateText(row[field].slice(0,10),state[key],fallback);
            });
            render(); save();
        };
    }
    document.querySelectorAll('#body input').forEach(input=>input._flatpickr?.destroy());
    $('body').replaceChildren();
    state.rows.forEach((row,index)=>{
        const tr=document.createElement('tr');
        const toggleButtons={};
        function refreshToggles() {
            for (const key of ['productlist','ignoreCms']) if (toggleButtons[key]) updateToggle(toggleButtons[key],row[key]);
        }
        tr.insertCell().textContent=index+1;
        for (const key of keys) {
            const td=tr.insertCell();
            if (key==='color') {
                for (const color of colors) {
                    const button=document.createElement('button');
                    button.className='swatch'+(row.color===color?' active':'');
                    button.style.background=color;
                    button.title=color;
                    button.setAttribute('aria-label',color);
                    button.onclick=()=>{
                        row.color=color;
                        for (const child of td.children) child.classList.toggle('active',child===button);
                        save();
                    };
                    td.append(button);
                }
                continue;
            }
            if (key==='productlist' || key==='ignoreCms') {
                const button=document.createElement('button');
                button.type='button';
                button.title=key==='productlist'?'#productlist':'&ignore_cms=true';
                button.setAttribute('aria-label',button.title);
                toggleButtons[key]=button;
                updateToggle(button,row[key]);
                button.onclick=()=>{row[key]=!row[key];updateToggle(button,row[key]);save();};
                td.append(button);
                continue;
            }
            const isText=['tt','te','dt','de'].includes(key);
            const element=document.createElement(isText?'textarea':'input');
            element.value=row[key];
            element.placeholder=['start','end'].includes(key)?'เลือกวันที่':key==='link'?'Redirect Link':key==='deep'?'Deeplink':'';
            element.oninput=()=>{
                const value=isText?normalize(element.value):element.value;
                if (value!==element.value) element.value=value;
                row[key]=value;
                save();
            };
            const isLink=['link','deep'].includes(key);
            function applyLink(value) {
                element.value=detectParameters(row,value);
                row[key]=element.value;
                refreshToggles(); save();
            }
            let singleCellPaste=false;
            element.addEventListener('keydown',event=>{
                singleCellPaste=(event.ctrlKey||event.metaKey)&&event.shiftKey&&event.key.toLowerCase()==='v';
            });
            element.addEventListener('keyup',()=>{singleCellPaste=false;});
            element.addEventListener('paste',event=>{
                const pasted=event.clipboardData?.getData('text/plain')||event.clipboardData?.getData('text')||'';
                if (!event.clipboardData) return;
                const keepInCell=singleCellPaste;
                singleCellPaste=false;
                const matrix=readClipboard(event)||parseClipboard(pasted);
                if (!keepInCell&&(matrix.length>1||matrix.some(cells=>cells.length>1))) {
                    event.preventDefault(); pasteMultiple(matrix,index,key); return;
                }
                if (isLink) {
                    event.preventDefault();
                    const start=element.selectionStart??element.value.length;
                    const end=element.selectionEnd??start;
                    applyLink(element.value.slice(0,start)+pasted+element.value.slice(end));
                }
            });
            if (isLink) element.addEventListener('blur',()=>{if(!bulkPasting&&element.isConnected) applyLink(element.value);});
            td.append(element);
            if (['start','end'].includes(key)) {
                const calendarInput=document.createElement('input');
                calendarInput.type='hidden';
                calendarInput.className='calendar-hidden';
                calendarInput.style.setProperty('display','none','important');
                td.append(calendarInput);
                element.addEventListener('dblclick',()=>{
                    if(typeof flatpickr!=='function') { $('status').textContent='โหลดปฏิทินไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'; return; }
                    const calendar=calendarInput._flatpickr||flatpickr(calendarInput,{
                        dateFormat:'Y-m-d',clickOpens:false,disableMobile:true,positionElement:element,
                        onChange:(_,dateStr)=>{
                            const value=dateText(dateStr,key==='start'?state.st:state.et,key==='start'?'23:00':'22:59');
                            element.value=value; row[key]=value; save();
                        }
                    });
                    if (/^\d{4}-\d{2}-\d{2}(?:$| )/.test(element.value)) calendar.setDate(element.value.slice(0,10),false);
                    else calendar.clear(false);
                    calendar.open();
                });
            }
        }
        $('body').append(tr);
    });
    preview();
}
const visible=(row,language)=>language==='TH'?row.tt||row.dt:row.te||row.de;
function preview() {
    $('preview').replaceChildren();
    const display=text=>text.replace(/<\/?br\s*\/?>/gi,'\n');
    const rows=state.rows.filter(row=>visible(row,lang));
    for (const row of rows) {
        const promo=document.createElement('div');
        promo.className='promo'; promo.style.background=row.color; promo.style.color='#FFFFFF';
        const title=document.createElement('strong');
        const description=document.createElement('div');
        title.textContent=display(lang==='TH'?row.tt:row.te);
        description.textContent=display(lang==='TH'?row.dt:row.de);
        promo.append(title,description); $('preview').append(promo);
    }
    if (!$('preview').children.length) $('preview').textContent='กรอกข้อความเพื่อดู Preview';
}
for (const language of ['TH','EN']) {
    $(language.toLowerCase()).onclick=()=>{
        lang=language;
        $('th').classList.toggle('primary',language==='TH');
        $('en').classList.toggle('primary',language==='EN');
        preview();
    };
}
const headers=['Configuration Type','Title','Promotion Code','Coupon ID','Subtitle','Description','T&C Header','T&C Sub Header','T&C Description','Title Text Color','Collect','Coupon Link Text','Start Date','End Date','Daily','Start Time','End Time','Background Image','Background Image URL','Background Color','Description Text Color','Description Text Color','Category Icon','Brand Icon','Redirect Link','Deep Link'];
function dateText(value,time,fallback) {
    const date=String(value||'').trim();
    if(!date) return '';
    const selectedTime=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(time).trim())?String(time).trim():fallback;
    if(/^\d{4}-\d{2}-\d{2}$/.test(date)) return date+' '+selectedTime;
    return date;
}
function exportXlsx(language) {
    state.brand=normalizeBrand($('brand').value);
    $('brand').value=state.brand;
    state.rows.forEach(row=>{row.link=detectParameters(row,row.link);row.deep=detectParameters(row,row.deep);});
    save();
    const rows=state.rows.filter(row=>visible(row,language)).map(row=>[
        'link',language==='TH'?row.tt:row.te,'','','',
        (language==='TH'?row.dt:row.de).replace(/\n/g,' ').replace(/ +/g,' ').trim(),
        '','','','#FFFFFF','FALSE','',dateText(row.start,state.st,'23:00'),dateText(row.end,state.et,'22:59'),
        'FALSE','','','FALSE','',row.color,'#FFFFFF','#FFFFFF','','',buildRedirectLink(row,language),buildDeeplink(row)
    ]);
    if(!rows.length) { $('status').textContent='ไม่มีข้อมูล '+language; return; }
    if(typeof XLSX==='undefined') { $('status').textContent='โหลด Excel Library ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'; return; }
    const sheet=XLSX.utils.aoa_to_sheet([headers,...rows]);
    rows.forEach((row,index)=>{
        for(const column of [12,13]) {
            const address=XLSX.utils.encode_cell({r:index+1,c:column});
            sheet[address]={t:'s',v:String(row[column]),z:'@'};
        }
    });
    const workbook=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook,sheet,language);
    const filename=(state.brand.trim()||'Promobox').replace(/[\\/:*?"<>|]/g,'_');
    try { XLSX.writeFile(workbook,filename+'_'+language+'.xlsx'); }
    catch(error) { $('status').textContent='Export Excel ไม่สำเร็จ: '+error.message; return; }
    $('status').textContent='Export '+language+' · '+rows.length+' rows';
}
$('dlth').onclick=()=>exportXlsx('TH');
$('dlen').onclick=()=>exportXlsx('EN');
$('clearAll').onclick=()=>{
    state={brand:'',st:'23:00',et:'22:59',rows:Array.from({length:6},blank)};
    $('status').textContent=''; render(); save();
};
$('brand').addEventListener('blur',()=>{
    $('brand').value=state.brand=normalizeBrand($('brand').value); save();
});
$('brand').addEventListener('compositionend',()=>{
    $('brand').value=normalizeBrand($('brand').value,false);
    state.brand=normalizeBrand($('brand').value); save();
});
render();
