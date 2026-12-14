
'use strict';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const BUCKET = 'comics';

let books = [];
let currentUser = null;
let editingChapterIndex = null;

function msg(id, text, error = false) {
  const el = $(id);
  if (el) {
    el.textContent = text;
    el.style.color = error ? '#ff8196' : '';
  }
}

function lines(value) {
  return value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}

function makeId(title) {
  return title.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || `story-${Date.now()}`;
}

function normalizeChapters(chapters) {
  return Array.isArray(chapters)
    ? chapters.map(ch => ({
        ...ch,
        title: ch.title || 'Chương chưa đặt tên',
        images: Array.isArray(ch.images) ? ch.images : [],
        text: ch.text || ''
      }))
    : [];
}


function setPanelVisible(id, visible) {
  const el = $(id);
  if (!el) return;

  el.hidden = !visible;
  el.classList.toggle('hidden', !visible);
  el.style.display = visible ? '' : 'none';
}

// Mặc định: chưa xác thực thì tuyệt đối không hiện khu vực quản trị.
setPanelVisible('adminPanel', false);
setPanelVisible('loginPanel', true);

function showAdmin(user) {
  if (!user || !user.id) {
    hideAdmin();
    return;
  }

  currentUser = user;

  setPanelVisible('loginPanel', false);
  setPanelVisible('adminPanel', true);

  $('signedInAs').textContent =
    `Đã đăng nhập: ${user.email || user.id}`;

  loadBooks();
}

function hideAdmin(message = '') {
  currentUser = null;
  books = [];
  editingChapterIndex = null;

  setPanelVisible('adminPanel', false);
  setPanelVisible('loginPanel', true);

  if ($('signedInAs')) {
    $('signedInAs').textContent = '';
  }

  if ($('adminList')) {
    $('adminList').innerHTML = '';
  }

  if ($('chapterManager')) {
    $('chapterManager').innerHTML = '';
  }

  if (message) {
    msg('loginMessage', message);
  }
}


async function checkAdmin(user) {
  const { data, error } = await window.mtSupabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error(
      'Tài khoản chưa được cấp quyền trong bảng admin_users.'
    );
  }
}

async function loadBooks() {
  $('adminList').innerHTML =
    '<p class="muted">Đang tải thư viện...</p>';

  const { data, error } = await window.mtSupabase
    .from('stories')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    $('adminList').innerHTML =
      `<p class="empty">Không tải được: ${esc(error.message)}</p>`;
    return;
  }

  books = (data || []).map(row => ({
    ...window.mtNormalizeStory(row),
    id: row.id,
    chapters: normalizeChapters(row.chapters)
  }));

  renderList();

  if ($('editId').value) {
    const story = books.find(
      s => String(s.id) === String($('editId').value)
    );
    if (story) renderChapterManager(story);
  }
}

function renderList() {
  $('adminList').innerHTML = books.length
    ? books.map(s => `
      <div class="admin-item">
        <div>
          <strong>${esc(s.title)}</strong>
          <small>${s.chapters.length} chương · ${esc(s.status)}</small>
        </div>
        <div class="admin-actions">
          <button class="btn secondary" type="button"
            data-edit="${esc(s.id)}">Sửa</button>
          <button class="btn danger" type="button"
            data-delete="${esc(s.id)}">Xóa</button>
        </div>
      </div>
    `).join('')
    : '<p class="muted">Chưa có truyện nào.</p>';
}

