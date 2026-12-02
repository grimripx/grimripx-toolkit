/* Theme and iframe sizing — defer writes outside ResizeObserver. */
function syncParentTheme() {
    document.documentElement.dataset.theme = parent.document.documentElement.dataset.theme || 'dark';
}
syncParentTheme();
new MutationObserver(syncParentTheme).observe(parent.document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
});
const mechanicMain = document.querySelector('main');
let mechanicResizeRAF = 0;
function resizeFrame() {
    if (mechanicResizeRAF) return;
    mechanicResizeRAF = requestAnimationFrame(() => {
        mechanicResizeRAF = 0;
        if (!frameElement || !mechanicMain) return;
        const height = mechanicMain.getBoundingClientRect().height;
        if (!height) return;
        const padding = document.getElementById('cmsPrep')?.hidden === false ? 24 : 340;
        const next = Math.ceil(height + padding) + 'px';
        if (frameElement.style.height !== next) frameElement.style.height = next;
    });
}
new ResizeObserver(resizeFrame).observe(mechanicMain);
resizeFrame();
