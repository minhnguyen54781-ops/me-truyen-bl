
'use strict';

// ==========================================
// MÊ TRUYỆN - QUẢN TRỊ SUPABASE
// Hỗ trợ tải ảnh bìa trực tiếp từ máy tính.
// ==========================================

const $ = id => document.getElementById(id);

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[char]));

// Dùng bucket Storage hiện có của website.
const BUCKET = 'comics';

const MAX_COVER_SIZE = 15 * 1024 * 1024;

const COVER_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

let books = [];
let currentUser = null;
let coverPreviewObjectUrl = null;

// ==========================================
// THÔNG BÁO
// ==========================================

function msg(id, message, isError = false) {
  const element = $(id);

  if (!element) return;

  element.textContent = message;
  element.style.color = isError ? '#ff8196' : '';
}

// ==========================================
// HÀM HỖ TRỢ
// ==========================================

function lines(value) {
  return String(value || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

function makeId(title) {
  return String(title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || `story-${Date.now()}`;
}

function normalizeChapters(chapters) {
  return Array.isArray(chapters)
    ? chapters.map(chapter => ({
        ...chapter,
        title: chapter.title || 'Chương chưa đặt tên',
        images: Array.isArray(chapter.images)
          ? chapter.images
          : [],
        text: chapter.text || ''
      }))
    : [];
}

function makeUniqueName() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// ==========================================
// XEM TRƯỚC ẢNH BÌA
// ==========================================

function clearCoverPreviewObjectUrl() {
  if (coverPreviewObjectUrl) {
    URL.revokeObjectURL(coverPreviewObjectUrl);
    coverPreviewObjectUrl = null;
  }
}

function showCoverPreview(source, name = '') {
  const wrap = $('coverPreviewWrap');
  const image = $('coverPreview');
  const nameLabel = $('coverPreviewName');

  if (!wrap || !image) return;

  if (!source) {
    image.removeAttribute('src');
    wrap.hidden = true;

    if (nameLabel) {
      nameLabel.textContent = '';
    }

    return;
  }

  image.src = source;
  wrap.hidden = false;

  if (nameLabel) {
    nameLabel.textContent = name || 'Ảnh bìa hiện tại';
  }
}

function showExistingCover() {
  const file = $('coverFile')?.files?.[0];

  if (file) return;

  clearCoverPreviewObjectUrl();

  const url = $('coverImage')?.value.trim() || '';

  showCoverPreview(url, url ? 'Ảnh bìa hiện tại' : '');
}

$('coverFile').addEventListener('change', event => {
  const file = event.target.files?.[0];

  msg('coverUploadMessage', '');

  if (!file) {
    showExistingCover();
    return;
  }

  if (!Object.prototype.hasOwnProperty.call(COVER_TYPES, file.type)) {
    event.target.value = '';

    showExistingCover();

    msg(
      'coverUploadMessage',
      'Ảnh phải có định dạng JPG, PNG hoặc WebP.',
      true
    );

    return;
  }

  if (file.size > MAX_COVER_SIZE) {
    event.target.value = '';

    showExistingCover();

    msg(
      'coverUploadMessage',
      'Ảnh vượt quá 15 MB. Hãy chọn ảnh có dung lượng nhỏ hơn.',
      true
    );

    return;
  }

  clearCoverPreviewObjectUrl();

  coverPreviewObjectUrl = URL.createObjectURL(file);

  showCoverPreview(
    coverPreviewObjectUrl,
    `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`
  );

  msg(
    'coverUploadMessage',
    'Đã chọn ảnh. Nhấn Lưu lên Supabase để tải ảnh lên.'
  );
});

// Khi sửa URL thủ công, cập nhật ảnh xem trước nếu không chọn file mới.
$('coverImage').addEventListener('change', showExistingCover);

$('coverImage').addEventListener('input', () => {
  if (!$('coverFile').files?.length) {
    showExistingCover();
  }
});

// Bỏ ảnh mới đã chọn hoặc xóa URL ảnh hiện tại khỏi biểu mẫu.
$('removeCover').addEventListener('click', () => {
  clearCoverPreviewObjectUrl();

  $('coverFile').value = '';
  $('coverImage').value = '';

  showCoverPreview('');

  msg(
    'coverUploadMessage',
    'Đã bỏ ảnh bìa khỏi biểu mẫu. Lưu truyện để cập nhật URL.'
  );
});

// ==========================================
// TẢI ẢNH BÌA LÊN SUPABASE STORAGE
// ==========================================

async function uploadCoverImage(storyId) {
  const file = $('coverFile').files?.[0];

  // Không chọn ảnh mới: giữ nguyên URL đã nhập.
  if (!file) {
    return $('coverImage').value.trim();
  }

  if (!currentUser) {
    throw new Error('Bạn cần đăng nhập quản trị trước khi tải ảnh.');
  }

  if (!window.mtSupabase) {
    throw new Error('Không kết nối được Supabase.');
  }

  const extension = COVER_TYPES[file.type];

  if (!extension) {
    throw new Error('Định dạng ảnh không được hỗ trợ.');
  }

  if (file.size > MAX_COVER_SIZE) {
    throw new Error('Ảnh bìa không được vượt quá 15 MB.');
  }

  // Mỗi ảnh có đường dẫn riêng, tránh ghi đè ảnh cũ.
  const path =
    `${storyId}/covers/${makeUniqueName()}.${extension}`;

  msg(
    'coverUploadMessage',
    'Đang tải ảnh bìa lên Supabase Storage...'
  );

  const { data: uploaded, error } = await window.mtSupabase
    .storage
    .from(BUCKET)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: '3600',
      upsert: false
    });

  if (error) {
    throw new Error(
      `Không tải được ảnh bìa: ${error.message}. ` +
      'Hãy kiểm tra bucket comics và quyền upload.'
    );
  }

  const { data: publicData } = window.mtSupabase
    .storage
    .from(BUCKET)
    .getPublicUrl(uploaded.path || path);

  const publicUrl = publicData?.publicUrl;

  if (!publicUrl) {
    throw new Error(
      'Ảnh đã tải lên nhưng không lấy được URL công khai.'
    );
  }

  // Đưa URL ảnh vừa tải lên vào trường ảnh bìa.
  $('coverImage').value = publicUrl;

  msg(
    'coverUploadMessage',
    'Đã tải ảnh bìa thành công. Đang lưu thông tin truyện...'
  );

  return publicUrl;
}

// ==========================================
// ĐĂNG NHẬP VÀ PHÂN QUYỀN QUẢN TRỊ
// ==========================================

function showAdmin(user) {
  currentUser = user;

  $('loginPanel').classList.add('hidden');
  $('adminPanel').classList.remove('hidden');

  $('signedInAs').textContent =
    `Đã đăng nhập: ${user.email || user.id}`;

  loadBooks();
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
      'Tài khoản chưa được cấp quyền quản trị trong bảng admin_users.'
    );
  }
}