function ensureChapterTools() {
  if ($('chapterTools')) return;

  const anchor = $('chapterText');
  const box = document.createElement('div');
  box.id = 'chapterTools';
  box.innerHTML = `
    <hr>
    <h3>Ảnh chương</h3>
    <p class="admin-note">
      Chọn nhiều ảnh từ máy tính. Ảnh sẽ được tải lên Supabase Storage.
      Bạn vẫn có thể dán URL ảnh vào ô phía trên.
    </p>
    <label for="chapterFiles">Chọn ảnh từ máy tính</label>
    <input id="chapterFiles" type="file"
      accept="image/jpeg,image/png,image/webp,image/gif"
      multiple>
    <div class="btn-row">
      <button class="btn secondary" type="button" id="uploadChapterImages">
        Tải ảnh lên
      </button>
    </div>
    <p id="uploadMessage" class="status-message" role="status"></p>
    <hr>
    <h3>Danh sách chương hiện có</h3>
    <p class="admin-note">
      Chọn Sửa để tải chương vào biểu mẫu. Lưu biểu mẫu để cập nhật chương đó.
    </p>
    <div id="chapterManager"></div>
  `;

  anchor.insertAdjacentElement('afterend', box);

  $('uploadChapterImages').addEventListener('click', uploadChapterImages);
}

async function uploadChapterImages() {
  if (!currentUser) {
    msg('uploadMessage', 'Bạn cần đăng nhập quản trị.', true);
    return;
  }

  const files = Array.from($('chapterFiles').files || []);
  if (!files.length) {
    msg('uploadMessage', 'Bạn hãy chọn ít nhất một ảnh.', true);
    return;
  }

  const title = $('title').value.trim();
  const storyId = $('editId').value || makeId(title);

  if (!title) {
    msg('uploadMessage', 'Hãy nhập tên truyện trước khi tải ảnh.', true);
    return;
  }

  const chapterTitle =
    $('chapterTitle').value.trim() || 'Chương mới';

  const safeName = chapterTitle.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'chapter';

  const maxBytes = 15 * 1024 * 1024;
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

  for (const file of files) {
    if (!allowed.includes(file.type)) {
      msg('uploadMessage',
        `Định dạng không hỗ trợ: ${file.name}`, true);
      return;
    }
    if (file.size > maxBytes) {
      msg('uploadMessage',
        `${file.name} vượt quá 15 MB. Hãy giảm dung lượng ảnh.`, true);
      return;
    }
  }

  const button = $('uploadChapterImages');
  button.disabled = true;
  msg('uploadMessage', 'Đang tải ảnh lên...');

  try {
    const urls = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = ({
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif'
      })[file.type];

      const path =
        `${storyId}/${safeName}/${Date.now()}-${i + 1}.${ext}`;

      const { error } = await window.mtSupabase.storage
        .from(BUCKET)
        .upload(path, file, {
          contentType: file.type,
          upsert: false
        });

      if (error) throw error;

      const { data } = window.mtSupabase.storage
        .from(BUCKET)
        .getPublicUrl(path);

      urls.push(data.publicUrl);
    }

    const existing = lines($('chapterImages').value);
    $('chapterImages').value = [...existing, ...urls].join('\n');

    msg('uploadMessage',
      `Đã tải ${urls.length} ảnh thành công. URL đã được thêm vào biểu mẫu.`);
    $('chapterFiles').value = '';
  } catch (error) {
    console.error(error);
    msg('uploadMessage',
      'Tải ảnh thất bại: ' + (error.message || 'Lỗi không xác định') +
      '. Kiểm tra bucket và quyền Storage.', true);
  } finally {
    button.disabled = false;
  }
}

function renderChapterManager(story) {
  ensureChapterTools();

  const chapters = normalizeChapters(story.chapters);

  $('chapterManager').innerHTML = chapters.length
    ? chapters.map((ch, i) => `
      <div class="chapter-editor">
        <h3>${esc(ch.title || `Chương ${i + 1}`)}</h3>
        <p class="admin-note">
          ${(ch.images || []).length} ảnh
          ${ch.text ? ' · Có nội dung chữ' : ''}
        </p>
        <div class="admin-actions">
          <button class="btn secondary" type="button"
            data-chapter-edit="${i}">Sửa chương</button>
          <button class="btn danger" type="button"
            data-chapter-delete="${i}">Xóa chương</button>
        </div>
      </div>
    `).join('')
    : '<p class="muted">Truyện chưa có chương nào.</p>';
}

