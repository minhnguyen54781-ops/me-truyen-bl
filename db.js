'use strict';
// Mê Truyện: cấu hình Supabase dùng publishable key (không dùng secret/service_role ở trình duyệt).
const SUPABASE_URL = 'https://iakxnxgsrvhdoykyfcyo.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_tOCsx5DNio-a-MJ7MCmgyA_ut_qua6b';
window.mtSupabase = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) || null;
window.mtNormalizeStory = function(row) {
  return {
    id: row.id, title: row.title || '', author: row.author || '', genres: Array.isArray(row.genres) ? row.genres : [],
    status: row.status || 'Đang cập nhật', coverImage: row.cover_image || row.coverImage || '',
    description: row.description || '', chapters: Array.isArray(row.chapters) ? row.chapters : [],
    updatedAt: row.updated_at || row.updatedAt || row.created_at || ''
  };
};
window.mtLoadStories = async function() {
  if (window.mtSupabase) {
    const { data, error } = await window.mtSupabase.from('stories').select('*').order('updated_at', { ascending: false });
    if (!error && Array.isArray(data)) return data.map(window.mtNormalizeStory);
    console.warn('Không tải được truyện từ Supabase, thử stories.json:', error?.message);
  }
  const response = await fetch('stories.json');
  if (!response.ok) throw new Error('Không tải được dữ liệu truyện.');
  const data = await response.json();
  return Array.isArray(data) ? data : [];
};