$('loginForm').addEventListener('submit', async event => {
  event.preventDefault();

  if (!window.mtSupabase) {
    msg(
      'loginMessage',
      'Không khởi tạo được Supabase. Kiểm tra assets/js/db.js.',
      true
    );

    return;
  }

  const button = $('loginForm').querySelector('[type="submit"]');

  button.disabled = true;

  msg('loginMessage', 'Đang đăng nhập...');

  try {
    const { data, error } = await window.mtSupabase.auth
      .signInWithPassword({
        email: $('email').value.trim(),
        password: $('password').value
      });

    if (error) throw error;

    await checkAdmin(data.user);

    msg('loginMessage', '');

    showAdmin(data.user);
  } catch (error) {
    await window.mtSupabase.auth.signOut();

    msg(
      'loginMessage',
      error.message || 'Đăng nhập thất bại.',
      true
    );
  } finally {
    button.disabled = false;
  }
});

// ==========================================
// TẢI DANH SÁCH TRUYỆN
// ==========================================

async function loadBooks() {
  if (!window.mtSupabase) {
    msg(
      'statusMessage',
      'Không kết nối được Supabase. Kiểm tra assets/js/db.js.',
      true
    );

    return;
  }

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
}

// ==========================================
// HIỂN THỊ DANH SÁCH TRUYỆN
// ==========================================