function resetForm() {
  $('storyForm').reset();
  $('editId').value = '';
  $('genres').value = 'BL, Manhwa Hàn Quốc';
  $('chapterTitle').value = 'Chương 1';
  $('formTitle').textContent = 'Thêm truyện mới';
  editingChapterIndex = null;

  if ($('chapterManager')) {
    $('chapterManager').innerHTML =
      '<p class="muted">Hãy chọn một truyện để quản lý chương.</p>';
  }

  msg('statusMessage', '');
  msg('uploadMessage', '');
}

async function saveStoryRow(row) {
  const { error } = await window.mtSupabase
    .from('stories')
    .upsert(row, { onConflict: 'id' });

  if (error) throw error;
}

function getFormRow(chapters, id) {
  return {
    id,
    title: $('title').value.trim(),
    author: $('author').value.trim(),
    genres: $('genres').value.split(',')
      .map(x => x.trim()).filter(Boolean),
    status: $('status').value,
    cover_image: $('coverImage').value.trim(),
    description: $('description').value.trim(),
    chapters,
    updated_at: new Date().toISOString()
  };
}

$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();

  if (!window.mtSupabase) {
    msg('loginMessage',
      'Không khởi tạo được Supabase. Kiểm tra assets/js/db.js.', true);
    return;
  }

  msg('loginMessage', 'Đang đăng nhập...');

  const { data, error } = await window.mtSupabase.auth
    .signInWithPassword({
      email: $('email').value.trim(),
      password: $('password').value
    });

  if (error) {
    msg('loginMessage', error.message, true);
    return;
  }

  try {
    await checkAdmin(data.user);
    msg('loginMessage', '');
    showAdmin(data.user);
  } catch (err) {
    await window.mtSupabase.auth.signOut();
    msg('loginMessage', err.message, true);
  }
});

$('storyForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!currentUser) return;

  const title = $('title').value.trim();
  if (!title) {
    msg('statusMessage', 'Vui lòng nhập tên truyện.', true);
    return;
  }

  const oldId = $('editId').value;
  const id = oldId || makeId(title);
  const existing = books.find(s => String(s.id) === String(id));
  const chapters = normalizeChapters(existing?.chapters || []);
  const imageList = lines($('chapterImages').value);
  const chapterText = $('chapterText').value.trim();
  const chapterTitle = $('chapterTitle').value.trim();

  if (imageList.some(url => !/^https:\/\//i.test(url))) {
    msg('statusMessage',
      'URL ảnh phải bắt đầu bằng https://.', true);
    return;
  }

  // Chỉ cập nhật chương đang chọn, không thêm trùng chương.
  if (editingChapterIndex !== null) {
    if (!chapters[editingChapterIndex]) {
      msg('statusMessage',
        'Không tìm thấy chương cần sửa. Hãy tải lại thư viện.', true);
      return;
    }

    chapters[editingChapterIndex] = {
      ...chapters[editingChapterIndex],
      title: chapterTitle ||
        chapters[editingChapterIndex].title ||
        `Chương ${editingChapterIndex + 1}`,
      images: imageList,
      text: chapterText
    };
  } else if (imageList.length || chapterText) {
    chapters.push({
      title: chapterTitle || `Chương ${chapters.length + 1}`,
      images: imageList,
      text: chapterText
    });
  }

  msg('statusMessage', 'Đang lưu...');
  try {
    await saveStoryRow(getFormRow(chapters, id));
    msg('statusMessage',
      editingChapterIndex !== null
        ? 'Đã cập nhật chương thành công.'
        : 'Đã lưu truyện thành công.');

    editingChapterIndex = null;
    resetForm();
    await loadBooks();
  } catch (error) {
    msg('statusMessage', 'Lỗi lưu: ' + error.message, true);
  }
});

