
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
  try {
    if (!window.mtLoadStories) {
      throw new Error('Chưa tải được db.js. Hãy kiểm tra thứ tự các thẻ script.');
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

    const cover = s.coverImage
      ? `background-image:linear-gradient(180deg,#0000,#0009),url('${esc(s.coverImage)}')`
      : `background-image:linear-gradient(145deg,${esc(s.color1 || '#8d2541')},${esc(s.color2 || '#202943')})`;

    root.innerHTML = `
      <section class="detail">
        <div class="detail-cover" style="${cover}">
          ${esc(s.title)}
        </div>

        <div>
          <span class="eyebrow">HỒ SƠ TRUYỆN</span>
          <h1>${esc(s.title)}</h1>
          <p>Tác giả: ${esc(s.author || 'Đang cập nhật')}</p>

          <p>
            ${(s.genres || []).map(g =>
              `<span class="tag">${esc(g)}</span>`
            ).join(' ')}
          </p>

          <p>
            Trạng thái: ${esc(s.status || 'Đang cập nhật')}
            · ${chapters.length} chương
          </p>

          <p>${esc(s.description || 'Chưa có phần giới thiệu cho truyện này.')}</p>

          ${
            chapters.length
              ? `<a class="btn primary" href="reader.html?id=${encodeURIComponent(s.id)}&chapter=0">Đọc từ đầu ↗</a>`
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
                : '<p class="muted">Chưa có chương nào. Hãy thêm chương trong trang quản trị.</p>'
            }
          </div>
        </div>
      </section>`;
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
