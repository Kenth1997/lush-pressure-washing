/* =========================================================
   Logo — PLACEHOLDER.

   No original logo file was available on disk (only the chat
   image), and pixel-perfect extraction from a pasted chat image
   isn't possible from here. This is a best-effort reproduction
   of that image (crossed "X" mark + LUSH / PRESSURE WASHING
   wordmark) built as inline SVG so it never looks stretched or
   blurry — but it is NOT the real brand asset.

   TO REPLACE WITH THE REAL LOGO FILE:
   1. Save the official logo file into this project, e.g.
      lush-pressure-washing/assets/logo.png (or .svg)
   2. Replace the body of renderLogo() below with:
        '<img src="assets/logo.png" alt="Lush Pressure Washing" style="height:34px;width:auto;display:block;" />'
   That is the only place the logo needs to change.
   ========================================================= */

function renderLogo() {
  return `
  <svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g stroke="#ffffff" stroke-width="3.4" stroke-linecap="round">
      <line x1="4" y1="4" x2="30" y2="30" />
      <line x1="30" y1="4" x2="4" y2="30" />
    </g>
    <g stroke="#4b49e0" stroke-width="3.4" stroke-linecap="round" opacity="0.9">
      <line x1="4" y1="9" x2="25" y2="30" />
      <line x1="30" y1="9" x2="9" y2="30" />
    </g>
  </svg>
  <div class="brand-text">
    <div class="brand-name">LUSH</div>
    <div class="brand-sub">Pressure Washing</div>
  </div>`;
}