$('adminList').addEventListener('click', async e => {
  const edit = e.target.closest('[data-edit]')?.dataset.edit;
  const del = e.target.closest('[data-delete]')?.dataset.delete;

  if (edit) {
    const story = books.find(s => String(s.id) === String(edit));
    if (!story) return;

    editingChapterIndex = null;
    $('editId').value = story.id;
    $('title').value = story.title;
    $('author').value = story.author || '';
    $('genres').value = (story.genres || []).join(', ');
    $('status').value = story.status || 'Đang cập nhật';
    $('coverImage').value = story.coverImage || '';
    $('description').value = story.description || '';
    $('chapterImages').value = '';
    $('chapterText').value = '';
    $('chapterTitle').value = `Chương ${story.chapters.length + 1}`;
    $('formTitle').textContent = 'Sửa truyện / quản lý chương';

    ensureChapterTools();
    renderChapterManager(story);
    msg('statusMessage',
      'Chọn Sửa chương bên dưới để chỉnh sửa một chương cụ thể.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  if (del && confirm(
    'Xóa truyện này cùng toàn bộ chương? Không thể hoàn tác.'
  )) {
    const { error } = await window.mtSupabase
      .from('stories').delete().eq('id', del);

    if (error) {
      alert('Không xóa được: ' + error.message);
      return;
    }

    if (String($('editId').value) === String(del)) resetForm();
    await loadBooks();
  }
});

document.addEventListener('click', async e => {
  const editButton = e.target.closest('[data-chapter-edit]');
  const deleteButton = e.target.closest('[data-chapter-delete]');

  if (!editButton && !deleteButton) return;

  const storyId = $('editId').value;
  const story = books.find(s => String(s.id) === String(storyId));
  if (!story) return;

  const index = Number(
    (editButton || deleteButton).dataset[
      editButton ? 'chapterEdit' : 'chapterDelete'
    ]
  );

  const chapters = normalizeChapters(story.chapters);
  const chapter = chapters[index];
  if (!chapter) return;

  if (editButton) {
    editingChapterIndex = index;
    $('chapterTitle').value = chapter.title || `Chương ${index + 1}`;
    $('chapterImages').value = (chapter.images || []).join('\n');
    $('chapterText').value = chapter.text || '';
    msg('statusMessage',
      `Đang sửa ${chapter.title}. Lưu biểu mẫu để cập nhật chương này.`);
    $('chapterTitle').scrollIntoView({
      behavior: 'smooth', block: 'center'
    });
    return;
  }

  if (!confirm(
    `Bạn chắc chắn muốn xóa "${chapter.title}"? Các chương khác sẽ được giữ nguyên.`
  )) return;

  chapters.splice(index, 1);

  try {
    await saveStoryRow(getFormRow(chapters, story.id));
    editingChapterIndex = null;
    msg('statusMessage', 'Đã xóa chương.');
    await loadBooks();
  } catch (error) {
    alert('Không xóa được chương: ' + error.message);
  }
});

$('resetForm').addEventListener('click', resetForm);
$('refreshBtn').addEventListener('click', loadBooks);


$('logoutBtn').addEventListener('click', async () => {
  const button = $('logoutBtn');
  button.disabled = true;

  try {
    const { error } = await window.mtSupabase.auth.signOut();

    if (error) throw error;

    hideAdmin('Bạn đã đăng xuất.');
  } catch (error) {
    msg(
      'loginMessage',
      'Đăng xuất thất bại: ' + error.message,
      true
    );
  } finally {
    button.disabled = false;
  }
});


ensureChapterTools();

(async () => {
  if (!window.mtSupabase) {
    msg('loginMessage',
      'Không tải được Supabase. Kiểm tra kết nối và assets/js/db.js.',
      true);
    return;
  }

  const { data, error } = await window.mtSupabase.auth.getSession();
  if (error) {
    msg('loginMessage', error.message, true);
    return;
  }

  if (data.session) {
    try {
      await checkAdmin(data.session.user);
      showAdmin(data.session.user);
    } catch (err) {
      await window.mtSupabase.auth.signOut();
      msg('loginMessage', err.message, true);
    }
  }
})();
