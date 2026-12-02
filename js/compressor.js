
/* ========================================
   01. GLOBAL VARIABLES
======================================== */

const $ = id => document.getElementById(id);

let items = [],
    quality = 75,
    revision = 0,
    timer,
    running = false,
    pending = false,
    zipping = false;

const types = new Set([
    'image/jpeg',
    'image/png',
    'image/webp'
]);

const fmt = n => n >= 1048576
    ? (n / 1048576).toFixed(2) + ' MB'
    : (n / 1024).toFixed(1) + ' KB';


/* ========================================
   02. PROGRESS & BUTTON STATES
======================================== */

function progress(n) {
    $('bar').style.width = n + '%';
}

function buttons() {
    $('zip').disabled =
        running ||
        pending ||
        zipping ||
        !items.some(i => i.blob);

    $('clear').disabled = zipping;
}


/* ========================================
   03. QUALITY CONTROLS
======================================== */

function visual(q, write = true) {
    $('range').value = q;

    if (write) {
        $('number').value = q;
    }

    $('fill').style.width = q + '%';
    $('thumb').style.left = q + '%';
}

function change(v, write = true) {
    if (v === '') return;

    const q = Math.max(
        0,
        Math.min(100, Math.round(Number(v) || 0))
    );

    visual(q, write);

    if (q !== quality) {
        quality = q;
        schedule(400);
    }
}


/* ========================================
   04. REAL-TIME QUALITY SLIDER
======================================== */

// Update slider instantly while dragging

$('range').oninput = function (e) {
    const q = Number(e.target.value);

    $('number').value = q;
    $('fill').style.width = q + '%';
    $('thumb').style.left = q + '%';
};

// Process images only after releasing slider

$('range').onchange = function (e) {
    const q = Number(e.target.value);

    if (q !== quality) {
        quality = q;
        schedule(0);
    }
};

// Manual percentage input

$('number').oninput = e => {
    change(e.target.value, false);
};

$('number').onblur = () => {
    if ($('number').value === '') {
        visual(quality);
    } else {
        change($('number').value);
    }
};

$('number').onkeydown = e => {
    if (e.key === 'Enter') {
        e.target.blur();
    }
};


/* ========================================
   05. COMPRESSION MODE
======================================== */

$('mode').onchange = () => {

    const clean = $('mode').value === 'clean';

    $('range').disabled = clean;
    $('number').disabled = clean;

    $('track').classList.toggle('disabled', clean);

    visual(clean ? 100 : quality);

    $('modeHelp').textContent = clean
        ? 'Re-encode at maximum encoder quality.'
        : $('mode').value === 'compress'
            ? 'Compress by re-encoding; original metadata is still removed.'
            : 'Re-encode and compress images automatically.';

    schedule(0);
};


/* ========================================
   06. FILE UPLOAD
======================================== */

$('browse').onclick = () => {
    $('files').click();
};

$('files').onchange = e => {
    add(e.target.files);
    e.target.value = '';
};

window.addEventListener('dragover', e => {
    e.preventDefault();
});

window.addEventListener('drop', e => {
    e.preventDefault();
});

$('drop').ondragover = e => {
    e.preventDefault();
    $('drop').classList.add('over');
};

$('drop').ondragleave = () => {
    $('drop').classList.remove('over');
};

$('drop').ondrop = e => {
    e.preventDefault();

    $('drop').classList.remove('over');

    add(e.dataTransfer.files);
};


/* ========================================
   07. FILE MANAGEMENT
======================================== */

function add(files) {

    if (zipping) return;

    let rejected = 0;

    for (const f of files) {

        if (types.has(f.type)) {
            items.push({
                file: f
            });
        } else {
            rejected++;
        }

    }

    if (rejected) {
        $('summary').textContent =
            rejected + ' unsupported file(s) skipped';
    }

    if (items.length) {
        schedule(0);
    }
}

function release(i) {

    if (i.url) {
        URL.revokeObjectURL(i.url);
    }

    i.url = null;
    i.blob = null;
}


/* ========================================
   08. PROCESSING SCHEDULER
======================================== */

function schedule(delay) {

    revision++;

    clearTimeout(timer);

    pending = items.length > 0;

    buttons();

    if (!pending) return;

    $('summary').textContent = 'Waiting to process…';

    timer = setTimeout(() => {

        pending = false;

        run();

    }, delay);
}


/* ========================================
   09. IMAGE ENCODER
======================================== */

