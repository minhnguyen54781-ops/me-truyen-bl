
'use strict';

// ============================================
// MÊ TRUYỆN - TRANG CHỦ
// Tải truyện từ Supabase qua db.js.
// Nếu không có Supabase, sử dụng stories.json.
// ============================================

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

// ============================================
// HÀM HỖ TRỢ
// ============================================

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function normalizeGenre(value = '') {
  return String(value)
    .normalize('NFC')
    .trim()
    .toLocaleLowerCase('vi')
    .replace(/\s+/g, ' ');
}

// Chuẩn hóa danh sách thể loại thành mảng.
function getGenres(story) {
  if (Array.isArray(story.genres)) {
    return story.genres
      .map(genre => String(genre).trim())
      .filter(Boolean);
  }

  if (typeof story.genres === 'string') {
    return story.genres
      .split(',')
      .map(genre => genre.trim())
      .filter(Boolean);
  }

  return [];
}

// Kiểm tra truyện có thuộc thể loại được chọn không.
function hasGenre(story, genre) {
  return getGenres(story).some(item =>
    normalizeGenre(item) === normalizeGenre(genre)
  );
}

// Chuẩn hóa dữ liệu truyện để tương thích với Supabase
// và stories.json.
function normalizeStory(story) {
  if (!story || typeof story !== 'object') {
    return null;
  }

  return {
    ...story,
    id: story.id ?? '',
    title: story.title ?? '',
    author: story.author ?? '',
    genres: getGenres(story),
    status: story.status || 'Đang cập nhật',
    coverImage:
      story.coverImage ||
      story.cover_image ||
      story.cover ||
      '',
    description: story.description || '',
    updatedAt:
      story.updatedAt ||
      story.updated_at ||
      story.created_at ||
      story.createdAt ||
      ''
  };
}

// ============================================
// ẢNH BÌA
// ============================================

function coverStyle(story) {
  if (story.coverImage) {
    const imageUrl = esc(story.coverImage);

    return [
      'background-image:',
      'linear-gradient(180deg, #0000, #0009),',
      `url("${imageUrl}")`
    ].join('');
  }

  return [
    `--c1:${esc(story.color1 || '#8d2541')};`,
    `--c2:${esc(story.color2 || '#202943')}`
  ].join('');
}

// ============================================
// TẠO THẺ TRUYỆN
// ============================================

function card(story) {
  const genres = getGenres(story);
  const storyId = encodeURIComponent(String(story.id));

  return `
    <a
      class="book-card"
      href="story.html?id=${storyId}"
      aria-label="Đọc truyện ${esc(story.title)}"
    >
      <div class="cover" style="${coverStyle(story)}">
        <div class="cover-art"></div>

        <div>
          <div class="cover-mark">MÊ TRUYỆN</div>
          <div class="cover-title">${esc(story.title)}</div>
        </div>
      </div>

      <div class="book-meta">
        <h3>${esc(story.title)}</h3>

        <p>
          ${esc(genres.slice(0, 2).join(' · ') || 'Truyện tranh BL')}
          ·
          ${esc(story.status)}
        </p>
      </div>
    </a>
  `;
}

// ============================================
// TẠO NÚT LỌC THỂ LOẠI
// ============================================

function setupGenres() {
  if (!genreFilters) {
    console.warn('Không tìm thấy phần tử #genreFilters.');
    return;
  }

  genreFilters.innerHTML = GENRES.map(genre => `
    <button
      type="button"
      class="chip${genre === activeGenre ? ' active' : ''}"
      data-genre="${esc(genre)}"
      aria-pressed="${genre === activeGenre ? 'true' : 'false'}"
    >
      ${esc(genre)}
    </button>
  `).join('');
}

// ============================================
// SẮP XẾP TRUYỆN
// ============================================

function sortStories(stories) {
  const sortMode = sortSelect?.value || 'new';

  if (sortMode === 'az') {
    return [...stories].sort((a, b) =>
      String(a.title || '').localeCompare(
        String(b.title || ''),
        'vi'
      )
    );
  }

  return [...stories].sort((a, b) => {
    const dateA = String(a.updatedAt || '');
    const dateB = String(b.updatedAt || '');

    if (dateA && dateB) {
      return dateB.localeCompare(dateA);
    }

    if (dateA) return -1;
    if (dateB) return 1;

    return String(b.id).localeCompare(String(a.id), 'vi', {
      numeric: true
    });
  });
}

// ============================================
// HIỂN THỊ TRUYỆN
// ============================================

function render() {
  if (!grid) {
    console.error('Không tìm thấy phần tử #grid trong index.html.');
    return;
  }

  const filteredStories = allStories.filter(story => {
    if (activeGenre === 'Tất cả') {
      return true;
    }

    return hasGenre(story, activeGenre);
  });

  const storiesToShow = sortStories(filteredStories);

  grid.innerHTML = storiesToShow.map(card).join('');

  if (count) {
    count.textContent = `${storiesToShow.length} truyện`;
  }

  if (empty) {
    empty.hidden = storiesToShow.length > 0;
  }

  grid.hidden = storiesToShow.length === 0;
}

// ============================================
// THÔNG BÁO LỖI
// ============================================

function showLoadError(message) {
  console.error('Lỗi tải thư viện:', message);

  if (count) {
    count.textContent = 'Không tải được truyện';
  }

  if (empty) {
    empty.hidden = false;
    empty.textContent =
      'Không tải được danh sách truyện. Vui lòng tải lại trang.';
  }

  if (grid) {
    grid.innerHTML = '';
    grid.hidden = true;
  }
}

// ============================================
// TẢI DỮ LIỆU
// ============================================

async function loadStories() {
  try {
    let data;

    // Ưu tiên dùng hàm tải truyện trong db.js.
    if (typeof window.mtLoadStories === 'function') {
      data = await window.mtLoadStories();
    } else {
      // Dùng stories.json nếu db.js chưa được nạp.
      const response = await fetch(DATA_URL, {
        cache: 'no-cache'
      });

      if (!response.ok) {
        throw new Error(
          `Không tải được ${DATA_URL}: HTTP ${response.status}`
        );
      }

      data = await response.json();
    }

    if (!Array.isArray(data)) {
      throw new Error(
        'Dữ liệu truyện không phải một danh sách hợp lệ.'
      );
    }

    allStories = data
      .map(normalizeStory)
      .filter(story => story && story.title);

    console.log(
      `Mê Truyện: đã tải ${allStories.length} truyện.`
    );

    render();
  } catch (error) {
    showLoadError(error?.message || error);
  }
}

// ============================================
// SỰ KIỆN LỌC THỂ LOẠI
// ============================================

if (genreFilters) {
  genreFilters.addEventListener('click', event => {
    const button = event.target.closest('[data-genre]');

    if (!button || !genreFilters.contains(button)) {
      return;
    }

    activeGenre = button.dataset.genre || 'Tất cả';

    genreFilters.querySelectorAll('[data-genre]').forEach(chip => {
      const isActive = chip.dataset.genre === activeGenre;

      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-pressed', String(isActive));
    });

    render();
  });
}

// ============================================
// SỰ KIỆN SẮP XẾP
// ============================================

if (sortSelect) {
  sortSelect.addEventListener('change', render);
}

// ============================================
// KHỞI CHẠY
// ============================================

setupGenres();
loadStories();
