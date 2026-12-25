// Supabase API client for streaming pages (videos, shorts, comments, user library & settings)
import { assertSupabase } from '../../../lib/supabaseClient';

const mapVideo = (v) => ({
  ...v,
  views: v.views_text,
  uploadTime: v.upload_time,
  verified: v.is_verified,
  channelLogo: v.channel_logo,
  videoUrl: v.video_url,
  likes: v.likes_count,
  comments: v.comments_count,
  isNew: v.is_new,
  isLive: v.is_live,
  liveViewers: v.live_viewers
});

const mapShort = (s) => ({
  ...s,
  videoUrl: s.video_url,
  channelLogo: s.channel_logo,
  likes: s.likes_count,
  comments: s.comments_count,
  musicInfo: s.music_info
});

export const videos = {
  list: async (q, category) => {
    const client = assertSupabase();
    let query = client.from('videos').select('*');
    if (q) {
      query = query.ilike('title', `%${q}%`);
    }
    if (category && category !== 'All') {
      query = query.contains('category', [category]);
    }
    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(mapVideo);
  },

  getRelated: async (videoId, categories = []) => {
    const client = assertSupabase();
    let query = client.from('videos').select('*').neq('id', videoId).limit(10);
    if (categories && categories.length > 0) {
      query = query.overlaps('category', categories);
    }
    const { data, error } = await query;
    if (error) throw error;
    return (data || []).map(mapVideo);
  },

  get: async (id) => {
    const client = assertSupabase();
    const { data, error } = await client.from('videos').select('*').eq('id', id).single();
    if (error) throw error;
    return data ? mapVideo(data) : null;
  },

  comments: async (id, page = 1, per = 20) => {
    const client = assertSupabase();
    const from = (page - 1) * per;
    const to = from + per - 1;
    const { data, error } = await client
      .from('video_comments')
      .select('*')
      .eq('video_id', id)
      .order('created_at', { ascending: false })
      .range(from, to);
    if (error) throw error;
    return data || [];
  },

  postComment: async (id, author, message, parentId = null, userId = null) => {
    const client = assertSupabase();
    const payload = {
      video_id: id,
      author_name: author,
      content: message,
      ...(userId ? { user_id: userId } : {})
    };
    if (parentId) {
      payload.parent_id = parentId;
    }
    const { data, error } = await client
      .from('video_comments')
      .insert([payload])
      .select();
    if (error) throw error;
    return data ? data[0] : null;
  },

  deleteComment: async (commentId) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_comments')
      .delete()
      .eq('id', commentId);
    if (error) throw error;
    return true;
  },

  listMyCommentLikes: async (userId) => {
    const client = assertSupabase();
    const { data, error } = await client
      .from('video_comment_likes')
      .select('comment_id')
      .eq('user_id', userId);
    if (error) throw error;
    return (data || []).map((row) => String(row.comment_id));
  },

  toggleCommentLike: async (commentId) => {
    const client = assertSupabase();
    const { data, error } = await client.rpc('toggle_video_comment_like', {
      target_comment_id: commentId
    });
    if (error) throw error;
    return data; // { liked: boolean, likes: number }
  },

  like: async (id, liked) => {
    const client = assertSupabase();
    const { data: rpcLikes, error: rpcError } = await client.rpc('increment_video_like', {
      target_video_id: id,
      is_liking: Boolean(liked)
    });
    if (!rpcError && typeof rpcLikes === 'number') {
      return { likes: rpcLikes };
    }
    const { data: video } = await client.from('videos').select('likes_count').eq('id', id).single();
    const newLikes = liked ? ((video?.likes_count || 0) + 1) : Math.max(0, (video?.likes_count || 0) - 1);
    const { error } = await client.from('videos').update({ likes_count: newLikes }).eq('id', id);
    if (error) throw error;
    return { likes: newLikes };
  },

  listMyReactions: async (userId) => {
    const client = assertSupabase();
    const { data, error } = await client
      .from('video_user_reactions')
      .select('video_id, reaction, updated_at')
      .eq('user_id', userId);
    if (error) throw error;
    return data || [];
  },

  setReaction: async (videoId, reaction) => {
    const client = assertSupabase();
    const { data, error } = await client.rpc('set_video_reaction', {
      target_video_id: videoId,
      new_reaction: reaction // 'like' | 'dislike' | null
    });
    if (error) throw error;
    return data; // { reaction, likes }
  }
};

