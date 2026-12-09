// Resolve against the script URL to keep reverse-proxy base paths intact.
const jellyzzzStyles = document.createElement('link');
jellyzzzStyles.rel = 'stylesheet';
jellyzzzStyles.href = new URL('sleep.css?v=1.2.0', document.currentScript.src).href;
document.head.append(jellyzzzStyles);

const jellyzzzMessages = {
    "en": {
        "title": "Sleep timer",
        "remaining": "Stop in {n} min",
        "episode": "After this episode",
        "movie": "After this movie",
        "episodeSet": "Playback will stop after this episode",
        "movieSet": "Playback will stop after this movie",
        "minutes": "Duration in minutes",
        "set": "Set timer",
        "cancel": "Cancel timer",
        "cancelled": "Sleep timer cancelled",
        "failed": "Could not stop playback."
    },
    "fr": {
        "title": "Minuteur de sommeil",
        "remaining": "Arrêt dans {n} min",
        "episode": "Après mon épisode",
        "movie": "Après mon film",
        "episodeSet": "Arrêt à la fin de cet épisode",
        "movieSet": "Arrêt à la fin de ce film",
        "minutes": "Durée en minutes",
        "set": "Programmer",
        "cancel": "Annuler le minuteur",
        "cancelled": "Minuteur annulé",
        "failed": "Impossible d’arrêter le lecteur."
    },
    "de": {
        "title": "Einschlaftimer",
        "remaining": "Stopp in {n} Min.",
        "episode": "Nach dieser Folge",
        "movie": "Nach diesem Film",
        "episodeSet": "Wiedergabe endet nach dieser Folge",
        "movieSet": "Wiedergabe endet nach diesem Film",
        "minutes": "Dauer in Minuten",
        "set": "Timer starten",
        "cancel": "Timer abbrechen",
        "cancelled": "Timer abgebrochen",
        "failed": "Wiedergabe konnte nicht gestoppt werden."
    },
    "es": {
        "title": "Temporizador de sueño",
        "remaining": "Detener en {n} min",
        "episode": "Después de este episodio",
        "movie": "Después de esta película",
        "episodeSet": "La reproducción se detendrá al terminar este episodio",
        "movieSet": "La reproducción se detendrá al terminar esta película",
        "minutes": "Duración en minutos",
        "set": "Programar",
        "cancel": "Cancelar temporizador",
        "cancelled": "Temporizador cancelado",
        "failed": "No se pudo detener la reproducción."
    },
    "it": {
        "title": "Timer di spegnimento",
        "remaining": "Arresto tra {n} min",
        "episode": "Dopo questo episodio",
        "movie": "Dopo questo film",
        "episodeSet": "La riproduzione terminerà dopo questo episodio",
        "movieSet": "La riproduzione terminerà dopo questo film",
        "minutes": "Durata in minuti",
        "set": "Imposta timer",
        "cancel": "Annulla timer",
        "cancelled": "Timer annullato",
        "failed": "Impossibile interrompere la riproduzione."
    },
    "pt": {
        "title": "Temporizador de sono",
        "remaining": "Parar em {n} min",
        "episode": "Após este episódio",
        "movie": "Após este filme",
        "episodeSet": "A reprodução terminará após este episódio",
        "movieSet": "A reprodução terminará após este filme",
        "minutes": "Duração em minutos",
        "set": "Programar",
        "cancel": "Cancelar temporizador",
        "cancelled": "Temporizador cancelado",
        "failed": "Não foi possível parar a reprodução."
    }
};

