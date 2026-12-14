
'use strict';

const DATA_URL = 'stories.json';

const GENRES = [
  'Tất cả',
  'Ngọt Sủng',
  'Ngược Tâm',
  'Hiện Đại',
  'Cổ Trang',
  'Huyền Huyễn',
  'Hành Động',
  'Hài Hước',
  'Tâm Lý',
  'Xuyên Không',
  'Sinh Tồn'
];

let allStories = [];
let activeGenre = 'Tất cả';

const grid = document.getElementById('grid');
const empty = document.getElementById('emptyLibrary');
const count = document.getElementById('count');
const sortSelect = document.getElementById('sort');
const genreFilters = document.getElementById('genreFilters');

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

// Chuẩn hóa chữ để so sánh thể loại.
function normalizeGenre(value = '') {
  return String(value)
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase('vi')
    .replace(/\s+/g, ' ');
}

// Kiểm tra thể loại chính xác, tránh khớp nhầm chuỗi con.
function hasGenre(story, genre) {
  const genres = Array.isArray(story.genres)
    ? story.genres
    : String(story.genres || '')
        .split(',')
        .map(g => g.trim())
        .filter(Boolean);

  return genres.some(g =>
    normalizeGenre(g) === normalizeGenre(genre)
  );
}

function coverStyle(s) {
  if (s.coverImage) {
    const imageUrl = esc(s.coverImage);
    return `background-image:linear-gradient(180deg,#0000,#0009),url("${imageUrl}")`;
  }

  return `--c1:${esc(s.color1 || '#8d2541')};--c2:${esc(s.color2 || '#202943')}`;
}

function card(s) {
  const genres = Array.isArray(s.genres)
    ? s.genres
    : String(s.genres || '')
        .split(',')
        .map(g => g.trim())
        .filter(Boolean);

  return `
    <a class="book-card" href="story.html?id=${encodeURIComponent(s.id)}">
      <div class="cover" style="${coverStyle(s)}">
        <div class="cover-art"></div>
        <div>
          <div class="cover-mark">MÊ TRUYỆN</div>
          <div class="cover-title">${esc(s.title)}</div>
        </div>
      </div>
      <div class="book-meta">
        <h3>${esc(s.title)}</h3>
        <p>${esc(genres.slice(0, 2).join(' · ') || 'Truyện tranh BL')} · ${esc(s.status || 'Đang cập nhật')}</p>
      </div>
    </a>
  `;
}

// Đồng bộ danh sách nút thể loại với 10 thể loại mới.
function setupGenres() {
  if (!genreFilters) return;

  genreFilters.innerHTML = GENRES.map(genre => `
    <button
      type="button"
      class="chip${genre === activeGenre ? ' active' : ''}"
      data-genre="${esc(genre)}">
      ${esc(genre)}
    </button>
  `).join('');
}

function render() {
  if (!grid) return;

  let list = allStories.filter(story =>
    activeGenre === 'Tất cả' || hasGenre(story, activeGenre)
  );

  const sort = sortSelect?.value || 'new';

  if (sort === 'az') {
    list.sort((a, b) =>
      String(a.title || '').localeCompare(
        String(b.title || ''),
        'vi'
      )
    );
  } else {
    list.sort((a, b) =>
      String(b.updatedAt || b.id || '').localeCompare(
        String(a.updatedAt || a.id || '')
      )
    );
  }

  grid.innerHTML = list.map(card).join('');

  if (count) {
    count.textContent = `${list.length} truyện`;
  }

  if (empty) {
    empty.hidden = list.length > 0;
  }

  grid.hidden = list.length === 0;
}

if (genreFilters) {
  genreFilters.addEventListener('click', event => {
    const button = event.target.closest('[data-genre]');
    if (!button || !genreFilters.contains(button)) return;

    activeGenre = button.dataset.genre;

    genreFilters.querySelectorAll('.chip').forEach(chip => {
      chip.classList.toggle('active', chip === button);
    });

    render();
  });
}

if (sortSelect) {
  sortSelect.addEventListener('change', render);
}

setupGenres();

Promise.resolve(
  window.mtLoadStories
    ? window.mtLoadStories()
    : fetch(DATA_URL).then(response => {
        if (!response.ok) {
          throw new Error('Không tải được dữ liệu truyện.');
        }
        return response.json();
      })
)
  .then(data => {
    allStories = Array.isArray(data) ? data : [];
    render();
  })
  .catch(error => {
    console.error('Lỗi tải thư viện:', error);
    allStories = [];
    render();
  });
