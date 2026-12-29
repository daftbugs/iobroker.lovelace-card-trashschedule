// TrashSchedule Card (Single-Bin, optional name, required icon, optional animation, tap-to-complete, i18n DE/EN)
// https://github.com/daftbugs/ioBroker.lovelace-card-trashschedule

const CARD_VERSION = '0.2';
const DOCS_URL = 'https://github.com/daftbugs/iobroker.lovelace-card-trashschedule';

console.info(
    `%c TRASHSCHEDULE-CARD %c v${CARD_VERSION} `,
    'color: #fff; font-weight: 700; background: #2c3e50; padding: 2px 6px; border-radius: 3px 0 0 3px;',
    'color: #2c3e50; font-weight: 700; background: #f1c40f; padding: 2px 6px; border-radius: 0 3px 3px 0;'
);

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === 'trashschedule-card')) {
    window.customCards.push({
        type: 'trashschedule-card',
        name: 'TrashSchedule Card',
        description: 'Zeigt einen einzelnen Abfalltyp mit MDI-Icon, Animation und Quittierung.',
        preview: false,
        documentationURL: DOCS_URL
    });
}

const TRASHSCHEDULE_TRANSLATIONS = {
    de: {
        text1: 'Heute rausstellen',
        text2: 'Heute wird abgeholt',
        daySingular: 'Tag',
        dayPlural: 'Tagen',
        inPrefix: 'In',
        emptyText: 'Kein Termin',
        errorRequired: 'trashschedule-card: daysleft, date und icon sind erforderlich.'
    },
    en: {
        text1: 'Put out today',
        text2: 'Collection today',
        daySingular: 'day',
        dayPlural: 'days',
        inPrefix: 'in',
        emptyText: 'No pickup',
        errorRequired: 'trashschedule-card: daysleft, date, and icon are required.'
    }
};

