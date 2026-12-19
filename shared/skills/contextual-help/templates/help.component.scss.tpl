// Contextual help for __SCREEN__. Tokens only (--lt-*), sizes in rem; works in light and dark themes.

:host {
    display: inline-flex;
}

// The overlay panel and the sidebar are appended to <body>, so they need this one ::ng-deep block.
:host ::ng-deep {
    .__PREFIX__-help-trigger.p-button {
        color: var(--lt-primary);
    }
}

::ng-deep .__PREFIX__-help-quick.p-overlaypanel {
    width: min(24rem, calc(100vw - 2rem));
    border-radius: var(--lt-radius-card);
    box-shadow: var(--lt-shadow-menu);

    .help-quick__title {
        margin: 0 0 0.5rem;
        font-size: var(--lt-font-name);
        color: var(--lt-ink);
    }

    .help-quick__summary {
        margin: 0 0 0.75rem;
        font-size: var(--lt-font-body);
        color: var(--lt-ink-muted);
    }

    .help-quick__list,
    .help-quick__rules {
        margin: 0 0 0.75rem;
        padding-left: 1.25rem;
        font-size: var(--lt-font-body);
        color: var(--lt-ink);
    }

    .help-quick__rules {
        list-style: none;
        padding: 0.5rem 0.75rem;
        background: var(--lt-warn-soft);
        border: 1px solid var(--lt-warn-border);
        border-radius: var(--lt-radius-control);

        i {
            margin-right: 0.375rem;
            color: var(--lt-warn-icon);
        }
    }
}

::ng-deep .__PREFIX__-help-full.p-sidebar {
    width: min(36rem, 100vw);
    background: var(--lt-surface);
    transition: width 0.2s ease;

    &.is-wide {
        width: min(64rem, 100vw);
    }

    .p-sidebar-header {
        gap: 0.5rem;
        border-bottom: 1px solid var(--lt-border);
        background: var(--lt-head-bg);
    }

    .help-full__head {
        flex: 1;
    }

    .help-full__eyebrow {
        font-size: var(--lt-font-head);
        text-transform: uppercase;
        letter-spacing: 0.04rem;
        color: var(--lt-ink-muted);
    }

    .help-full__title {
        margin: 0.125rem 0 0;
        font-size: var(--lt-font-title);
        color: var(--lt-head-text);
    }

    .help-full__tools {
        position: sticky;
        top: 0;
        z-index: 1;
        padding: 0.75rem 0;
        background: var(--lt-surface);
    }

    .help-full__search,
    .help-full__search input {
        width: 100%;
    }

    .help-full__toc {
        display: flex;
        flex-wrap: wrap;
        gap: 0.375rem;
        margin-top: 0.625rem;
    }

    .help-chip {
        padding: 0.25rem 0.625rem;
        font-size: var(--lt-font-label);
        color: var(--lt-primary-strong);
        background: var(--lt-primary-soft);
        border: 1px solid var(--lt-primary-border);
        border-radius: var(--lt-radius-pill);
        cursor: pointer;

        &:focus-visible {
            outline: 0.125rem solid var(--lt-focus);
        }
    }

    .help-full__empty {
        color: var(--lt-ink-muted);
    }

    .help-card {
        margin-bottom: 0.75rem;
        padding: 0.875rem 1rem;
        font-size: var(--lt-font-body);
        color: var(--lt-ink);
        border: 1px solid var(--lt-border);
        border-radius: var(--lt-radius-card);
        scroll-margin-top: 7rem;

        &--warn {
            background: var(--lt-warn-soft);
            border-color: var(--lt-warn-border);
        }

        &--danger {
            background: var(--lt-danger-soft);
            border-color: var(--lt-danger-border);
        }
    }

    .help-card__title {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin: 0 0 0.5rem;
        font-size: var(--lt-font-name);

        i {
            color: var(--lt-primary);
        }
    }

    .help-table {
        width: 100%;
        border-collapse: collapse;

        th {
            text-align: left;
            font-size: var(--lt-font-head);
            color: var(--lt-ink-muted);
            background: var(--lt-head-bg);
        }

        th,
        td {
            padding: 0.375rem 0.5rem;
            border-bottom: 1px solid var(--lt-border-row);
            vertical-align: top;
        }
    }

    .help-required {
        color: var(--lt-danger);
    }

    .help-tone {
        display: inline-block;
        min-width: 5rem;
        margin-right: 0.5rem;
        padding: 0.125rem 0.5rem;
        font-size: var(--lt-font-label);
        border-radius: var(--lt-radius-pill);

        &--info { background: var(--lt-primary-soft); color: var(--lt-primary-strong); }
        &--success { background: var(--lt-success-soft); color: var(--lt-success); }
        &--warn { background: var(--lt-warn-soft); color: var(--lt-warn); }
        &--danger { background: var(--lt-danger-soft); color: var(--lt-danger); }
        &--neutral { background: var(--lt-neutral-soft); color: var(--lt-ink); }
    }

    .help-statuses,
    .help-bullets {
        margin: 0;
        padding-left: 1.25rem;
    }

    .help-statuses {
        list-style: none;
        padding: 0;

        li {
            margin-bottom: 0.375rem;
        }
    }

    .help-items dt,
    .help-problems dt {
        margin-top: 0.5rem;
        font-weight: 600;
    }

    .help-items dd,
    .help-problems dd {
        margin: 0.125rem 0 0;
        color: var(--lt-ink-muted);
    }

    kbd {
        padding: 0.0625rem 0.375rem;
        font-size: var(--lt-font-label);
        border: 1px solid var(--lt-border-input);
        border-radius: 0.25rem;
        background: var(--lt-neutral-soft);
    }

    .help-media {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
        gap: 0.75rem;

        img,
        video {
            width: 100%;
            border-radius: var(--lt-radius-control);
            border: 1px solid var(--lt-border);
        }

        figcaption {
            font-size: var(--lt-font-label);
            color: var(--lt-ink-muted);
        }
    }
}
