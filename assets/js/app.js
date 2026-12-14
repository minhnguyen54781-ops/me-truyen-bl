
'use strict';

/* =====================================================
   MÊ TRUYỆN — QUẢN LÝ DANH SÁCH TRUYỆN
   - 10 thể loại + nút Tất cả
   - Tải truyện từ Supabase hoặc stories.json
   - Lọc thể loại
   - Sắp xếp truyện
   - Hiển thị ảnh bìa đầy đủ
   - Giữ nguyên liên kết story.html
===================================================== */

/* 1. DỮ LIỆU VÀ CẤU HÌNH */

let allStories = [];
let activeGenre = 'Tất cả';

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

const grid = document.getElementById('grid');
const empty = document.getElementById('emptyLibrary');
const count = document.getElementById('count');
const genreFilters = document.getElementById('genreFilters');
const sortSelect = document.getElementById('sort');


/* 2. BẢO VỆ NỘI DUNG HTML */

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}


/* 3. CHUẨN HÓA TÊN THỂ LOẠI */

function normalizeGenre(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd');
}


/* 4. KIỂM TRA TRUYỆN CÓ THUỘC THỂ LOẠI ĐANG CHỌN */

function matchesGenre(story, selectedGenre) {
  if (selectedGenre === 'Tất cả') {
    return true;
  }

  const genres = Array.isArray(story.genres)
    ? story.genres
    : [];

  const target = normalizeGenre(selectedGenre);

  return genres.some(genre => {
    const current = normalizeGenre(genre);

    return current === target ||
      current.includes(target);
  });
}


/* 5. TẠO DANH SÁCH NÚT THỂ LOẠI */

function renderGenreFilters() {
  if (!genreFilters) {
    console.warn(
      'Không tìm thấy #genreFilters trong index.html.'
    );
    return;
  }

  genreFilters.innerHTML = GENRES.map(genre => `
    <button
      type="button"
      class="chip ${genre === activeGenre ? 'active' : ''}"
      data-genre="${esc(genre)}"
      aria-pressed="${genre === activeGenre ? 'true' : 'false'}"
    >${esc(genre)}</button>
  `).join('');
}


/* 6. TẠO GIAO DIỆN ẢNH BÌA TRUYỆN */

function coverStyle(story) {
  const color1 = esc(story.color1 || '#8d2541');
  const color2 = esc(story.color2 || '#202943');

  return `--c1:${color1};--c2:${color2}`;
}


/* 7. TẠO THẺ TRUYỆN */

function card(story) {
  const genres = Array.isArray(story.genres)
    ? story.genres
    : [];

  const title = story.title || 'Chưa có tên';
  const storyId = encodeURIComponent(String(story.id ?? ''));

  const coverImage = typeof story.coverImage === 'string'
    ? story.coverImage.trim()
    : '';

  const hasCover = Boolean(coverImage);

  const coverContent = hasCover
    ? `
      <img
        class="cover-photo"
        src="${esc(coverImage)}"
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

  const genreText = genres.length
    ? genres.slice(0, 2).join(' · ')
    : 'Truyện tranh BL';

  return `
    <a
      class="book-card"
      href="story.html?id=${storyId}"
      aria-label="Xem truyện ${esc(title)}"
    >
      <div
        class="cover ${hasCover ? 'has-cover-image' : 'no-cover-image'}"
        style="${coverStyle(story)}"
      >
        ${coverContent}
      </div>

      <div class="book-meta">
        <h3>${esc(title)}</h3>

        <p>
          ${esc(genreText)}
          · ${esc(story.status || 'Đang cập nhật')}
        </p>
      </div>
    </a>
  `;
}


/* 8. SẮP XẾP DANH SÁCH TRUYỆN */

function sortStories(stories) {
  const list = [...stories];
  const sort = sortSelect?.value || 'new';

  if (sort === 'az') {
    list.sort((a, b) =>
      String(a.title || '').localeCompare(
        String(b.title || ''),
        'vi'
      )
    );
  } else {
    list.sort((a, b) => {
      const dateA = Date.parse(
        a.updatedAt || a.updated_at || ''
      ) || 0;

      const dateB = Date.parse(
        b.updatedAt || b.updated_at || ''
      ) || 0;

      if (dateA !== dateB) {
        return dateB - dateA;
      }

      return String(b.id ?? '').localeCompare(
        String(a.id ?? ''),
        'vi',
        { numeric: true }
      );
    });
  }

  return list;
}


/* 9. HIỂN THỊ DANH SÁCH TRUYỆN */

function render() {
  if (!grid || !count || !empty) {
    console.error(
      'Thiếu phần tử #grid, #count hoặc #emptyLibrary trong index.html.'
    );
    return;
  }

  const filteredStories = allStories.filter(story =>
    matchesGenre(story, activeGenre)
  );

  const list = sortStories(filteredStories);

  grid.innerHTML = list.map(card).join('');

  count.textContent = `${list.length} truyện`;

  empty.hidden = list.length > 0;
  grid.hidden = list.length === 0;

  console.log(
    'Mê Truyện: đã hiển thị',
    list.length,
    'truyện thuộc thể loại',
    activeGenre
  );
}


/* 10. XỬ LÝ KHI NHẤN NÚT THỂ LOẠI */

if (genreFilters) {
  genreFilters.addEventListener('click', event => {
    const button = event.target.closest('[data-genre]');

    if (!button || !genreFilters.contains(button)) {
      return;
    }

    activeGenre = button.dataset.genre || 'Tất cả';

    genreFilters
      .querySelectorAll('[data-genre]')
      .forEach(chip => {
        const isActive =
          chip.dataset.genre === activeGenre;

        chip.classList.toggle('active', isActive);
        chip.setAttribute(
          'aria-pressed',
          isActive ? 'true' : 'false'
        );
      });

    render();
  });
}


/* 11. XỬ LÝ SẮP XẾP */

if (sortSelect) {
  sortSelect.addEventListener('change', render);
}


/* 12. TẢI DỮ LIỆU TRUYỆN */

async function initStories() {
  try {
    if (typeof window.mtLoadStories === 'function') {
      allStories = await window.mtLoadStories();
    } else {
      const response = await fetch('stories.json');

      if (!response.ok) {
        throw new Error(
          `Không tải được stories.json: HTTP ${response.status}`
        );
      }

      const data = await response.json();

      allStories = Array.isArray(data) ? data : [];
    }

    if (!Array.isArray(allStories)) {
      allStories = [];
    }

    console.log(
      'Mê Truyện: tải dữ liệu thành công.',
      allStories.length,
      'truyện.'
    );

  } catch (error) {
    console.error('Lỗi tải dữ liệu truyện:', error);

    allStories = [];

    if (empty) {
      empty.hidden = false;
      empty.innerHTML = `
        <h2>Chưa tải được thư viện truyện</h2>
        <p>Vui lòng tải lại trang sau ít phút.</p>
      `;
    }
  }

  render();
}


/* 13. KHỞI TẠO GIAO DIỆN */

renderGenreFilters();
initStories();
