
'use strict';

let allStories = [];
let activeGenre = 'Tất cả';

const grid = document.getElementById('grid');
const empty = document.getElementById('emptyLibrary');
const count = document.getElementById('count');
const genreFilters = document.getElementById('genreFilters');
const sortSelect = document.getElementById('sort');

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function coverStyle(story) {
  return `--c1:${esc(story.color1 || '#8d2541')};--c2:${esc(story.color2 || '#202943')}`;
}

function card(story) {
  const genres = Array.isArray(story.genres) ? story.genres : [];
  const title = story.title || 'Chưa có tên';
  const hasCover = Boolean(
    typeof story.coverImage === 'string' && story.coverImage.trim()
  );

  const coverContent = hasCover
    ? `
      <img
        class="cover-photo"
        src="${esc(story.coverImage)}"
        alt="Ảnh bìa truyện ${esc(title)}"
        loading="lazy"
        decoding="async"
      >
    `
    : `
      <div class="cover-art"></div>
      <div class="cover-placeholder">
        <div class="cover-mark">MÊ TRUYỆN</div>
        <div class="cover-title">${esc(title)}</div>
      </div>
    `;

  return `
    <a class="book-card" href="story.html?id=${encodeURIComponent(story.id)}">
      <div class="cover ${hasCover ? 'has-cover-image' : 'no-cover-image'}"
           style="${coverStyle(story)}">
        ${coverContent}
      </div>

      <div class="book-meta">
        <h3>${esc(title)}</h3>
        <p>
          ${esc(genres.slice(0, 2).join(' · ') || 'Truyện tranh BL')}
          · ${esc(story.status || 'Đang cập nhật')}
        </p>
      </div>
    </a>
  `;
}

function render() {
  if (!grid || !count || !empty) {
    console.error(
      'Không tìm thấy grid, count hoặc emptyLibrary trong index.html.'
    );
    return;
  }

  let list = allStories.filter(story => {
    const genres = Array.isArray(story.genres) ? story.genres : [];

    return activeGenre === 'Tất cả' ||
      genres.some(genre =>
        String(genre).toLowerCase().includes(activeGenre.toLowerCase())
      );
  });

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
  count.textContent = `${list.length} truyện`;
  empty.hidden = list.length > 0;
  grid.hidden = list.length === 0;

  console.log('Mê Truyện: đã hiển thị', list.length, 'truyện');
}

if (genreFilters) {
  genreFilters.addEventListener('click', event => {
    const button = event.target.closest('[data-genre]');
    if (!button) return;

    activeGenre = button.dataset.genre;

    genreFilters.querySelectorAll('[data-genre]').forEach(chip => {
      chip.classList.toggle('active', chip === button);
    });

    render();
  });
}

if (sortSelect) {
  sortSelect.addEventListener('change', render);
}

async function initStories() {
  try {
    if (typeof window.mtLoadStories === 'function') {
      allStories = await window.mtLoadStories();
    } else {
      const response = await fetch('stories.json');

      if (!response.ok) {
        throw new Error('Không tải được stories.json');
      }

      const data = await response.json();
      allStories = Array.isArray(data) ? data : [];
    }

    console.log('Đã tải dữ liệu truyện:', allStories);
  } catch (error) {
    console.error('Lỗi tải truyện:', error);
    allStories = [];
  }

  render();
}

initStories();
