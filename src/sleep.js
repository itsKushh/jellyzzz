// Jellyfin Web calls this factory when it loads the plugins listed in config.json.
window.JellyzzzSleep = () => class JellyzzzSleep {
    id = 'JellyzzzSleep';
    name = 'Jellyzzz';

    constructor({ playbackManager: playback, events, toast }) {
        let timer = null;
        let timeout;
        let panel;
        let anchor;
        const title = 'Minuteur de sommeil';

        function label() {
            if (!timer) return title;
            if (timer.endLabel) return timer.endLabel;
            return 'Arrêt dans ' + Math.max(0, Math.ceil((timer.deadline - Date.now()) / 60000)) + ' min';
        }

        function refreshButton() {
            for (const button of document.querySelectorAll('.jellyzzz-button')) {
                button.title = label();
                button.setAttribute('aria-label', label());
                button.style.color = timer ? 'var(--jf-palette-primary-main, #00a4dc)' : '';
            }
        }

        function clear(restoreAutoplay = true) {
            clearTimeout(timeout);
            // Jellyfin 12.4 consults this flag before it decides to play the next
            // queue item. Restore it only while the original item still owns it.
            if (restoreAutoplay && timer?.endLabel && timer.player === playback.getCurrentPlayer()
                && playback.currentItem(timer.player)?.Id === timer.itemId) {
                playback._playNextAfterEnded = timer.previousAutoplay;
            }
            timer = null;
            refreshButton();
        }

        function expire() {
            if (!timer?.deadline || Date.now() < timer.deadline) return;
            const player = playback.getCurrentPlayer();
            clear();
            if (player?.isLocalPlayer && playback.currentItem(player)) {
                Promise.resolve(playback.stop(player)).catch(() => toast('Impossible d’arrêter le lecteur.'));
            }
        }

        function close(restoreFocus = true) {
            if (!panel) return;
            panel.remove();
            panel = null;
            anchor.setAttribute('aria-expanded', 'false');
            if (restoreFocus && anchor.isConnected) anchor.focus({ preventScroll: true });
        }

        function position() {
            if (!panel) return;
            const rect = anchor.getBoundingClientRect();
            const x = Math.max(8, Math.min(rect.right - panel.offsetWidth, innerWidth - panel.offsetWidth - 8));
            const y = Math.max(8, Math.min(rect.top - panel.offsetHeight - 8, innerHeight - panel.offsetHeight - 8));
            Object.assign(panel.style, { left: x + 'px', top: y + 'px' });
        }

        function open(button) {
            if (panel) { close(); return; }
            const player = playback.getCurrentPlayer();
            if (!player?.isLocalPlayer) return;
            const item = playback.currentItem(player);
            anchor = button;
            panel = document.createElement('div');
            panel.className = 'dialog actionSheet';
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-label', title);
            Object.assign(panel.style, {
                position: 'fixed', inset: 'auto', margin: '0', zIndex: '100000',
                display: 'flex', flexDirection: 'column', justifyContent: 'flex-start',
                padding: '.6em', width: 'min(17em, calc(100vw - 2em))',
                maxHeight: 'calc(100vh - 2em)', overflowY: 'auto', boxSizing: 'border-box'
            });
            function choice(text, run) {
                const b = document.createElement('button');
                b.className = 'emby-button actionSheetMenuItem';
                b.type = 'button';
                b.textContent = text;
                b.onclick = run;
                panel.append(b);
                return b;
            }
            function armMinutes(minutes) {
                clear();
                timer = { deadline: Date.now() + minutes * 60000 };
                timeout = setTimeout(expire, minutes * 60000);
                confirmChoice('Arrêt dans ' + minutes + ' min');
            }
            function confirmChoice(message) {
                refreshButton();
                close();
                toast(message);
            }

            const heading = document.createElement('strong');
            heading.className = 'actionSheetTitle';
            heading.textContent = label();
            panel.append(heading);
            [15, 30, 45, 60].forEach(minutes => choice(minutes + ' min', () => armMinutes(minutes)));
            if (item && !player.getPlaylist && ['Episode', 'Movie'].includes(item.Type) && typeof playback._playNextAfterEnded === 'boolean') {
                const endLabel = item.Type === 'Episode' ? 'Après mon épisode' : 'Après mon film';
                choice(endLabel, () => {
                    if (player !== playback.getCurrentPlayer() || item.Id !== playback.currentItem(player)?.Id) {
                        close();
                        return;
                    }
                    clear();
                    timer = { player, itemId: item.Id, previousAutoplay: playback._playNextAfterEnded, endLabel };
                    playback._playNextAfterEnded = false;
                    confirmChoice('Arrêt à la fin de ' + (item.Type === 'Episode' ? 'cet épisode' : 'ce film'));
                });
            }

            const form = document.createElement('form');
            const input = document.createElement('input');
            input.className = 'emby-input';
            Object.assign(input, { type: 'number', min: '1', max: '1440', step: '1', required: true,
                inputMode: 'numeric', placeholder: 'Durée en minutes' });
            input.setAttribute('aria-label', 'Durée personnalisée en minutes');
            const submit = document.createElement('button');
            submit.className = 'emby-button raised';
            submit.textContent = 'Programmer';
            form.append(input, submit);
            form.onsubmit = e => { e.preventDefault(); if (form.reportValidity()) armMinutes(input.valueAsNumber); };
            panel.append(form);
            if (timer) choice('Annuler le minuteur', () => { clear(); confirmChoice('Minuteur annulé'); });
            panel.onkeydown = e => {
                e.stopPropagation();
                if (e.key === 'Escape') { e.preventDefault(); close(); }
                if (e.target.tagName !== 'INPUT' && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
                    const options = [...panel.querySelectorAll('button, input')];
                    const i = options.indexOf(document.activeElement);
                    const step = e.key === 'ArrowDown' ? 1 : -1;
                    options[(i + step + options.length) % options.length].focus();
                    e.preventDefault();
                }
            };
            (document.fullscreenElement || document.body).append(panel);
            position();
            button.setAttribute('aria-expanded', 'true');
            panel.querySelector('button').focus({ preventScroll: true });
        }

        function mount() {
            if (panel && !anchor.isConnected) close(false);
            for (const settings of document.querySelectorAll('#videoOsdPage .btnVideoOsdSettings')) {
                if (settings.parentElement.querySelector('.jellyzzz-button')) continue;
                const button = settings.cloneNode(false);
                button.classList.remove('btnVideoOsdSettings');
                button.classList.add('jellyzzz-button', 'paper-icon-button-light');
                button.type = 'button';
                button.setAttribute('aria-haspopup', 'dialog');
                button.setAttribute('aria-expanded', 'false');
                const moon = document.createElement('span');
                moon.className = 'largePaperIconButton';
                moon.setAttribute('aria-hidden', 'true');
                moon.innerHTML = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="M20.9 13A9 9 0 0 1 11 3.1a9 9 0 1 0 9.9 9.9Z"/></svg>';
                button.append(moon);
                button.onclick = e => { e.stopPropagation(); open(button); };
                settings.before(button);
                refreshButton();
            }
        }

        events.on(playback, 'playbackstop', (_, info) => {
            if (timer?.endLabel && info.player === timer.player) clear(false);
            else if (!info.nextItem && info.player?.isLocalPlayer) clear(false);
            close(false);
        });
        document.addEventListener('pointerdown', e => {
            if (panel && !panel.contains(e.target) && !anchor.contains(e.target)) close(false);
        }, true);
        document.addEventListener('viewhide', () => close(false), true);
        document.addEventListener('visibilitychange', expire);
        window.addEventListener('pageshow', expire);
        window.addEventListener('resize', position);
        new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
        mount();
    }
};