class TrashSchedule extends HTMLElement {
    static get version() {
        return CARD_VERSION;
    }

    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this._config = null;
        this._lastRenderKey = '';
        this._completedOverride = null;
    }

    setConfig(config) {
        if (!config || !config.daysleft || !config.date || !config.icon) {
            throw new Error(TRASHSCHEDULE_TRANSLATIONS.de.errorRequired);
        }

        this._config = {
            locale: undefined,
            timezone: undefined,
            name: '',
            iconSize: 48,
            animate: false,
            completed: '',
            allow_toggle_completed: false,
            ...config
        };

        const iconSize = Number(this._config.iconSize) || 48;

        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: block;
                }
                .container {
                    padding: 10px 12px 14px;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                }
                .trashcard {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 6px;
                    width: 100%;
                }
                .title {
                    font-size: 15px;
                    font-weight: 500;
                    color: var(--primary-text-color);
                    text-align: center;
                }
                .icon-wrap {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 50%;
                    padding: 4px;
                    user-select: none;
                    -webkit-tap-highlight-color: transparent;
                }
                .icon-wrap.is-interactive {
                    cursor: pointer;
                }
                .icon-wrap.is-interactive:hover {
                    background: rgba(127, 127, 127, 0.12);
                }
                .icon-wrap.is-interactive:active {
                    transform: scale(0.95);
                }
                ha-icon {
                    --mdc-icon-size: ${iconSize}px;
                    width: ${iconSize}px;
                    height: ${iconSize}px;
                    color: var(--disabled-text-color, #888);
                    transition: color 0.2s ease, opacity 0.2s ease;
                }

                /* Optionale Animation (nur wenn animate: true und nicht quittiert) */
                .trashcard:not(.is-completed)[data-animate="true"].is-tomorrow .icon-wrap {
                    animation: trash-pulse 2.4s ease-in-out infinite;
                }
                .trashcard:not(.is-completed)[data-animate="true"].is-today .icon-wrap {
                    animation: trash-pulse 0.9s ease-in-out infinite;
                }

                /* Quittierter Zustand: gedimmt/grau, keine Animation */
                .trashcard.is-completed ha-icon {
                    color: var(--disabled-text-color, #888) !important;
                    opacity: 0.45;
                }
                .trashcard.is-completed .days {
                    color: var(--disabled-text-color, #888);
                    font-weight: 400;
                    opacity: 0.75;
                }

                @keyframes trash-pulse {
                    0%, 100% {
                        transform: scale(1) rotate(0deg);
                    }
                    25% {
                        transform: scale(1.09) rotate(-4deg);
                    }
                    75% {
                        transform: scale(1.09) rotate(4deg);
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    .trashcard[data-animate="true"].is-tomorrow .icon-wrap,
                    .trashcard[data-animate="true"].is-today .icon-wrap {
                        animation: none;
                    }
                }

                .days {
                    font-size: 13px;
                    color: var(--secondary-text-color);
                    text-align: center;
                }
                .trashcard:not(.is-completed).is-today .days {
                    color: var(--error-color, #db4437);
                    font-weight: 600;
                }
                .trashcard:not(.is-completed).is-tomorrow .days {
                    color: var(--warning-color, #ffa600);
                    font-weight: 600;
                }
            </style>
            <ha-card>
                <div id="container" class="container"></div>
            </ha-card>
        `;

        const cardEl = this.shadowRoot.querySelector('ha-card');
        if (this._config.title) {
            cardEl.setAttribute('header', this._config.title);
        } else {
            cardEl.removeAttribute('header');
        }

        this._completedOverride = null;
        this._lastRenderKey = '';
        if (this._hass) {
            this.hass = this._hass;
        }
    }

    set hass(hass) {
        this._hass = hass;
        const cfg = this._config;
        if (!cfg || !hass || !hass.states) return;

        const container = this.shadowRoot.getElementById('container');
        if (!container) return;

        const { lang, locale } = this._resolveLocale(hass);
        const dict = TRASHSCHEDULE_TRANSLATIONS[lang] || TRASHSCHEDULE_TRANSLATIONS.de;

        const text1 = cfg.text1 || dict.text1;
        const text2 = cfg.text2 || dict.text2;
        const daySingular = cfg.daySingular || dict.daySingular;
        const dayPlural = cfg.dayPlural || dict.dayPlural;
        const emptyText = cfg.emptyText || dict.emptyText;

        const daysStateObj = hass.states[cfg.daysleft];
        const dateStateObj = cfg.date ? hass.states[cfg.date] : undefined;
        const colorStateObj = cfg.trashcolor ? hass.states[cfg.trashcolor] : undefined;
        const completedStateObj = cfg.completed ? hass.states[cfg.completed] : undefined;

        const daysRaw = daysStateObj ? String(daysStateObj.state) : '';
        const daysNum = Number.parseInt(daysRaw, 10);
        const nameText = String(cfg.name || '').trim();
        const iconName = this._normalizeIcon(cfg.icon);
        const animateEnabled = Boolean(cfg.animate);
        const colorRaw = this._sanitizeColor(
            cfg.icon_color || colorStateObj?.state || cfg.color || ''
        );
        const dateRaw = dateStateObj ? String(dateStateObj.state) : '';

        const backendCompleted = this._parseBool(completedStateObj?.state);
        if (this._completedOverride !== null && backendCompleted === this._completedOverride) {
            this._completedOverride = null;
        }
        const isCompleted = this._completedOverride !== null ? this._completedOverride : backendCompleted;
        const hasCompletedEntity = Boolean(cfg.completed);
        const isInteractive = hasCompletedEntity && (!isCompleted || Boolean(cfg.allow_toggle_completed));

        const renderKey = `${lang}|${locale}|${nameText}|${iconName}|${animateEnabled}|${hasCompletedEntity}|${isCompleted}|${isInteractive}|${daysRaw}|${dateRaw}|${colorRaw}`;
        if (renderKey === this._lastRenderKey) return;
        this._lastRenderKey = renderKey;

        const tz = cfg.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
        const eventDate = this._parseDate(dateRaw);
        const weekday = eventDate
            ? eventDate.toLocaleDateString(locale, { weekday: 'long', timeZone: tz })
            : '';

        let statusText = emptyText;
        let stateClass = '';

        if (Number.isFinite(daysNum)) {
            if (daysNum <= 0) {
                statusText = text2;
                stateClass = 'is-today';
            } else if (daysNum === 1) {
                statusText = text1;
                stateClass = 'is-tomorrow';
            } else {
                const unit = dayPlural;
                statusText = weekday
                    ? `${weekday} · ${dict.inPrefix} ${daysNum} ${unit}`
                    : `${dict.inPrefix} ${daysNum} ${unit}`;
            }
        }

        if (isCompleted) {
            stateClass = `${stateClass} is-completed`.trim();
        }

        const titleHtml = nameText
            ? `<div class="title">${this._escapeHtml(nameText)}</div>`
            : '';

        container.innerHTML = `
            <div class="trashcard ${stateClass}" data-animate="${animateEnabled}">
                ${titleHtml}
                <div class="icon-wrap ${isInteractive ? 'is-interactive' : ''}" role="${hasCompletedEntity ? 'button' : 'img'}" tabindex="${isInteractive ? '0' : '-1'}" aria-pressed="${isCompleted}">
                    <ha-icon icon="${this._escapeHtml(iconName)}" style="${colorRaw ? `color: ${colorRaw};` : ''}"></ha-icon>
                </div>
                <div class="days">${this._escapeHtml(statusText)}</div>
            </div>
        `;

        const iconWrap = container.querySelector('.icon-wrap');
        if (iconWrap && isInteractive) {
            const nextValue = !isCompleted;
            const handler = (ev) => {
                ev.stopPropagation();

                if (cfg.tap_action) {
                    this.dispatchEvent(new CustomEvent('hass-action', {
                        bubbles: true,
                        composed: true,
                        detail: {
                            config: cfg,
                            action: 'tap',
                        },
                    }));
                    return;
                }

                this._setCompleted(nextValue);
            };
            iconWrap.addEventListener('click', handler);
            iconWrap.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    handler(ev);
                }
            });
        }
    }

    _resolveLocale(hass) {
        const raw = String(
            this._config?.locale ||
            hass?.locale?.language ||
            hass?.language ||
            navigator.language ||
            'de'
        ).trim();
        const lang = raw.toLowerCase().startsWith('en') ? 'en' : 'de';
        return { lang, locale: raw || lang };
    }

    async _setCompleted(value) {
        const entityId = this._config?.completed;
        const hass = this._hass;
        if (!entityId || !hass) return;

        const boolVal = Boolean(value);
        this._completedOverride = boolVal;
        this._lastRenderKey = '';
        this.hass = hass;

        try {
            if (typeof hass.setState === 'function') {
                await hass.setState(entityId, boolVal);
                return;
            }
            if (typeof hass.callApi === 'function') {
                await hass.callApi('POST', `states/${entityId}`, { state: boolVal });
                return;
            }
            if (typeof hass.callService === 'function') {
                const domain = entityId.split('.')[0];
                if (domain === 'input_boolean') {
                    await hass.callService('input_boolean', boolVal ? 'turn_on' : 'turn_off', {
                        entity_id: entityId
                    });
                } else {
                    await hass.callService('homeassistant', boolVal ? 'turn_on' : 'turn_off', {
                        entity_id: entityId
                    });
                }
            }
        } catch (err) {
            console.warn('trashschedule-card: Konnte completed-Status nicht schreiben:', err);
        }
    }

    _parseBool(val) {
        if (typeof val === 'boolean') return val;
        const norm = String(val ?? '').trim().toLowerCase();
        return norm === 'true' || norm === 'on' || norm === '1';
    }

    _normalizeIcon(icon) {
        const val = String(icon || '').trim();
        if (!val) return 'mdi:trash-can-outline';
        return val.includes(':') ? val : `mdi:${val}`;
    }

    _parseDate(raw) {
        if (!raw) return null;
        if (/^\d+$/.test(raw)) {
            const num = Number(raw);
            const ms = num < 1e12 ? num * 1000 : num;
            const d = new Date(ms);
            return Number.isNaN(d.getTime()) ? null : d;
        }
        const d = new Date(raw);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    _sanitizeColor(val) {
        const trimmed = String(val || '').trim();
        if (/^(#[0-9a-fA-F]{3,8}|rgb(a)?\([^)]+\)|var\(--[a-zA-Z0-9_-]+\)|[a-zA-Z]{3,20})$/.test(trimmed)) {
            return trimmed;
        }
        return '';
    }

    _escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, (m) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[m]));
    }

    getCardSize() {
        return this._config?.name ? 2 : 1;
    }
}

customElements.define('trashschedule-card', TrashSchedule);