async function encode(file, q) {

    const bitmap = await createImageBitmap(file);
    const c = document.createElement('canvas');

    try {

        c.width = bitmap.width;
        c.height = bitmap.height;

        const ctx = c.getContext('2d');

        if (!ctx) {
            throw Error('Canvas unavailable');
        }

        ctx.drawImage(bitmap, 0, 0);

        const blob = await new Promise((res, rej) => {

            c.toBlob(
                b => {

                    if (b && b.type === file.type) {
                        res(b);
                    } else {
                        rej(
                            Error(
                                'Encoding failed or format unsupported'
                            )
                        );
                    }

                },
                file.type,
                q / 100
            );

        });

        return {
            blob,
            w: c.width,
            h: c.height
        };

    } finally {

        bitmap.close();

        c.width = 0;
        c.height = 0;

    }
}


/* ========================================
   10. ELEMENT UTILITIES
======================================== */

function el(tag, cls, txt) {

    const e = document.createElement(tag);

    if (cls) {
        e.className = cls;
    }

    if (txt !== undefined) {
        e.textContent = txt;
    }

    return e;
}


/* ========================================
   11. FILENAME MANAGEMENT
======================================== */

function nameParts(i) {

    const p = i.file.name.lastIndexOf('.');

    return p > 0
        ? [
            i.file.name.slice(0, p),
            i.file.name.slice(p)
        ]
        : [
            i.file.name,
            ''
        ];
}

function downloadName(i) {

    const [base, ext] = nameParts(i);

    const clean = (i.rename ?? base)
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
        .trim()
        .replace(/[. ]+$/, '');

    return (clean || base) + ext;
}


/* ========================================
   12. RENDER IMAGE RESULTS
======================================== */

function render() {

    const r = $('results');

    r.replaceChildren();

    for (const i of items) {

        const card = el('article', 'glass file');


        /* Image Preview */

        if (i.url) {

            const img = el('img');

            img.src = i.url;
            img.alt = i.file.name;

            card.append(img);
        }


        /* Filename Editor */

        const [base, ext] = nameParts(i);

        const editor = el('div', 'filename-editor');
        const nameInput = el('input');

        nameInput.type = 'text';
        nameInput.value = i.rename ?? base;
        nameInput.placeholder = base;

        nameInput.setAttribute(
            'aria-label',
            'Rename ' + i.file.name + ' without extension'
        );

        editor.append(
            nameInput,
            el('span', 'filename-extension', ext)
        );

        card.append(editor);


        /* Rename Events */

        nameInput.oninput = () => {

            i.rename = nameInput.value;

            const link = card.querySelector('a.download');

            if (link) {
                link.download = downloadName(i);
            }
        };

        nameInput.onblur = () => {

            i.rename = ext
                ? downloadName(i).slice(0, -ext.length)
                : downloadName(i);

            nameInput.value = i.rename;
        };

        nameInput.onkeydown = e => {

            if (e.key === 'Enter') {
                nameInput.blur();
            }

        };


        /* Compression Result */

        if (i.blob) {

            const s =
                (1 - i.blob.size / i.file.size) * 100;

            card.append(

                el(
                    'div',
                    'muted',
                    i.w + ' × ' + i.h + ' px'
                ),

                el(
                    'div',
                    'muted',
                    fmt(i.file.size) +
                    ' → ' +
                    fmt(i.blob.size)
                ),

                el(
                    'div',
                    'saving' + (s < 0 ? ' warning' : ''),
                    (s >= 0 ? '−' : '+') +
                    Math.abs(s).toFixed(1) +
                    '%'
                )

            );


            /* Download Button */

            const a = el('a', 'download', 'Download');

            a.href = i.url;
            a.download = downloadName(i);

            card.append(a);

        } else {

            card.append(
                el(
                    'div',
                    'muted',
                    i.error || 'Waiting…'
                )
            );

        }


        /* Remove Button */

        const remove = el('button', '', 'Remove');

        remove.style.marginLeft = '8px';

        remove.onclick = () => {

            if (zipping) return;

            release(i);

            items = items.filter(x => x !== i);

            render();

            schedule(0);

            if (!items.length) {

                $('summary').textContent =
                    'No images selected';

                progress(0);
            }

        };

        card.append(remove);

        r.append(card);
    }
}


/* ========================================
   13. IMAGE PROCESSING ENGINE
======================================== */

