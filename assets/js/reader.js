
'use strict';

const params = new URLSearchParams(location.search);
const id = params.get('id');

let story = null;
let index = Math.max(0, Number(params.get('chapter')) || 0);

const $ = id => document.getElementById(id);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

function render() {
  if (!story) return;

  const chapters = Array.isArray(story.chapters) ? story.chapters : [];

  if (!chapters.length) {
    $('comicPages').innerHTML =
      '<p class="empty">Truyện chưa có chương. Hãy thêm chương trong trang quản trị.</p>';
    $('pageStatus').textContent = 'Chưa có chương';
    return;
  }

  index = Math.max(0, Math.min(index, chapters.length - 1));

  const chapter = chapters[index];
  const images = Array.isArray(chapter.images) ? chapter.images : [];

  $('readerHeading').textContent =
    `${story.title} — ${chapter.title || `Chương ${index + 1}`}`;

  $('chapterSelect').innerHTML = chapters.map((c, i) => `
    <option value="${i}" ${i === index ? 'selected' : ''}>
      ${esc(c.title || `Chương ${i + 1}`)}
    </option>
  `).join('');

  let html = images.map((url, i) => `
    <div class="comic-page-wrap">
      <img
        class="comic-page"
        src="${esc(url)}"
        alt="${esc(story.title)} — ${esc(chapter.title || `Chương ${index + 1}`)}, ảnh ${i + 1}"
        loading="${i < 2 ? 'eager' : 'lazy'}"
        decoding="async"
        onerror="this.style.display='none';this.nextElementSibling.hidden=false"
      >
      <p class="image-error" hidden>
        Không tải được ảnh ${i + 1}.
        <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Mở ảnh trực tiếp</a>
      </p>
    </div>
  `).join('');

  if (chapter.text) {
    html += `<article class="comic-text">${esc(chapter.text)}</article>`;
  }

  if (!html) {
    html = '<p class="empty">Chương này chưa có ảnh hoặc nội dung.</p>';
  }

  $('comicPages').innerHTML = html;
  $('pageStatus').textContent = `Chương ${index + 1} / ${chapters.length}`;

  $('prevChapter').disabled = index === 0;
  $('prevBottom').disabled = index === 0;
  $('nextChapter').disabled = index === chapters.length - 1;
  $('nextBottom').disabled = index === chapters.length - 1;

  history.replaceState(
    null,
    '',
    `reader.html?id=${encodeURIComponent(story.id)}&chapter=${index}`
  );

  window.scrollTo({ top: 0, behavior: 'instant' });
}

function moveChapter(amount) {
  if (!story || !story.chapters?.length) return;

  index += amount;
  render();
}

$('chapterSelect').addEventListener('change', e => {
  index = Number(e.target.value);
  render();
});

$('prevChapter').onclick = $('prevBottom').onclick =
  () => moveChapter(-1);

$('nextChapter').onclick = $('nextBottom').onclick =
  () => moveChapter(1);

$('toggleTools').onclick = () => {
  $('readerTools').hidden = !$('readerTools').hidden;
};

async function loadReader() {
  try {
    if (!window.mtLoadStories) {
      throw new Error('Chưa tải được db.js. Hãy kiểm tra thứ tự các thẻ script.');
    }

    const stories = await window.mtLoadStories();
    story = stories.find(s => String(s.id) === String(id));

    if (!story) {
      $('comicPages').innerHTML = `
        <div class="empty">
          <h2>Không tìm thấy truyện</h2>
          <a href="index.html">Về trang chủ</a>
        </div>`;
      return;
    }

    $('storyLink').href = `story.html?id=${encodeURIComponent(story.id)}`;
    render();
  } catch (error) {
    console.error('Lỗi tải chương truyện:', error);
    $('comicPages').innerHTML = `
      <div class="empty">
        <h2>Không tải được truyện</h2>
        <p>${esc(error.message || 'Vui lòng thử lại.')}</p>
      </div>`;
  }
}

loadReader();
