<!-- Trigger -->
<p-button
    icon="pi pi-question-circle"
    [rounded]="true"
    [text]="true"
    [size]="isCompact ? 'small' : undefined"
    styleClass="__PREFIX__-help-trigger"
    pTooltip="Help"
    tooltipPosition="left"
    [ariaLabel]="'Help for ' + topic.title"
    (onClick)="quickPanel.toggle($event)"
></p-button>

<!-- Basic help -->
<p-overlayPanel #quickPanel styleClass="__PREFIX__-help-quick" [ariaCloseLabel]="'Close help'">
    <section class="help-quick" [attr.aria-label]="'Quick help: ' + topic.title">
        <h3 class="help-quick__title">{{ topic.title }}</h3>
        <p class="help-quick__summary">{{ topic.basic.summary }}</p>

        <ol class="help-quick__list" *ngIf="topic.basic.keySteps?.length">
            <li *ngFor="let step of topic.basic.keySteps">{{ step }}</li>
        </ol>

        <ul class="help-quick__rules" *ngIf="topic.basic.keyRules?.length">
            <li *ngFor="let rule of topic.basic.keyRules"><i class="pi pi-shield" aria-hidden="true"></i>{{ rule }}</li>
        </ul>

        <p-button
            label="Open full help"
            icon="pi pi-arrow-right"
            iconPos="right"
            [link]="true"
            styleClass="help-quick__more"
            (onClick)="openFull(quickPanel)"
        ></p-button>
    </section>
</p-overlayPanel>

<!-- Full help -->
<p-sidebar
    [(visible)]="isFullOpen"
    position="right"
    [modal]="false"
    [blockScroll]="false"
    [styleClass]="'__PREFIX__-help-full' + (isWide ? ' is-wide' : '')"
    [ariaCloseLabel]="'Close help'"
>
    <ng-template pTemplate="header">
        <div class="help-full__head">
            <span class="help-full__eyebrow">{{ topic.scope === 'page' ? 'Help for this page' : 'Help for this section' }}</span>
            <h2 class="help-full__title">{{ topic.title }}</h2>
        </div>
        <p-button
            [icon]="isWide ? 'pi pi-window-minimize' : 'pi pi-window-maximize'"
            [rounded]="true"
            [text]="true"
            [ariaLabel]="isWide ? 'Narrow the help panel' : 'Widen the help panel'"
            (onClick)="toggleWide()"
        ></p-button>
    </ng-template>

    <div class="help-full__tools">
        <span class="p-input-icon-left help-full__search">
            <i class="pi pi-search" aria-hidden="true"></i>
            <input
                pInputText
                type="search"
                placeholder="Search this help"
                aria-label="Search this help"
                [ngModel]="searchText"
                (ngModelChange)="onSearchChange($event)"
            />
        </span>
        <nav class="help-full__toc" aria-label="Help contents">
            <button type="button" class="help-chip" *ngFor="let section of visibleSections; trackBy: trackById" (click)="scrollTo(section.id)">
                {{ section.label }}
            </button>
        </nav>
    </div>

    <p class="help-full__empty" *ngIf="!visibleSections.length">No help matches "{{ searchText }}".</p>

    <section class="help-card" *ngFor="let section of visibleSections; trackBy: trackById" [id]="anchorId(section.id)"
        [ngClass]="{ 'help-card--warn': section.id === 'rules', 'help-card--danger': section.id === 'notes' }">
        <h3 class="help-card__title"><i [class]="section.icon" aria-hidden="true"></i>{{ section.label }}</h3>

        <ng-container [ngSwitch]="section.id">
            <p *ngSwitchCase="'overview'">{{ topic.full.overview }}</p>

            <div *ngSwitchCase="'tasks'">
                <div class="help-task" *ngFor="let task of topic.full.tasks">
                    <h4>{{ task.title }}</h4>
                    <ol><li *ngFor="let step of task.steps">{{ step }}</li></ol>
                </div>
            </div>

            <table *ngSwitchCase="'fields'" class="help-table">
                <thead><tr><th scope="col">Field</th><th scope="col">Meaning</th><th scope="col">Format / example</th></tr></thead>
                <tbody>
                    <tr *ngFor="let field of topic.full.fields">
                        <td>{{ field.name }}<span class="help-required" *ngIf="field.isRequired"> (required)</span></td>
                        <td>{{ field.description }}</td>
                        <td>{{ field.format }}<span *ngIf="field.example"> e.g. {{ field.example }}</span></td>
                    </tr>
                </tbody>
            </table>

            <ul *ngSwitchCase="'statuses'" class="help-statuses">
                <li *ngFor="let status of topic.full.statuses">
                    <span class="help-tone" [ngClass]="'help-tone--' + status.tone">{{ status.label }}</span>{{ status.meaning }}
                </li>
            </ul>

            <dl *ngSwitchCase="'troubleshooting'" class="help-problems">
                <ng-container *ngFor="let item of topic.full.troubleshooting">
                    <dt>{{ item.problem }}</dt>
                    <dd><strong>Cause:</strong> {{ item.cause }}<br /><strong>Fix:</strong> {{ item.fix }}</dd>
                </ng-container>
            </dl>

            <p-accordion *ngSwitchCase="'faqs'" [multiple]="true">
                <p-accordionTab *ngFor="let faq of topic.full.faqs" [header]="faq.name">{{ faq.description }}</p-accordionTab>
            </p-accordion>

            <ul *ngSwitchCase="'related'" class="help-items">
                <li *ngFor="let link of topic.full.related">
                    <a *ngIf="link.route; else plainLabel" [href]="link.route">{{ link.label }}</a>
                    <ng-template #plainLabel><strong>{{ link.label }}</strong></ng-template>: {{ link.description }}
                </li>
            </ul>

            <div *ngSwitchCase="'media'" class="help-media">
                <figure *ngFor="let item of topic.full.media">
                    <video *ngIf="item.src.endsWith('.mp4'); else picture" [src]="item.src" controls [attr.aria-label]="item.alt"></video>
                    <ng-template #picture><img [src]="item.src" [alt]="item.alt" loading="lazy" /></ng-template>
                    <figcaption *ngIf="item.caption">{{ item.caption }}</figcaption>
                </figure>
            </div>

            <ul *ngSwitchCase="'prerequisites'" class="help-bullets"><li *ngFor="let line of topic.full.prerequisites">{{ line }}</li></ul>
            <ul *ngSwitchCase="'rules'" class="help-bullets"><li *ngFor="let line of topic.full.rules">{{ line }}</li></ul>
            <ul *ngSwitchCase="'notes'" class="help-bullets"><li *ngFor="let line of topic.full.notes">{{ line }}</li></ul>

            <!-- actions, shortcuts, examples, whatsNew: name + description -->
            <dl *ngSwitchDefault class="help-items">
                <ng-container *ngFor="let item of $any(topic.full[section.id])">
                    <dt><kbd *ngIf="section.id === 'shortcuts'; else itemName">{{ item.name }}</kbd><ng-template #itemName>{{ item.name }}</ng-template></dt>
                    <dd>{{ item.description }}</dd>
                </ng-container>
            </dl>
        </ng-container>
    </section>
</p-sidebar>