async function run() {

    if (running) {

        pending = true;

        return;
    }

    if (!items.length) return;

    running = true;

    buttons();

    const rev = revision;

    const q = $('mode').value === 'clean'
        ? 100
        : quality;

    const list = [...items];


    /* Reset Previous Results */

    for (const i of list) {

        release(i);

        i.error = null;
    }

    render();

    progress(0);


    /* Process Images */

    try {

        for (let n = 0; n < list.length; n++) {

            if (rev !== revision) break;

            const i = list[n];

            $('summary').textContent =
                `Processing ${n + 1} / ${list.length} — ${i.file.name}`;

            try {

                const out = await encode(i.file, q);

                if (rev !== revision) break;

                Object.assign(i, out);

                i.url = URL.createObjectURL(i.blob);

            } catch (e) {

                i.error =
                    e.message || 'Cannot decode image';

            }

            if (rev === revision) {

                render();

                progress(
                    (n + 1) / list.length * 100
                );

            }
        }


        /* Final Summary */

        if (rev === revision) {

            const ok = items.filter(i => i.blob);

            const originalSize = ok.reduce(
                (s, i) => s + i.file.size,
                0
            );

            const compressedSize = ok.reduce(
                (s, i) => s + i.blob.size,
                0
            );

            $('summary').textContent =
                `${ok.length} / ${items.length} ready · ` +
                `${fmt(originalSize)} → ${fmt(compressedSize)}`;

        }

    } finally {

        running = false;

        buttons();

        if (pending && rev !== revision) {

            clearTimeout(timer);

            timer = setTimeout(() => {

                pending = false;

                run();

            }, 400);

        }

    }
}


/* ========================================
   14. CLEAR ALL IMAGES
======================================== */

$('clear').onclick = () => {

    revision++;

    clearTimeout(timer);

    pending = false;

    items.forEach(release);

    items = [];

    render();

    progress(0);

    $('summary').textContent = 'No images selected';

    buttons();
};


/* ========================================
   15. ZIP CRC32 UTILITIES
======================================== */

const crcTable = Uint32Array.from(

    { length: 256 },

    (_, n) => {

        for (let k = 0; k < 8; k++) {

            n = n & 1
                ? 0xedb88320 ^ (n >>> 1)
                : n >>> 1;

        }

        return n >>> 0;
    }

);

function crc(a) {

    let c = 0xffffffff;

    for (const b of a) {

        c = crcTable[(c ^ b) & 255] ^ (c >>> 8);

    }

    return (c ^ 0xffffffff) >>> 0;
}

function header(n) {

    const a = new Uint8Array(n);
    const v = new DataView(a.buffer);

    return {

        a,

        u: (p, x) => v.setUint16(p, x, true),

        d: (p, x) => v.setUint32(p, x, true)

    };
}


/* ========================================
   16. ZIP ARCHIVE GENERATOR
======================================== */

async function archive(list) {

    if (list.length > 65535) {

        throw Error('Too many files for ZIP32');

    }

    let offset = 0;
    let centralSize = 0;

    const parts = [];
    const central = [];
    const names = new Set();
    const enc = new TextEncoder();


    /* Add Files */

    for (const i of list) {

        let name = downloadName(i);
        let base = name;
        let idx = 2;


        /* Prevent Duplicate Names */

        while (names.has(name)) {

            const p = base.lastIndexOf('.');

            name = p > 0

                ? base.slice(0, p) +
                    ' (' + idx++ + ')' +
                    base.slice(p)

                : base +
                    ' (' + idx++ + ')';

        }

        names.add(name);


        /* File Data */

        const nm = enc.encode(name);

        const data = new Uint8Array(
            await i.blob.arrayBuffer()
        );

        const size = data.length;
        const c = crc(data);


        /* ZIP32 Limits */

        if (
            nm.length > 65535 ||
            offset + 30 + nm.length + size > 0xffffffff
        ) {

            throw Error('ZIP32 size limit exceeded');

        }


        /* Local File Header */

        const l = header(30);

        l.d(0, 0x04034b50);
        l.u(4, 20);
        l.u(6, 0x800);
        l.u(12, 33);
        l.d(14, c);
        l.d(18, size);
        l.d(22, size);
        l.u(26, nm.length);

        parts.push(
            l.a,
            nm,
            i.blob
        );


        /* Central Directory Header */

        const h = header(46);

        h.d(0, 0x02014b50);
        h.u(4, 20);
        h.u(6, 20);
        h.u(8, 0x800);
        h.u(14, 33);
        h.d(16, c);
        h.d(20, size);
        h.d(24, size);
        h.u(28, nm.length);
        h.d(42, offset);

        central.push(
            h.a,
            nm
        );

        centralSize += 46 + nm.length;

        offset += 30 + nm.length + size;

    }


    /* Final ZIP32 Validation */

    if (offset + centralSize + 22 > 0xffffffff) {

        throw Error('ZIP32 size limit exceeded');

    }


    /* End of Central Directory */

    const end = header(22);

    end.d(0, 0x06054b50);
    end.u(8, list.length);
    end.u(10, list.length);
    end.d(12, centralSize);
    end.d(16, offset);


    /* Create ZIP Blob */

    return new Blob(

        [
            ...parts,
            ...central,
            end.a
        ],

        {
            type: 'application/zip'
        }

    );
}