function renderList() {
  $('adminList').innerHTML = books.length
    ? books.map(story => `
        <div class="admin-item">

          <div>
            <strong>${esc(story.title)}</strong>

            <small>
              ${(story.chapters || []).length} chương
              · ${esc(story.status || 'Đang cập nhật')}
            </small>
          </div>

          <div class="admin-actions">

            <button
              class="btn secondary"
              type="button"
              data-edit="${esc(story.id)}"
            >
              Sửa
            </button>

            <button
              class="btn danger"
              type="button"
              data-delete="${esc(story.id)}"
            >
              Xóa
            </button>

          </div>
        </div>
      `).join('')
    : '<p class="muted">Chưa có truyện nào. Hãy thêm truyện ở biểu mẫu bên trái.</p>';
}

// ==========================================
// LÀM MỚI BIỂU MẪU
// ==========================================

function resetForm() {
  clearCoverPreviewObjectUrl();

  $('storyForm').reset();

  $('editId').value = '';

  $('genres').value = 'BL, Manhwa Hàn Quốc';
  $('chapterTitle').value = 'Chương 1';

  $('formTitle').textContent = 'Thêm truyện mới';

  $('coverFile').value = '';
  $('coverImage').value = '';

  showCoverPreview('');

  msg('coverUploadMessage', '');
  msg('statusMessage', '');
}

// ==========================================
// LƯU TRUYỆN LÊN SUPABASE
// ==========================================

async function saveStoryRow(row) {
  const { error } = await window.mtSupabase
    .from('stories')
    .upsert(row, { onConflict: 'id' });

  if (error) throw error;
}

function getFormRow(chapters, id, coverUrl) {
  return {
    id,
    title: $('title').value.trim(),
    author: $('author').value.trim(),

    genres: $('genres').value
      .split(',')
      .map(value => value.trim())
      .filter(Boolean),

    status: $('status').value,

    // Cột ảnh bìa trong bảng stories.
    cover_image: coverUrl,

    description: $('description').value.trim(),

    chapters,

    updated_at: new Date().toISOString()
  };
}

// ==========================================
// SỰ KIỆN LƯU TRUYỆN / THÊM CHƯƠNG
// ==========================================

