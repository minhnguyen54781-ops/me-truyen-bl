'use strict';

// Cấu hình Supabase
const SUPABASE_URL = 'https://iakxnxgsrvhdoykyfcyo.supabase.co';

// Lấy publishable key chính xác từ Supabase Dashboard
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_tOCsx5DNio-a-MJ7MCmgyA_ut_qua6b';

if (window.supabase && typeof window.supabase.createClient === 'function') {
  window.mtSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
} else {
  window.mtSupabase = null;
  console.error('Không tải được thư viện Supabase.');
}

// Chuẩn hóa dữ liệu truyện
window.mtNormalizeStory = function(row) {
  return {
    id: row.id,
    title: row.title || '',
    author: row.author || '',
    genres: Array.isArray(row.genres) ? row.genres : [],
    status: row.status || 'Đang cập nhật',
    coverImage: row.cover_image || row.coverImage || '',
    description: row.description || '',
    chapters: Array.isArray(row.chapters) ? row.chapters : [],
    updatedAt: row.updated_at || row.updatedAt || row.created_at || ''
  };
};

// Tải danh sách truyện
window.mtLoadStories = async function() {
  if (window.mtSupabase) {
    const { data, error } = await window.mtSupabase
      .from('stories')
      .select('*')
      .order('updated_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map(window.mtNormalizeStory);
    }

    console.error('Lỗi tải truyện từ Supabase:', error);
  }

  // Chỉ sử dụng stories.json làm dữ liệu dự phòng
  const response = await fetch('stories.json');

  if (!response.ok) {
    throw new Error('Không tải được dữ liệu truyện.');
  }

  const data = await response.json();

  return Array.isArray(data) ? data : [];
};
