import { useState, useEffect, useMemo, useCallback } from "react";
import { getMediaRoute } from "../utils/routeHelpers";
import { filterMediaItems } from "../utils/filterHelpers";
import { getCachedSocialLinkByPlatform } from "../../../services/socialMediaCore";

function indexMediaItem(item, typeOverride) {
  const type = typeOverride || item.type;
  const tags = Array.isArray(item.tags) ? item.tags : [];
  const ts = item.uploaded_at ? Date.parse(item.uploaded_at) : 0;
  const searchParts = [item.title || "", item.desc || "", item.category || "", ...tags];

  return {
    ...item,
    type,
    _timestamp: Number.isNaN(ts) ? 0 : ts,
    _searchText: searchParts.join("\0").toLowerCase(),
    _tagSet: new Set(tags),
  };
}

/**
 * 🔄 Adapter untuk menyinkronkan data dari Photography (/data/foto/photos.json)
 * ke dalam skema media Gallery secara otomatis.
 */
export const adaptPhotoToGalleryItem = (photo) => {
  const tags = [
    ...(photo.category ? [photo.category.toLowerCase()] : []),
    ...(photo.mood ? photo.mood.toLowerCase().split(/[,\s]+/).filter(Boolean) : []),
    "photography",
    ...(photo.location ? photo.location.toLowerCase().split(/[,\s]+/).filter(Boolean) : []),
  ].filter(Boolean);

  return {
    id: `photo-${photo.id}`,
    originalPhotoId: photo.id,
    type: "image",
    title: photo.title || "Karya Fotografi",
    desc: photo.description || "",
    src: photo.img,
    category: photo.category || "Photography",
    tags: [...new Set(tags)],
    uploaded_at: photo.date_taken ? `${photo.date_taken}T00:00:00Z` : "2023-01-01T00:00:00Z",
    creator: {
      username: "syaiful_m",
      display_name: "Muhammad Syaiful Mukmin",
      avatar: "https://randomuser.me/api/portraits/men/32.jpg",
      verified: true,
      followers: 8720,
      bio: "Fotografer & Full Stack Developer 📸",
      social_links: {
        instagram: getCachedSocialLinkByPlatform("instagram")?.url || "",
      },
    },
    details: {
      camera: photo.camera || "Professional Camera",
      lens: photo.lens || "High Performance Lens",
      aperture: photo.aperture,
      shutter_speed: photo.shutter_speed,
      iso: photo.iso,
      focal_length: photo.focal_length,
      location: {
        name: photo.location || "Indonesia",
        city: photo.location?.split(",")[0]?.trim() || "Indonesia",
        country: "Indonesia",
      },
      color_palette: photo.color_palette || [],
      mood: photo.mood ? photo.mood.split(",").map((m) => m.trim().toLowerCase()) : ["aesthetic"],
    },
    engagement: {
      views: 850 + Number(photo.id) * 125,
      likes: 120 + Number(photo.id) * 18,
      shares: 15 + Number(photo.id) * 3,
      comments: 6 + Number(photo.id) * 2,
    },
    isFromPhotography: true,
  };
};

export function useGalleryData() {
  const [dataState, setDataState] = useState({
    shorts: [],
    images: [],
    videos: [],
    albums: [],
    allMedia: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const loadAllMedia = async () => {
      try {
        const [shortsRes, imagesRes, videosRes, albumsRes, photosRes] = await Promise.all([
          import("../../../data/gallery/shorts.json"),
          import("../../../data/gallery/images.json"),
          import("../../../data/gallery/videos.json"),
          import("../../../data/gallery/albums.json"),
          import("../../../data/foto/photos.json"),
        ]);

        if (!isMounted) return;

        const shorts = (shortsRes.default || []).map((item) => indexMediaItem(item, "short"));
        const rawImages = (imagesRes.default || []).map((item) => indexMediaItem(item, "image"));

        // Sinkronisasi data dari halaman Photography dengan deduplikasi dan sortir numerik instan
        const adaptedPhotos = (photosRes.default || []).map((p) =>
          indexMediaItem(adaptPhotoToGalleryItem(p), "image")
        );
        const combinedImages = [...adaptedPhotos, ...rawImages];
        const seenSrc = new Set();
        const images = [];
        for (let i = 0; i < combinedImages.length; i++) {
          const img = combinedImages[i];
          const key = img.src || img.id;
          if (!seenSrc.has(key)) {
            seenSrc.add(key);
            images.push(img);
          }
        }
        images.sort((a, b) => b._timestamp - a._timestamp);

        const videos = (videosRes.default || []).map((item) => indexMediaItem(item, "video"));
        const albums = (albumsRes.default || []).map((item) => indexMediaItem(item, "album"));

        setDataState({
          shorts,
          images,
          videos,
          albums,
          allMedia: [...shorts, ...images, ...videos, ...albums],
        });
      } catch (err) {
        if (!isMounted) return;
        console.error("Error loading gallery data:", err);
        setError(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadAllMedia();
    return () => {
      isMounted = false;
    };
  }, []);

  const allTags = useMemo(() => {
    const tagSet = new Set();
    const list = dataState.allMedia;
    for (let i = 0; i < list.length; i++) {
      const tags = list[i].tags;
      if (!tags) continue;
      for (let j = 0; j < tags.length; j++) {
        if (tags[j]) tagSet.add(tags[j]);
      }
    }
    return Array.from(tagSet);
  }, [dataState.allMedia]);

  const getInternalSuggestions = useCallback(
    (searchTerm = "") => {
      const term = (searchTerm || "").toLowerCase().trim();
      if (!term) return [];

      const results = [];
      const list = dataState.allMedia;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (item._searchText.includes(term)) {
          results.push({
            type: "internal",
            id: item.id,
            title: item.title || item.desc || `${item.type} ${item.id}`,
            mediaType: item.type,
            url: getMediaRoute(item.type, item.id),
          });
          if (results.length >= 12) break;
        }
      }
      return results;
    },
    [dataState.allMedia]
  );

  const filterMedia = useCallback((items, searchTerm = "", tags = []) => {
    return filterMediaItems(items, searchTerm, tags);
  }, []);

  return {
    shorts: dataState.shorts,
    images: dataState.images,
    videos: dataState.videos,
    albums: dataState.albums,
    allMedia: dataState.allMedia,
    loading,
    error,
    allTags,
    filterMedia,
    getInternalSuggestions,
  };
}