$('storyForm').addEventListener('submit', async event => {
  event.preventDefault();

  if (!currentUser) {
    msg('statusMessage', 'Bạn cần đăng nhập quản trị.', true);
    return;
  }

  const title = $('title').value.trim();

  if (!title) {
    msg('statusMessage', 'Vui lòng nhập tên truyện.', true);
    return;
  }

  const oldId = $('editId').value;

  const id = oldId || makeId(title);

  const existing = books.find(
    story => String(story.id) === String(id)
  );

  // Giữ nguyên chương cũ.
  const chapters = normalizeChapters(existing?.chapters || []);

  const imageLines = lines($('chapterImages').value);
  const chapterText = $('chapterText').value.trim();
  const chapterTitle = $('chapterTitle').value.trim();

  if (imageLines.some(url => !/^https:\/\//i.test(url))) {
    msg(
      'statusMessage',
      'Mỗi URL ảnh chương phải bắt đầu bằng https://.',
      true
    );

    return;
  }

  // Nếu có nhập chương mới, thêm chương vào cuối.
  if (imageLines.length || chapterText) {
    chapters.push({
      title: chapterTitle || `Chương ${chapters.length + 1}`,
      images: imageLines,
      text: chapterText
    });
  }

  const saveButton = $('saveStoryBtn');

  saveButton.disabled = true;

  msg('statusMessage', 'Đang lưu truyện...');

  try {
    // Bước 1: Tải ảnh bìa nếu người dùng đã chọn file.
    const coverUrl = await uploadCoverImage(id);

    // Bước 2: Lưu truyện cùng URL ảnh bìa.
    const row = getFormRow(chapters, id, coverUrl);

    await saveStoryRow(row);

    msg(
      'statusMessage',
      `Đã lưu truyện "${title}" lên Supabase thành công.`
    );

    // Xóa ảnh chọn và làm mới biểu mẫu sau khi lưu thành công.
    resetForm();

    await loadBooks();
  } catch (error) {
    console.error('Lỗi lưu truyện:', error);

    msg(
      'statusMessage',
      'Không lưu được truyện: ' +
        (error.message || 'Lỗi không xác định'),
      true
    );
  } finally {
    saveButton.disabled = false;
  }
});

// ==========================================
// SỬA HOẶC XÓA TRUYỆN
// ==========================================

$('adminList').addEventListener('click', async event => {
  const editId = event.target.closest('[data-edit]')?.dataset.edit;
  const deleteId = event.target.closest('[data-delete]')?.dataset.delete;

  // SỬA TRUYỆN
  if (editId) {
    const story = books.find(
      item => String(item.id) === String(editId)
    );

    if (!story) return;

    clearCoverPreviewObjectUrl();

    $('editId').value = story.id;

    $('title').value = story.title || '';
    $('author').value = story.author || '';

    $('genres').value = (story.genres || []).join(', ');

    $('status').value = story.status || 'Đang cập nhật';

    $('coverImage').value = story.coverImage || '';

    $('description').value = story.description || '';

    $('chapterImages').value = '';
    $('chapterText').value = '';

    $('chapterTitle').value =
      `Chương ${(story.chapters || []).length + 1}`;

    $('coverFile').value = '';

    $('formTitle').textContent = 'Sửa truyện / thêm chương';

    showCoverPreview(
      story.coverImage || '',
      story.coverImage ? 'Ảnh bìa hiện tại' : ''
    );

    msg(
      'coverUploadMessage',
      story.coverImage
        ? 'Ảnh bìa hiện tại đã được tải. Chọn ảnh mới nếu muốn thay đổi.'
        : 'Truyện chưa có ảnh bìa.'
    );

    msg(
      'statusMessage',
      'Các chương cũ sẽ được giữ nguyên. Nhập nội dung chương nếu muốn thêm chương mới.'
    );

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

    return;
  }

  // XÓA TRUYỆN
  if (deleteId && confirm(
    'Xóa truyện này cùng toàn bộ chương? Không thể hoàn tác.'
  )) {
    try {
      const { error } = await window.mtSupabase
        .from('stories')
        .delete()
        .eq('id', deleteId);

      if (error) throw error;

      if (String($('editId').value) === String(deleteId)) {
        resetForm();
      }

      msg('statusMessage', 'Đã xóa truyện.');

      await loadBooks();
    } catch (error) {
      alert('Không xóa được truyện: ' + error.message);
    }
  }
});

// ==========================================
// NÚT LÀM MỚI, TẢI LẠI VÀ ĐĂNG XUẤT
// ==========================================

$('resetForm').addEventListener('click', resetForm);

$('refreshBtn').addEventListener('click', loadBooks);

$('logoutBtn').addEventListener('click', async () => {
  if (window.mtSupabase) {
    await window.mtSupabase.auth.signOut();
  }

  currentUser = null;

  resetForm();

  $('adminPanel').classList.add('hidden');
  $('loginPanel').classList.remove('hidden');

  msg('loginMessage', 'Bạn đã đăng xuất.');
});

// ==========================================
// KHÔI PHỤC PHIÊN ĐĂNG NHẬP
// ==========================================

(async function initializeAdmin() {
  if (!window.mtSupabase) {
    msg(
      'loginMessage',
      'Không tải được Supabase. Kiểm tra URL và publishable key trong assets/js/db.js.',
      true
    );

    return;
  }

  try {
    const { data, error } =
      await window.mtSupabase.auth.getSession();

    if (error) throw error;

    const session = data?.session;

    if (!session) return;

    await checkAdmin(session.user);

    showAdmin(session.user);
  } catch (error) {
    console.error('Lỗi khởi tạo quản trị:', error);

    msg(
      'loginMessage',
      error.message || 'Không thể khôi phục phiên quản trị.',
      true
    );
  }
})();
