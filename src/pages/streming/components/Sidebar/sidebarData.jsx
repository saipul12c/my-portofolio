import React from 'react';
import { Home, Radio, Clapperboard, Clock, History, ThumbsUp } from 'lucide-react';

export const navSections = [
  {
    id: 'discover',
    title: 'Jelajahi',
    items: [
      { id: 'home', label: 'Beranda', icon: Home },
      { id: 'shorts', label: 'Shorts', icon: Clapperboard },
      { id: 'live', label: 'Live', icon: Radio }
    ]
  },
  {
    id: 'library',
    title: 'Koleksi Saya',
    items: [
      { id: 'watchLater', label: 'Tonton Nanti', icon: Clock },
      { id: 'history', label: 'Riwayat Tonton', icon: History },
      { id: 'liked', label: 'Video Disukai', icon: ThumbsUp }
    ]
  }
];
