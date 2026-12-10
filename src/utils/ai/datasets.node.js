/**
 * Node.js JSON dataset loader for the Universal Knowledge Base.
 * Used automatically in Node runtimes (Vite config API middleware, CLI, API server)
 * via package.json subpath imports.
 *
 * JSON diimpor dengan atribut ESM (`with { type: 'json' }`) alih-alih
 * `fs.readFileSync(path.join(__dirname/import.meta.url, ...))`:
 * - Bundle CJS Netlify menyuntikkan shim `__dirname` yang bertabrakan dengan
 *   deklarasi lokal ("Identifier '__dirname' has already been declared", 502).
 * - `import.meta.url` menjadi undefined pada output CJS bundler.
 * Import JSON di-inline bundler (esbuild/Vite) sehingga bebas format modul.
 */

import projectsData from '../../data/projects.json' with { type: 'json' };
import softskillsData from '../../data/skills/softskills.json' with { type: 'json' };
import specializationsData from '../../data/skills/specializations.json' with { type: 'json' };
import experiencesData from '../../data/pengalaman/experiences.json' with { type: 'json' };
import docsSectionsData from '../../data/helpbutton/docs/docsSections.json' with { type: 'json' };
import plannedVersionsData from '../../data/helpbutton/docs/plannedVersions.json' with { type: 'json' };
import commitmentsData from '../../data/helpbutton/komit/commitments.json' with { type: 'json' };
import faqsData from '../../data/helpbutton/faq/faqs.json' with { type: 'json' };
import profileData from '../../data/about/profile.json' with { type: 'json' };
import cardsData from '../../data/about/cards.json' with { type: 'json' };
import collaborationsData from '../../data/about/collaborations.json' with { type: 'json' };
import certificatesData from '../../data/sertif/certificates.json' with { type: 'json' };
import hobbiesData from '../../data/hub/hobbiesData.json' with { type: 'json' };
import chatHobbiesData from '../../data/helpbutton/chat/hobbies.json' with { type: 'json' };
import interestsData from '../../data/about/interests.json' with { type: 'json' };
import aiBaseData from '../../data/helpbutton/chat/AI-base.json' with { type: 'json' };
import testimonialsData from '../../data/testimoni/testimonials.json' with { type: 'json' };
import languagesData from '../../data/bahasa/data.json' with { type: 'json' };
import educationData from '../../data/pendidikan/data.json' with { type: 'json' };
import blogsData from '../../data/blog/data.json' with { type: 'json' };
import photosData from '../../data/foto/photos.json' with { type: 'json' };
import aiDocData from '../../data/AIDoc/data.json' with { type: 'json' };
import riwayatData from '../../data/AIDoc/riwayat/riwayat.json' with { type: 'json' };
import galleryData from '../../data/galleryData.json' with { type: 'json' };
import galleryAlbumsData from '../../data/gallery/albums.json' with { type: 'json' };
import galleryImagesData from '../../data/gallery/images.json' with { type: 'json' };
import galleryShortsData from '../../data/gallery/shorts.json' with { type: 'json' };
import galleryVideosData from '../../data/gallery/videos.json' with { type: 'json' };
import streamingVideosData from '../../data/streming/videosData.json' with { type: 'json' };
import streamingShortsData from '../../data/streming/shortsData.json' with { type: 'json' };
import comingSoonData from '../../data/comingsoon/data.json' with { type: 'json' };
import maintenanceData from '../../data/maintenance/maintenanceData.json' with { type: 'json' };
import qodamData from '../../data/qodam/data.json' with { type: 'json' };
import zodiacData from '../../data/zodiak/data.json' with { type: 'json' };
import visiData from '../../data/visi/data.json' with { type: 'json' };
import streamingUserData from '../../data/streming/userData.json' with { type: 'json' };

export {
  projectsData,
  softskillsData,
  specializationsData,
  experiencesData,
  docsSectionsData,
  plannedVersionsData,
  commitmentsData,
  faqsData,
  profileData,
  cardsData,
  collaborationsData,
  certificatesData,
  hobbiesData,
  chatHobbiesData,
  interestsData,
  aiBaseData,
  testimonialsData,
  languagesData,
  educationData,
  blogsData,
  photosData,
  aiDocData,
  riwayatData,
  galleryData,
  galleryAlbumsData,
  galleryImagesData,
  galleryShortsData,
  galleryVideosData,
  streamingVideosData,
  streamingShortsData,
  comingSoonData,
  maintenanceData,
  qodamData,
  zodiacData,
  visiData,
  streamingUserData,
};
