# QA checklist

```
Content
- [ ] Page topic exists with basic.summary and full.overview; each complex section has a topic.
- [ ] Each rule, status and error in help matches the code or the story (source noted in the MR).
- [ ] No TODO, no patient, customer or environment data, no help text in the HTML.
- [ ] Field tips match the Fields rows word for word.

Look (light and dark theme)
- [ ] Page "?" is the last header item; section "?" sits in its section header.
- [ ] Basic popover 24rem; full panel 36rem, wide 64rem, full width on a narrow window.
- [ ] Only --lt-* tokens and rem sizes; no hex, gradient or px (except 1px borders).
- [ ] Rules card amber, notes card red, status chips match the screen's status colours.

Behaviour
- [ ] "Open full help" closes the popover and opens the panel; the screen stays usable beside it.
- [ ] Search filters sections and chips; clearing restores them; no-match text shows.
- [ ] Contents chips scroll to their section below the sticky tools.
- [ ] Esc closes popover and panel; focus goes back to the trigger.
- [ ] No network call when help opens (DevTools Network tab).

Accessibility
- [ ] Trigger, field tips and chips are reachable by Tab and have accessible names.
- [ ] Headings h2 → h3 → h4; tables have column headers; images have alt text.

Tests
- [ ] The help spec passes (topics complete, no TODO, search, wide toggle, aria-label).
- [ ] The touched module builds; existing specs of the host still pass.
```
