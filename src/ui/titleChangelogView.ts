/**
 * File: src/ui/titleChangelogView.ts — title-screen release notes presentation.
 * Frontend UI; owns opener, native modal, release selector and text rendering.
 * Does not start gameplay, fetch GitHub, alter simulation or publish releases.
 * Depends on browser DOM and the release data contract; consumer hudController.ts.
 * Exports ReleaseNote, TitleChangelogView; newest entry must equal GAME_VERSION.
 * Units: semantic versions and ISO calendar dates; no geographical units.
 * Deterministic from bundled data; close on mode exit and dispose; no global listeners.
 * Native modal owns focus; keyboard events must not reach global world-entry shortcuts.
 * Invalid version/history fails explicitly; no HTML interpretation of release content.
 * Tests: tests/browser/title_changelog_ui.py; docs r146-title-changelog-contract.md, r147-release-notes-audit.md.
 * Status: integrated; R149 locked build and HUD fixture pass; deployed gameplay unverified.
 */
export interface ReleaseNote {
  readonly version: string;
  readonly date: string | null;
  readonly backend: readonly string[];
  readonly frontend: readonly string[];
  readonly limitations: readonly string[];
}

export class TitleChangelogView {
  readonly element = document.createElement('div');
  private readonly opener = document.createElement('button');
  private readonly dialog = document.createElement('dialog');
  private readonly selector = document.createElement('select');
  private readonly content = document.createElement('article');
  private readonly closeButton = document.createElement('button');
  private disposed = false;

  constructor(private readonly releases: readonly ReleaseNote[], version: string) {
    // A stale changelog is a build/configuration fault, not a new release.
    if (releases[0]?.version !== version) throw new Error('Changelog release version mismatch');
    this.element.className = 'title-changelog';
    this.opener.type = 'button';
    this.opener.className = 'title-changelog-open';
    this.opener.textContent = 'Changelog';
    this.opener.setAttribute('aria-haspopup', 'dialog');
    this.dialog.className = 'title-changelog-dialog';
    this.dialog.setAttribute('aria-label', '10-99 release changelog');
    const heading = document.createElement('h2');
    heading.textContent = '10-99 changelog';
    const label = document.createElement('label');
    label.textContent = 'Release version ';
    // Select a single historical release; do not instantiate an unbounded DOM history.
    for (const [index, release] of releases.entries()) {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = `v${release.version} — ${release.date ?? 'Date not recorded'}`;
      this.selector.append(option);
    }
    label.append(this.selector);
    this.closeButton.type = 'button';
    this.closeButton.textContent = 'Close changelog';
    this.closeButton.className = 'title-changelog-close';
    this.dialog.append(heading, label, this.content, this.closeButton);
    this.element.append(this.opener, this.dialog);
    // Native showModal keeps the title form inert and preserves focus ownership.
    this.opener.addEventListener('click', this.open);
    this.closeButton.addEventListener('click', this.close);
    this.selector.addEventListener('change', this.render);
    this.dialog.addEventListener('keydown', this.consumeKey);
    this.render();
  }

  /** Keep native keyboard behavior, including Escape, but never bubble to scene shortcuts. */
  private readonly consumeKey = (event: KeyboardEvent): void => { event.stopPropagation(); };

  /** Always reopen on the currently built release. */
  private readonly open = (): void => {
    if (this.disposed || this.dialog.open) return;
    this.selector.selectedIndex = 0;
    this.render();
    this.dialog.showModal();
    this.closeButton.focus();
  };

  /** Release modal ownership before the title screen becomes inert or hidden. */
  readonly close = (): void => {
    if (this.dialog.open) this.dialog.close();
  };

  /** Content is plain text; release notes can never inject active markup. */
  private readonly render = (): void => {
    const release = this.releases[this.selector.selectedIndex];
    if (!release) throw new Error('Unknown changelog release selection');
    const heading = document.createElement('h3');
    heading.textContent = `v${release.version} — ${release.date ?? 'Date not recorded'}`;
    this.content.replaceChildren(heading);
    for (const [name, entries] of [
      ['Frontend / playable world', release.frontend],
      ['Backend / world engine', release.backend],
      ['Known limitations', release.limitations],
    ] as const) {
      const section = document.createElement('section');
      const title = document.createElement('h4');
      title.textContent = name;
      const list = document.createElement('ul');
      for (const entry of entries) {
        const item = document.createElement('li');
        item.textContent = entry;
        list.append(item);
      }
      section.append(title, list);
      this.content.append(section);
    }
  };

  /** Idempotent cleanup; do not leave a detached top-layer modal. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.close();
    this.opener.removeEventListener('click', this.open);
    this.closeButton.removeEventListener('click', this.close);
    this.selector.removeEventListener('change', this.render);
    this.dialog.removeEventListener('keydown', this.consumeKey);
    this.element.remove();
  }
}