/* ========================================
   17. DOWNLOAD ALL AS ZIP
======================================== */

$('zip').onclick = async () => {

    if (zipping || running || pending) return;

    zipping = true;

    buttons();

    try {

        const blob = await archive(

            items
                .filter(i => i.blob)
                .map(i => ({ ...i }))

        );

        const url = URL.createObjectURL(blob);

        const a = el('a');

        a.href = url;
        a.download = 'pixel-images.zip';

        document.body.append(a);

        a.click();

        a.remove();

        setTimeout(() => {

            URL.revokeObjectURL(url);

        }, 60000);

    } catch (e) {

        $('summary').textContent =
            'ZIP error: ' + e.message;

    } finally {

        zipping = false;

        buttons();

    }
};


/* ========================================
   18. INITIALIZE DEFAULT VALUES
======================================== */

visual(75);

buttons();


/* ========================================
   19. CUSTOM MODE PICKER
======================================== */

const picker = $('modePicker');
const trigger = $('modeTrigger');

const opts = [
    ...picker.querySelectorAll('.mode-option')
];


/* Close Dropdown */

function close(focus = false) {

    picker.classList.remove('open');

    trigger.setAttribute(
        'aria-expanded',
        'false'
    );

    if (focus) {
        trigger.focus();
    }
}


/* Open Dropdown */

function open() {

    picker.classList.add('open');

    trigger.setAttribute(
        'aria-expanded',
        'true'
    );

    opts.find(
        o => o.dataset.value === $('mode').value
    ).focus();
}


/* Toggle Dropdown */

trigger.onclick = () => {

    if (picker.classList.contains('open')) {

        close();

    } else {

        open();

    }
};


/* Select Mode */

opts.forEach(o => {

    o.onclick = () => {

        $('mode').value = o.dataset.value;

        $('modeLabel').textContent =
            o.querySelector('strong').textContent;

        $('modeSymbol').textContent =
            o.firstElementChild.textContent;

        opts.forEach(x => {

            x.setAttribute(
                'aria-selected',
                String(x === o)
            );

        });

        $('mode').dispatchEvent(
            new Event('change')
        );

        close(true);
    };

});


/* ========================================
   20. KEYBOARD NAVIGATION
======================================== */

picker.addEventListener('keydown', e => {

    if (e.key === 'Escape') {

        e.preventDefault();

        close(true);

    } else if (

        [
            'ArrowDown',
            'ArrowUp',
            'Home',
            'End'
        ].includes(e.key)

    ) {

        e.preventDefault();

        if (!picker.classList.contains('open')) {

            open();

            return;

        }

        let i = opts.indexOf(
            document.activeElement
        );

        const nextIndex = e.key === 'Home'

            ? 0

            : e.key === 'End'

                ? opts.length - 1

                : (
                    i +
                    (e.key === 'ArrowDown' ? 1 : -1) +
                    opts.length
                ) % opts.length;

        opts[nextIndex].focus();

    }

});


/* Close Dropdown Outside */

document.addEventListener('pointerdown', e => {

    if (!picker.contains(e.target)) {

        close();

    }

});

picker.addEventListener('focusout', e => {

    if (!picker.contains(e.relatedTarget)) {

        close();

    }

});


/* ========================================
   21. GLOBAL THEME SYNCHRONIZATION
======================================== */

function sync() {

    document.documentElement.dataset.theme =
        parent.document.documentElement.dataset.theme ||
        'dark';

}

sync();

new MutationObserver(sync).observe(

    parent.document.documentElement,

    {
        attributes: true,
        attributeFilter: ['data-theme']
    }

);


/* ========================================
   22. RESPONSIVE IFRAME HEIGHT
======================================== */

function resize() {

    const h = document
        .querySelector('main')
        .getBoundingClientRect()
        .height;

    if (h && frameElement) {

        frameElement.style.height =
            Math.ceil(h + 20) + 'px';

    }
}

new ResizeObserver(resize).observe(
    document.querySelector('main')
);

resize();


/* ========================================
   END OF FILE
   GRIMRIPX-GITHUB.
======================================== */