// Jellyfin Web calls this factory when it loads the plugins listed in config.json.
window.JellyzzzSleep = () => class JellyzzzSleep {
    id = 'JellyzzzSleep';
    name = 'Jellyzzz';

    constructor({ playbackManager: playback, events, toast }) {
        let timer = null;
        let timeout;
        let panel;
        let anchor;
        function messages() {
            const language = document.documentElement.lang.toLowerCase().split('-')[0];
            return jellyzzzMessages[language] || jellyzzzMessages.en;
        }

        function durationText(minutes) {
            return messages().remaining.replace('{n}', minutes.toLocaleString(document.documentElement.lang || 'en'));
        }

        function label() {
            if (!timer) return messages().title;
            if (timer.endLabel) return messages()[timer.endLabel];
            return durationText(Math.max(0, Math.ceil((timer.deadline - Date.now()) / 60000)));
        }

        function refreshButton() {
            for (const button of document.querySelectorAll('.jellyzzz-button')) {
                const icon = button.querySelector('.material-icons');
                icon.classList.toggle('bedtime_off', !!timer);
                icon.classList.toggle('bedtime', !timer);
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
                Promise.resolve(playback.stop(player)).catch(() => toast(messages().failed));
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
            panel.id = 'jellyzzz-panel';
            panel.className = 'dialog';
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-label', messages().title);
            function choice(text, run, container = panel) {
                const b = document.createElement('button');
                b.className = 'emby-button actionSheetMenuItem';
                b.type = 'button';
                b.textContent = text;
                b.onclick = run;
                container.append(b);
                return b;
            }
            function armMinutes(minutes) {
                clear();
                timer = { deadline: Date.now() + minutes * 60000 };
                timeout = setTimeout(expire, minutes * 60000);
                confirmChoice(durationText(minutes));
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
            const presets = document.createElement('div');
            presets.className = 'jellyzzz-presets';
            panel.append(presets);
            [15, 30, 45, 60].forEach(minutes => choice(minutes + ' min', () => armMinutes(minutes), presets));
            if (item && !player.getPlaylist && ['Episode', 'Movie'].includes(item.Type) && typeof playback._playNextAfterEnded === 'boolean') {
                const endLabel = item.Type === 'Episode' ? 'episode' : 'movie';
                choice(messages()[endLabel], () => {
                    if (player !== playback.getCurrentPlayer() || item.Id !== playback.currentItem(player)?.Id) {
                        close();
                        return;
                    }
                    clear();
                    timer = { player, itemId: item.Id, previousAutoplay: playback._playNextAfterEnded, endLabel };
                    playback._playNextAfterEnded = false;
                    confirmChoice(messages()[endLabel + 'Set']);
                });
            }

            const form = document.createElement('form');
            const input = document.createElement('input');
            input.className = 'emby-input';
            Object.assign(input, { type: 'number', min: '1', max: '1440', step: '1', required: true,
                inputMode: 'numeric', placeholder: '1–1440' });
            input.setAttribute('aria-label', messages().minutes);
            const submit = document.createElement('button');
            submit.className = 'emby-button raised';
            submit.textContent = messages().set;
            const inputLabel = document.createElement('label');
            input.id = 'jellyzzz-minutes';
            inputLabel.htmlFor = input.id;
            inputLabel.textContent = messages().minutes;
            form.append(inputLabel, input, submit);
            form.onsubmit = e => { e.preventDefault(); if (form.reportValidity()) armMinutes(input.valueAsNumber); };
            panel.append(form);
            if (timer) choice(messages().cancel, () => { clear(); confirmChoice(messages().cancelled); });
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
                const divider = settings.parentElement.querySelector(':scope > .osdTimeText');
                if (!divider) continue;
                const existing = settings.parentElement.querySelector(':scope > .jellyzzz-button');
                if (existing) {
                    if (divider.nextElementSibling !== existing) divider.after(existing);
                    continue;
                }
                const button = settings.cloneNode(false);
                button.classList.remove('btnVideoOsdSettings');
                button.classList.add('jellyzzz-button', 'paper-icon-button-light');
                button.type = 'button';
                button.setAttribute('aria-haspopup', 'dialog');
                button.setAttribute('aria-expanded', 'false');
                const moon = document.createElement('span');
                moon.className = 'xlargePaperIconButton material-icons bedtime';
                moon.setAttribute('aria-hidden', 'true');
                button.append(moon);
                button.onclick = e => { e.stopPropagation(); open(button); };
                divider.after(button);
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
        new MutationObserver(() => {
            close(false);
            refreshButton();
        }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
        new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
        mount();
    }
};
