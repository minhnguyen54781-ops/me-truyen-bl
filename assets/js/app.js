
'use strict';

/* =====================================================
   MÊ TRUYỆN — APP.JS
   1. Hiển thị 10 thể loại + Tất cả
   2. Lọc truyện theo thể loại
   3. Sắp xếp truyện
   4. Hiển thị ảnh bìa đầy đủ
   5. Tải dữ liệu qua Supabase hoặc stories.json
   6. Giữ nguyên đường dẫn story.html?id=...
   7. Không thay đổi HTML, Supabase hoặc cấu trúc dữ liệu
===================================================== */


/* =====================================================
   PHẦN 1 — KHAI BÁO DỮ LIỆU
===================================================== */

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


/* =====================================================
   PHẦN 2 — CHUYỂN NỘI DUNG THÀNH CHUỖI AN TOÀN
===================================================== */

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}


/* =====================================================
   PHẦN 3 — CHUẨN HÓA TÊN THỂ LOẠI
   Giúp so sánh tên có hoặc không có dấu tiếng Việt.
===================================================== */

function normalizeGenre(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}


/* =====================================================
   PHẦN 4 — KIỂM TRA THỂ LOẠI CỦA TRUYỆN
===================================================== */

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


/* =====================================================
   PHẦN 5 — TẠO 11 NÚT THỂ LOẠI
   Bao gồm nút Tất cả và 10 thể loại.
===================================================== */

function renderGenreFilters() {
  if (!genreFilters) {
    console.error(
      'Không tìm thấy phần tử #genreFilters trong index.html.'
    );
    return;
  }

  genreFilters.innerHTML = GENRES.map(genre => {
    const active = genre === activeGenre;

    return `
      <button
        type="button"
        class="chip${active ? ' active' : ''}"
        data-genre="${esc(genre)}"
        aria-pressed="${active ? 'true' : 'false'}"
      >${esc(genre)}</button>
    `;
  }).join('');
}


/* =====================================================
   PHẦN 6 — MÀU NỀN DỰ PHÒNG CHO ẢNH BÌA
===================================================== */

function coverStyle(story) {
  const color1 = esc(story.color1 || '#8d2541');
  const color2 = esc(story.color2 || '#202943');

  return `--c1:${color1};--c2:${color2}`;
}


/* =====================================================
   PHẦN 7 — TẠO THẺ TRUYỆN
   Ảnh gốc được hiển thị bằng thẻ img.
   Không phóng ảnh thành nền của toàn bộ trang.
===================================================== */

function card(story) {
  const genres = Array.isArray(story.genres)
    ? story.genres
    : [];

  const title = story.title || 'Chưa có tên';
  const storyId = encodeURIComponent(String(story.id ?? ''));

  const coverImage =
    typeof story.coverImage === 'string'
      ? story.coverImage.trim()
      : '';

  const hasCover = Boolean(coverImage);

  let coverContent = '';

  if (hasCover) {
    coverContent = `
      <img
        class="cover-photo"
        src="${esc(coverImage)}"
        alt="Ảnh bìa truyện ${esc(title)}"
        loading="lazy"
        decoding="async"
      >
    `;
  } else {
    coverContent = `
      <div class="cover-art"></div>

      <div class="cover-placeholder">
        <div class="cover-mark">MÊ TRUYỆN</div>
        <div class="cover-title">${esc(title)}</div>
      </div>
    `;
  }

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


/* =====================================================
   PHẦN 8 — SẮP XẾP DANH SÁCH TRUYỆN
   new: mới cập nhật
   az: theo tên A-Z
===================================================== */

function sortStories(stories) {
  const list = [...stories];
  const sort = sortSelect?.value || 'new';

  if (sort === 'az') {
    list.sort((a, b) => {
      return String(a.title || '').localeCompare(
        String(b.title || ''),
        'vi'
      );
    });

    return list;
  }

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

  return list;
}


/* =====================================================
   PHẦN 9 — CẬP NHẬT GIAO DIỆN THƯ VIỆN
===================================================== */

function render() {
  if (!grid || !count || !empty) {
    console.error(
      'Thiếu #grid, #count hoặc #emptyLibrary trong index.html.'
    );
    return;
  }

  const filteredStories = allStories.filter(story => {
    return matchesGenre(story, activeGenre);
  });

  const list = sortStories(filteredStories);

  grid.innerHTML = list.map(card).join('');

  count.textContent = `${list.length} truyện`;

  empty.hidden = list.length > 0;
  grid.hidden = list.length === 0;

  console.log(
    'Mê Truyện:',
    list.length,
    'truyện; thể loại:',
    activeGenre
  );
}


/* =====================================================
   PHẦN 10 — XỬ LÝ NHẤN NÚT THỂ LOẠI
===================================================== */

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


/* =====================================================
   PHẦN 11 — XỬ LÝ SẮP XẾP
===================================================== */

if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    render();
  });
}


/* =====================================================
   PHẦN 12 — TẢI DỮ LIỆU TRUYỆN
   Ưu tiên hàm mtLoadStories của assets/js/db.js.
   Nếu không có hàm này thì tải stories.json.
===================================================== */

async function initStories() {
  try {
    if (typeof window.mtLoadStories === 'function') {
      const data = await window.mtLoadStories();

      allStories = Array.isArray(data)
        ? data
        : [];
    } else {
      const response = await fetch('stories.json');

      if (!response.ok) {
        throw new Error(
          `Không tải được stories.json: HTTP ${response.status}`
        );
      }

      const data = await response.json();

      allStories = Array.isArray(data)
        ? data
        : [];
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
        <p>Vui lòng kiểm tra kết nối rồi tải lại trang.</p>
      `;
    }
  }

  render();
}


/* =====================================================
   PHẦN 13 — KHỞI TẠO
===================================================== */

renderGenreFilters();
initStories();
