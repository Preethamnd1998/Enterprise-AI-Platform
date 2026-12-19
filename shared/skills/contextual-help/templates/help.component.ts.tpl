import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccordionModule } from 'primeng/accordion';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { OverlayPanel, OverlayPanelModule } from 'primeng/overlaypanel';
import { SidebarModule } from 'primeng/sidebar';
import { TooltipModule } from 'primeng/tooltip';

import { __PREFIX_UPPER___HELP_CONTENT, __Pascal__HelpKey, HelpFull, HelpTopic } from './__PREFIX__-help-content';

/** One section of the full help panel, in display order. */
interface HelpSectionDef {
    id: keyof HelpFull;
    label: string;
    icon: string;
}

const SECTIONS: readonly HelpSectionDef[] = [
    { id: 'overview', label: 'Overview', icon: 'pi pi-info-circle' },
    { id: 'prerequisites', label: 'Before you start', icon: 'pi pi-lock' },
    { id: 'tasks', label: 'How to', icon: 'pi pi-list-check' },
    { id: 'fields', label: 'Fields', icon: 'pi pi-table' },
    { id: 'rules', label: 'Business rules', icon: 'pi pi-shield' },
    { id: 'statuses', label: 'Statuses and colours', icon: 'pi pi-circle-fill' },
    { id: 'actions', label: 'Actions and buttons', icon: 'pi pi-bolt' },
    { id: 'shortcuts', label: 'Keyboard shortcuts', icon: 'pi pi-desktop' },
    { id: 'examples', label: 'Examples', icon: 'pi pi-lightbulb' },
    { id: 'troubleshooting', label: 'Troubleshooting', icon: 'pi pi-wrench' },
    { id: 'notes', label: 'Important notes', icon: 'pi pi-exclamation-triangle' },
    { id: 'faqs', label: 'FAQs', icon: 'pi pi-question' },
    { id: 'related', label: 'Related screens', icon: 'pi pi-link' },
    { id: 'media', label: 'Images and videos', icon: 'pi pi-images' },
    { id: 'whatsNew', label: "What's new", icon: 'pi pi-star' },
];

/**
 * Contextual help for __SCREEN__: a "?" that opens basic help in a popover and full help in a
 * non-modal side panel. Use one instance per scope: `topicKey="page"` in the page header and the
 * section key in a section header (`isCompact` for the smaller trigger).
 */
@Component({
    selector: '__SELECTOR__',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        AccordionModule,
        ButtonModule,
        InputTextModule,
        OverlayPanelModule,
        SidebarModule,
        TooltipModule,
    ],
    templateUrl: './__PREFIX__-help.component.html',
    styleUrls: ['./__PREFIX__-help.component.scss'],
})
export class __Pascal__HelpComponent implements OnChanges {
    @Input() topicKey: __Pascal__HelpKey = 'page';
    /** Smaller trigger for section headers. */
    @Input() isCompact = false;

    topic: HelpTopic = __PREFIX_UPPER___HELP_CONTENT.page;
    visibleSections: HelpSectionDef[] = [];
    isFullOpen = false;
    isWide = false;
    searchText = '';

    ngOnChanges(): void {
        this.topic = __PREFIX_UPPER___HELP_CONTENT[this.topicKey] ?? __PREFIX_UPPER___HELP_CONTENT.page;
        this.applySearch();
    }

    openFull(quickPanel: OverlayPanel): void {
        quickPanel.hide();
        this.isFullOpen = true;
    }

    toggleWide(): void {
        this.isWide = !this.isWide;
    }

    onSearchChange(text: string): void {
        this.searchText = text;
        this.applySearch();
    }

    scrollTo(sectionId: string): void {
        document.getElementById(this.anchorId(sectionId))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    trackById(_index: number, section: HelpSectionDef): string {
        return section.id;
    }

    anchorId(sectionId: string): string {
        return `__PREFIX__-help-${this.topicKey}-${sectionId}`;
    }

    /** Keeps the sections that have content and, when searching, contain the search text. */
    private applySearch(): void {
        const query = this.searchText.trim().toLowerCase();
        this.visibleSections = SECTIONS.filter((section) => {
            const value = this.topic.full[section.id];
            const hasContent = Array.isArray(value) ? value.length > 0 : !!value;
            return hasContent && (!query || JSON.stringify(value).toLowerCase().includes(query));
        });
    }
}
