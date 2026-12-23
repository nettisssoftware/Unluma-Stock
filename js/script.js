document.addEventListener("DOMContentLoaded", () => {
  const apiKey = "Xg9GyCn2b6NViQp4vdVsvk9ct8l34qmGcoBECc7b2MuQiv7T3B56wLHL";
  const container = document.getElementById("masonryContainer");

  const masonry = new MasonryLayout(container, { gap: 10 });
  const api = new PexelsAPI(apiKey);
  const ui = new GalleryUI(masonry, api);

  ui.loadMoreImages();

  window.masonry = masonry;
  window.api = api;
  window.ui = ui;
});
