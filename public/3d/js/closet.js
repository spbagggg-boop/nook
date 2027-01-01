/* Nook 3D · 옷장 시트 — 20벌 썸네일, 10번만 실제 3D 착용, 나머지는 준비 중 (0원 3D 변환 대기) */

export const OUTFITS = [
  { n: 1, name: '먹빛 교차 도포' },
  { n: 2, name: '적갈빛 긴 코트' },
  { n: 3, name: '자주빛 반소매 도포' },
  { n: 4, name: '버건디 망토 원피스' },
  { n: 5, name: '와인빛 숄 케이프' },
  { n: 6, name: '크림빛 니트 케이프' },
  { n: 7, name: '숲빛 후드 코트' },
  { n: 8, name: '남청 후드 롱코트' },
  { n: 9, name: '아이보리 원피스와 와인 숄' },
  { n: 10, name: '먹빛 비대칭 망토' },
  { n: 11, name: '버건디 패딩 조끼' },
  { n: 12, name: '아이보리 두루마기와 검정 스커트' },
  { n: 13, name: '와인 숏 볼레로와 베이지 팬츠' },
  { n: 14, name: '차콜 터틀넥 스웨터' },
  { n: 15, name: '시폰 레이어드 원피스' },
  { n: 16, name: '데님 멜빵바지' },
  { n: 17, name: '버건디 재킷과 플리츠 스커트' },
  { n: 18, name: '아이보리 블라우스와 와이드 슬랙스' },
  { n: 19, name: '올리브 멜빵 스커트' },
  { n: 20, name: '먹빛 케이프와 와인 점프수트' },
];
export const ACTIVE_OUTFIT = 10;
const READY_TEXT = '준비 중 (0원 3D 변환 대기)';

export class Closet {
  constructor({ sheet, grid, onPick, onOpenChange }) {
    this.sheet = sheet;
    this.grid = grid;
    this.onPick = onPick || (() => {});
    this.onOpenChange = onOpenChange || (() => {});
    this.isOpen = false;
    this._render();
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen) this.setOpen(false); });
  }

  _render() {
    const frag = document.createDocumentFragment();
    for (const o of OUTFITS) {
      const active = o.n === ACTIVE_OUTFIT;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'outfit-card' + (active ? ' active' : '');
      b.dataset.n = String(o.n);
      b.title = `${o.n}번 · ${o.name}` + (active ? ' — 착용 중' : ` — ${READY_TEXT}`);
      b.setAttribute('aria-label', `${o.n}번 옷 · ${o.name} — ` + (active ? '착용 중 (실제 3D)' : READY_TEXT));
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.innerHTML = `
        <span class="oc-num">${o.n}</span>
        ${active ? '<span class="oc-badge">착용 중</span>' : ''}
        <span class="oc-thumb"><img src="assets/outfits/outfit_${String(o.n).padStart(2, '0')}.png" alt="${o.name} 썸네일" draggable="false" loading="eager"></span>
        <span class="oc-txt">${active
          ? '<b>실제 3D</b><small>Outfit #10</small>'
          : '<b>준비 중</b><small>(0원 3D 변환 대기)</small>'}</span>`;
      b.addEventListener('click', () => {
        this.onPick(o.n, active, o.name);
        if (active) this.setOpen(false);
      });
      frag.appendChild(b);
    }
    this.grid.appendChild(frag);
  }

  setOpen(open) {
    const v = !!open;
    if (v === this.isOpen) return;
    this.isOpen = v;
    this.sheet.classList.toggle('open', v);
    this.sheet.setAttribute('aria-hidden', v ? 'false' : 'true');
    document.body.classList.toggle('closet-open', v);
    if (v) {
      const cur = this.grid.querySelector('.outfit-card.active');
      if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    this.onOpenChange(v);
  }

  state() {
    const cards = this.grid.querySelectorAll('.outfit-card');
    const thumbs = this.grid.querySelectorAll('.outfit-card img');
    let loaded = 0;
    thumbs.forEach((im) => { if (im.complete && im.naturalWidth > 0) loaded++; });
    return {
      open: this.isOpen,
      count: cards.length,
      thumbsLoaded: loaded,
      active: ACTIVE_OUTFIT,
      activeCard: !!this.grid.querySelector('.outfit-card.active'),
      pendingText: READY_TEXT,
    };
  }
}
