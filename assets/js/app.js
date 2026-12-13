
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
  if (story.coverImage) {
    const image = esc(story.coverImage).replace(/'/g, '%27');
    return `background-image: linear-gradient(180deg, #0000, #0009), url('${image}')`;
  }

  return `--c1:${esc(story.color1 || '#8d2541')};--c2:${esc(story.color2 || '#202943')}`;
}

function card(story) {
  const genres = Array.isArray(story.genres) ? story.genres : [];

  return `
    <a class="book-card" href="story.html?id=${encodeURIComponent(story.id)}">
      <div class="cover" style="${coverStyle(story)}">
        <div class="cover-art"></div>
        <div>
          <div class="cover-mark">MÊ TRUYỆN</div>
          <div class="cover-title">${esc(story.title || 'Chưa có tên')}</div>
        </div>
      </div>
      <div class="book-meta">
        <h3>${esc(story.title || 'Chưa có tên')}</h3>
        <p>${esc(genres.slice(0, 2).join(' · ') || 'Truyện tranh BL')} · ${esc(story.status || 'Đang cập nhật')}</p>
      </div>
    </a>
  `;
}

function render() {
  if (!grid || !count || !empty) {
    console.error('Không tìm thấy grid, count hoặc emptyLibrary trong index.html.');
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
      String(a.title || '').localeCompare(String(b.title || ''), 'vi')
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

    document.querySelectorAll('.chip').forEach(chip => {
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
    // Ưu tiên lấy dữ liệu từ Supabase thông qua db.js.
    if (typeof window.mtLoadStories === 'function') {
      allStories = await window.mtLoadStories();
    } else {
      // Dự phòng nếu db.js chưa được tải.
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
