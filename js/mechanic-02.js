
/* ========================================
   01. GLOBAL THEME SYNCHRONIZATION
======================================== */

function syncParentTheme() {

    document.documentElement.dataset.theme =
        parent.document.documentElement.dataset.theme ||
        'dark';

}

syncParentTheme();

new MutationObserver(syncParentTheme).observe(
    parent.document.documentElement,
    {
        attributes: true,
        attributeFilter: ['data-theme']
    }
);


/* ========================================
   02. RESPONSIVE IFRAME HEIGHT
   FIX: ResizeObserver Loop
======================================== */

let resizeRAF = null;
let lastFrameHeight = 0;

function resizeFrame() {

    if (resizeRAF !== null) {
        cancelAnimationFrame(resizeRAF);
    }

    resizeRAF = requestAnimationFrame(() => {

        resizeRAF = null;

        const main = document.querySelector('main');

        if (!main || !frameElement) return;

        const contentHeight =
            main.getBoundingClientRect().height;

        if (contentHeight <= 0) return;

        const newHeight = Math.ceil(
            contentHeight + 340
        );

        // Prevent unnecessary iframe resizing

        if (
            newHeight === lastFrameHeight &&
            frameElement.style.height === newHeight + 'px'
        ) {
            return;
        }

        lastFrameHeight = newHeight;

        frameElement.style.height = newHeight + 'px';

    });

}


/* ========================================
   03. RESIZE OBSERVER INITIALIZATION
======================================== */

const mainElement = document.querySelector('main');

if (mainElement) {

    const frameResizeObserver = new ResizeObserver(() => {
        resizeFrame();
    });

    frameResizeObserver.observe(mainElement);

    resizeFrame();

}


/* ========================================
   END OF FILE
   GRIMRIPX-GITHUB.
======================================== */
