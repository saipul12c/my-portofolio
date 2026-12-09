import { memo } from "react";
import PhotoCard from "./PhotoCard";

function PhotoGrid({ photos, setSelectedPhoto, onPrefetchModal, viewMode = "grid" }) {
  const gridClass =
    viewMode === "masonry"
      ? "columns-1 sm:columns-2 lg:columns-3 gap-4 sm:gap-6 w-full"
      : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 w-full";

  return (
    <div className={gridClass}>
      {photos.map((photo, index) => (
        <div
          key={`slot-${index}`}
          className={viewMode === "masonry" ? "mb-4 sm:mb-6 break-inside-avoid" : ""}
        >
          <PhotoCard
            photo={photo}
            priority={index < 3}
            eager={index < 6}
            viewMode={viewMode}
            onHover={onPrefetchModal}
            onClick={() => setSelectedPhoto(photo)}
          />
        </div>
      ))}
    </div>
  );
}

export default memo(PhotoGrid);
