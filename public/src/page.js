/* Runs as the first thing inside the page, so the chosen theme, or the device's own, is set before anything is drawn. */
{
  let t = null;
  try {
    t = localStorage.getItem('preface-1-theme');
  } catch {}
  if (t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches) document.currentScript.parentElement.classList.replace('light', 'dark');
}
