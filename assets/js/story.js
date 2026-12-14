
'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const id = new URLSearchParams(location.search).get('id');
const root = document.getElementById('storyDetail');

async function loadStoryDetail() {
  if (!root) {
    console.error('Không tìm thấy phần tử #storyDetail trong story.html.');
    return;
  }

  try {
    if (typeof window.mtLoadStories !== 'function') {
      throw new Error(
        'Chưa tải được db.js. Hãy kiểm tra thứ tự các thẻ script.'
      );
    }

    const stories = await window.mtLoadStories();
    const s = stories.find(x => String(x.id) === String(id));

    if (!s) {
      root.innerHTML = `
        <div class="empty-library">
          <h2>Chưa tìm thấy truyện</h2>
          <p>Truyện chưa được đăng hoặc đường dẫn không đúng.</p>
          <a class="btn primary" href="index.html">Về trang chủ</a>
        </div>`;
      return;
    }

    const chapters = Array.isArray(s.chapters) ? s.chapters : [];
    const genres = Array.isArray(s.genres) ? s.genres : [];
    const hasCover = typeof s.coverImage === 'string'
      && s.coverImage.trim() !== '';

    const cover = hasCover
      ? `
        <img
          class="detail-cover-image"
          src="${esc(s.coverImage)}"
          alt="Ảnh bìa ${esc(s.title || 'truyện')}"
          fetchpriority="high"
          decoding="async"
        >
      `
      : `
        <div class="detail-cover-placeholder"
             style="--cover-c1:${esc(s.color1 || '#8d2541')};
                    --cover-c2:${esc(s.color2 || '#202943')}">
          <span class="detail-cover-brand">MÊ TRUYỆN</span>
          <h2>${esc(s.title || 'Chưa có tên truyện')}</h2>
        </div>
      `;

    root.innerHTML = `
      <section class="detail">

        <div class="detail-cover ${hasCover ? 'has-cover' : 'no-cover'}">
          ${cover}
        </div>

        <div class="detail-info">

          <span class="eyebrow">HỒ SƠ TRUYỆN</span>

          <h1>${esc(s.title || 'Chưa có tên truyện')}</h1>

          <p class="detail-author">
            Tác giả: ${esc(s.author || 'Đang cập nhật')}
          </p>

          <div class="detail-genres">
            ${
              genres.map(g =>
                `<span class="tag">${esc(g)}</span>`
              ).join('')
            }
          </div>

          <p class="detail-status">
            Trạng thái: ${esc(s.status || 'Đang cập nhật')}
            · ${chapters.length} chương
          </p>

          <div class="detail-description">
            ${esc(s.description || 'Chưa có phần giới thiệu cho truyện này.')}
          </div>

          ${
            chapters.length
              ? `
                <a class="btn primary detail-read-button"
                   href="reader.html?id=${encodeURIComponent(s.id)}&chapter=0">
                  Đọc từ đầu ↗
                </a>
              `
              : ''
          }

          <div class="chapter-list">

            <h2>Danh sách chương</h2>

            ${
              chapters.length
                ? chapters.map((c, i) => `
                    <a class="chapter-row"
                       href="reader.html?id=${encodeURIComponent(s.id)}&chapter=${i}">
                      <span>${esc(c.title || `Chương ${i + 1}`)}</span>
                      <span>Đọc →</span>
                    </a>
                  `).join('')
                : `
                  <p class="muted">
                    Chưa có chương nào. Hãy thêm chương trong trang quản trị.
                  </p>
                `
            }

          </div>

        </div>
      </section>
    `;
  } catch (error) {
    console.error('Lỗi tải chi tiết truyện:', error);

    root.innerHTML = `
      <div class="empty-library">
        <h2>Không tải được truyện</h2>
        <p>${esc(error.message || 'Vui lòng thử lại.')}</p>
        <a class="btn primary" href="index.html">Về trang chủ</a>
      </div>`;
  }
}

loadStoryDetail();
