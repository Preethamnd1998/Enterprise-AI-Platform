/**
 * Contextual help content for __SCREEN__.
 *
 * Static data only: no API calls, no patient data, no tenant names. Each rule here is enforced by the
 * code or stated in the story. Update this file in the same MR as any behaviour change.
 */

/** Tone of a status chip; maps to the --lt-* success/warn/danger/primary/neutral tokens. */
export type HelpTone = 'info' | 'success' | 'warn' | 'danger' | 'neutral';

export interface HelpItem {
    name: string;
    description: string;
}

export interface HelpTask {
    title: string;
    steps: string[];
}

export interface HelpField {
    name: string;
    description: string;
    isRequired?: boolean;
    format?: string;
    example?: string;
}

export interface HelpStatus {
    label: string;
    meaning: string;
    tone: HelpTone;
}

export interface HelpProblem {
    problem: string;
    cause: string;
    fix: string;
}

export interface HelpLink {
    label: string;
    description: string;
    /** In-app route; leave empty when the link is text only. */
    route?: string;
}

export interface HelpMedia {
    /** Path under src/assets/help/__PREFIX__/ (png, svg, gif or mp4). */
    src: string;
    alt: string;
    caption?: string;
}

/** Basic help: what the quick popover shows. Keep it readable in 10 seconds. */
export interface HelpBasic {
    summary: string;
    keySteps?: string[];
    keyRules?: string[];
}

/** Full help: what the side panel shows. Only `overview` is required. */
export interface HelpFull {
    overview: string;
    prerequisites?: string[];
    tasks?: HelpTask[];
    fields?: HelpField[];
    rules?: string[];
    statuses?: HelpStatus[];
    actions?: HelpItem[];
    shortcuts?: HelpItem[];
    examples?: HelpItem[];
    troubleshooting?: HelpProblem[];
    notes?: string[];
    faqs?: HelpItem[];
    related?: HelpLink[];
    media?: HelpMedia[];
    whatsNew?: HelpItem[];
}

export interface HelpTopic {
    title: string;
    scope: 'page' | 'section';
    basic: HelpBasic;
    full: HelpFull;
}

export type __Pascal__HelpKey = __KEYS__;

const PAGE: HelpTopic = {
    title: '__SCREEN__',
    scope: 'page',
    basic: {
        summary: 'TODO: one sentence on what this screen is for.',
        keySteps: ['TODO: first step', 'TODO: second step'],
        keyRules: ['TODO: the rule users most often break'],
    },
    full: {
        overview: 'TODO: two to four sentences: purpose, who uses it, what it changes.',
        prerequisites: [],
        tasks: [{ title: 'TODO: task name', steps: ['TODO: step'] }],
        fields: [],
        rules: [],
        statuses: [],
        actions: [],
        shortcuts: [],
        examples: [],
        troubleshooting: [],
        notes: [],
        faqs: [],
        related: [],
        media: [],
        whatsNew: [],
    },
};

/** Topic per key. Add one const per complex section and register it here. */
export const __PREFIX_UPPER___HELP_CONTENT: Record<__Pascal__HelpKey, HelpTopic> = {
    page: PAGE,
};
