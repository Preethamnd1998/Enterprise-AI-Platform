import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { __Pascal__HelpComponent } from './__PREFIX__-help.component';
import { __PREFIX_UPPER___HELP_CONTENT } from './__PREFIX__-help-content';

describe('__Pascal__HelpComponent', () => {
    let fixture: ComponentFixture<__Pascal__HelpComponent>;
    let component: __Pascal__HelpComponent;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [__Pascal__HelpComponent, NoopAnimationsModule],
        }).compileComponents();

        fixture = TestBed.createComponent(__Pascal__HelpComponent);
        component = fixture.componentInstance;
        component.ngOnChanges();
        fixture.detectChanges();
    });

    it('shows the page topic by default', () => {
        expect(component.topic).toBe(__PREFIX_UPPER___HELP_CONTENT.page);
    });

    it('has basic help and an overview for every topic', () => {
        Object.values(__PREFIX_UPPER___HELP_CONTENT).forEach((topic) => {
            expect(topic.basic.summary.trim().length).toBeGreaterThan(0);
            expect(topic.full.overview.trim().length).toBeGreaterThan(0);
        });
    });

    it('has no TODO text left in the content', () => {
        expect(JSON.stringify(__PREFIX_UPPER___HELP_CONTENT)).not.toContain('TODO');
    });

    it('lists only sections that have content, overview first', () => {
        expect(component.visibleSections[0].id).toBe('overview');
        component.visibleSections.forEach((section) => {
            const value = component.topic.full[section.id];
            expect(Array.isArray(value) ? value.length : value).toBeTruthy();
        });
    });

    it('filters sections by the search text and restores them when cleared', () => {
        const allCount = component.visibleSections.length;
        component.onSearchChange('zzz-no-match');
        expect(component.visibleSections.length).toBe(0);
        component.onSearchChange('');
        expect(component.visibleSections.length).toBe(allCount);
    });

    it('toggles the wide panel', () => {
        component.toggleWide();
        expect(component.isWide).toBeTrue();
    });

    it('gives the trigger an accessible name', () => {
        const button: HTMLElement = fixture.nativeElement.querySelector('button');
        expect(button.getAttribute('aria-label')).toContain(component.topic.title);
    });
});