export const shorts = {
  list: async () => {
    const client = assertSupabase();
    const { data, error } = await client.from('video_shorts').select('*');
    if (error) throw error;
    return (data || []).map(mapShort);
  },

  listMyReactions: async (userId) => {
    const client = assertSupabase();
    const { data, error } = await client
      .from('video_short_reactions')
      .select('short_id, is_liked, is_saved')
      .eq('user_id', userId);
    if (error) throw error;
    return data || [];
  },

  toggleLike: async (shortId) => {
    const client = assertSupabase();
    const { data, error } = await client.rpc('toggle_short_like', {
      target_short_id: shortId
    });
    if (error) throw error;
    return data; // { liked, likes }
  },

  setSaved: async (userId, shortId, isSaved) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_short_reactions')
      .upsert(
        {
          user_id: userId,
          short_id: shortId,
          is_saved: Boolean(isSaved),
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id,short_id' }
      );
    if (error) throw error;
    return Boolean(isSaved);
  }
};

export const library = {
  listWatchLater: async (userId) => {
    const client = assertSupabase();
    const { data, error } = await client
      .from('video_watch_later')
      .select('video_id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  addWatchLater: async (userId, videoId) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_watch_later')
      .upsert({ user_id: userId, video_id: videoId }, { onConflict: 'user_id,video_id' });
    if (error) throw error;
    return true;
  },

  removeWatchLater: async (userId, videoId) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_watch_later')
      .delete()
      .eq('user_id', userId)
      .eq('video_id', videoId);
    if (error) throw error;
    return true;
  },

  clearWatchLater: async (userId) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_watch_later')
      .delete()
      .eq('user_id', userId);
    if (error) throw error;
    return true;
  },

  listHistory: async (userId) => {
    const client = assertSupabase();
    const { data, error } = await client
      .from('video_watch_history')
      .select('video_id, watched_at, progress')
      .eq('user_id', userId)
      .order('watched_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return data || [];
  },

  upsertHistory: async (userId, videoId, progress = 0) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_watch_history')
      .upsert(
        {
          user_id: userId,
          video_id: videoId,
          progress: Math.round(Number(progress || 0)),
          watched_at: new Date().toISOString()
        },
        { onConflict: 'user_id,video_id' }
      );
    if (error) throw error;
    return true;
  },

  removeHistory: async (userId, videoId) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_watch_history')
      .delete()
      .eq('user_id', userId)
      .eq('video_id', videoId);
    if (error) throw error;
    return true;
  },

  clearHistory: async (userId) => {
    const client = assertSupabase();
    const { error } = await client
      .from('video_watch_history')
      .delete()
      .eq('user_id', userId);
    if (error) throw error;
    return true;
  },

  listSubscriptions: async (userId) => {
    const client = assertSupabase();
    const { data, error } = await client
      .from('channel_subscriptions')
      .select('channel_name')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map((row) => row.channel_name);
  },

  addSubscription: async (userId, channelName) => {
    const client = assertSupabase();
    const { error } = await client
      .from('channel_subscriptions')
      .upsert({ user_id: userId, channel_name: channelName }, { onConflict: 'user_id,channel_name' });
    if (error) throw error;
    return true;
  },

  removeSubscription: async (userId, channelName) => {
    const client = assertSupabase();
    const { error } = await client
      .from('channel_subscriptions')
      .delete()
      .eq('user_id', userId)
      .eq('channel_name', channelName);
    if (error) throw error;
    return true;
  },

  getSettings: async (userId) => {
    const client = assertSupabase();
    const { data, error } = await client
      .from('streaming_user_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      darkMode: Boolean(data.dark_mode),
      autoplay: Boolean(data.autoplay),
      quality: data.quality || '1080p',
      playbackSpeed: Number(data.playback_speed || 1),
      volume: Number(data.volume ?? 80),
      keyboardShortcuts: data.keyboard_shortcuts !== false
    };
  },

  saveSettings: async (userId, settings) => {
    const client = assertSupabase();
    const { error } = await client
      .from('streaming_user_settings')
      .upsert(
        {
          user_id: userId,
          dark_mode: Boolean(settings.darkMode),
          autoplay: Boolean(settings.autoplay),
          quality: settings.quality || '1080p',
          playback_speed: Number(settings.playbackSpeed || 1),
          volume: Math.round(Number(settings.volume ?? 80)),
          keyboard_shortcuts: settings.keyboardShortcuts !== false,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id' }
      );
    if (error) throw error;
    return true;
  }
};

export const streamingUsers = {
  list: async () => {
    const client = assertSupabase();
    const { data, error } = await client.rpc('get_public_profiles').limit(10);
    if (!error && data) return data;
    const { data: fallback, error: fbError } = await client.from('profiles').select('*').limit(10);
    if (fbError) throw fbError;
    return fallback || [];
  }
};

export const streams = {
  listLive: async () => {
    const client = assertSupabase();
    const { data, error } = await client.from('videos').select('*').eq('is_live', true);
    if (error) throw error;
    return (data || []).map(mapVideo);
  },
  start: async (payload) => {
    const client = assertSupabase();
    const { data, error } = await client.from('videos').insert([{ ...payload, is_live: true }]).select();
    if (error) throw error;
    return data ? mapVideo(data[0]) : null;
  }
};

export default { videos, shorts, library, streamingUsers, streams };
