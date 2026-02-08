// Paste your Dropbox *share* links inside the array below (or use `albums`).
// Example file share link: https://www.dropbox.com/s/abc12345/photo.jpg?dl=0
// Example album/folder link: https://www.dropbox.com/sh/<id>/... ?dl=0
// The script will convert file links so the browser can load the raw image.
const images = [
"https://www.dropbox.com/scl/fi/5bwz8m93ff7uahmjcpzx5/DSCF3424.JPG?rlkey=vcui9xbv3w3md7l000qnb0m61&st=dg8w81a9&dl=0", 
"https://www.dropbox.com/scl/fi/do3uxmm2oasednh09idmt/DSCF3470.JPG?rlkey=nuoo3z32qp8jfaqxtkb2huziu&st=st0a1g1t&dl=0",
"https://www.dropbox.com/scl/fi/e36prf6pgjl0uz18gtk7q/DSCF3027.JPG?rlkey=m4ru0kzcmmg9v7mypddbwk7ae&st=nn8poeoa&dl=0",
"https://www.dropbox.com/scl/fi/tgdkmcnjngj8z0ua7829y/DSCF3086.JPG?rlkey=j0lh69z7rdd1ch3rrg636hngg&st=p62l2ujo&dl=0"
];

// Add any Dropbox album/folder share links here. The client will try to fetch
// the album page and extract image links. If that fails (CORS), use the
// provided Node helper `scripts/fetch_dropbox_album.js` to extract links server-side.
const albums = [
];

function toRawDropbox(url){
  if(!url) return url;
  try{
    const u = new URL(url);
    if(u.hostname.includes('dropbox.com')){
      if(u.search) {
        if(u.search.includes('raw=1')) return url;
        if(u.search.includes('dl=')) return url.replace(/dl=\d/, 'raw=1');
        return url + '&raw=1';
      }
      return url + '?raw=1';
    }
  }catch(e){ }
  return url;
}

const gallery = document.getElementById('gallery');

function openLightbox(src){
  const lb = document.createElement('div'); lb.className='lightbox';
  const img = document.createElement('img'); img.src = src; img.alt = 'photo';
  const btn = document.createElement('button'); btn.className='close-btn'; btn.innerText='×';
  btn.onclick = ()=> lb.remove();
  lb.appendChild(img); lb.appendChild(btn);
  lb.onclick = (e)=> { if(e.target === lb) lb.remove(); }
  document.body.appendChild(lb);
}

function renderImages(list){
  gallery.innerHTML = '';
  list.forEach(u=>{
    const src = toRawDropbox(u);
    const card = document.createElement('div');
    card.className = 'photo-card';
    const img = document.createElement('img');
    img.alt = 'photo';
    img.loading = 'lazy';
    // Attempt to fetch and downscale/compress before assigning to <img>
    attemptCompressAndSet(src, img).catch(()=> { img.src = src; });
    img.loading = 'lazy';
    let isDraggingClick = false;
    img.onclick = ()=> { if(!isDraggingClick) openLightbox(src); };
    card.appendChild(img);
    gallery.appendChild(card);
    enableDrag(card, img);
  });
}

// Try to fetch the image, downscale and compress it, then set as img.src.
// If any step fails (CORS or network), fall back to original URL.
async function attemptCompressAndSet(url, img){
  const MAX_DIM = 1200; // max width/height for compressed image
  const QUALITY = 0.72;
  try{
    const res = await fetch(url, {mode: 'cors'});
    if(!res.ok) throw new Error('fetch failed');
    const blob = await res.blob();
    // createImageBitmap avoids decoding to a DOM Image and is often faster
    const bmp = await createImageBitmap(blob);
    const w = bmp.width, h = bmp.height;
    const scale = Math.min(1, MAX_DIM / Math.max(w,h));
    const cw = Math.max(1, Math.floor(w * scale));
    const ch = Math.max(1, Math.floor(h * scale));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    ctx.drawImage(bmp, 0, 0, cw, ch);
    const compressedBlob = await new Promise((resolve)=> c.toBlob(resolve, 'image/jpeg', QUALITY));
    if(compressedBlob && compressedBlob.size > 0){
      const obj = URL.createObjectURL(compressedBlob);
      img.src = obj;
      // revoke the object URL later when image is unloaded
      img.addEventListener('load', ()=> URL.revokeObjectURL(obj), {once:true});
      return;
    }
  }catch(e){
    // likely CORS or decode error — fall through to using original URL
    console.warn('Compression failed or blocked (CORS?), using original image.', e);
  }
  img.src = url;
}

// Ensure gallery is a positioned container so absolute placement works
gallery.style.position = gallery.style.position || 'relative';

function savePositions(){
  try{
    const positions = Array.from(gallery.querySelectorAll('.photo-card')).map(c=>{
      const img = c.querySelector('img');
      return {src: img?.src, left: c.style.left || null, top: c.style.top || null};
    }).filter(x=>x.src);
    localStorage.setItem('photoPositions', JSON.stringify(positions));
  }catch(e){}
}

function loadPositions(){
  try{
    const raw = localStorage.getItem('photoPositions');
    if(!raw) return {};
    return JSON.parse(raw).reduce((acc,cur)=>{ if(cur.src) acc[cur.src]=cur; return acc; }, {});
  }catch(e){return {};}
}

function enableDrag(card, img){
  const container = gallery;
  const positions = loadPositions();
  const saved = positions[img.src];
  if(saved && saved.left && saved.top){
    // use fixed so user can move freely across viewport
    card.style.position = 'fixed';
    card.style.left = saved.left;
    card.style.top = saved.top;
  }

  let isDragging = false;
  let startX = 0, startY = 0, offsetX = 0, offsetY = 0;
  let moved = 0;

  function pointerDown(x,y){
    const rect = card.getBoundingClientRect();
    startX = x; startY = y;
    offsetX = x - rect.left; offsetY = y - rect.top;
    moved = 0;
    isDragging = true;
    // move to fixed positioning so it follows pointer across the page
    card.style.position = 'fixed';
    card.style.zIndex = 9999;
    card.style.left = rect.left + 'px';
    card.style.top = rect.top + 'px';
    document.body.style.userSelect = 'none';
  }

  function pointerMove(x,y){
    if(!isDragging) return;
    const dx = x - startX; const dy = y - startY;
    moved += Math.abs(dx) + Math.abs(dy);
    let nx = x - offsetX;
    let ny = y - offsetY;
    // clamp to viewport
    nx = Math.max(0, Math.min(nx, window.innerWidth - card.offsetWidth));
    ny = Math.max(0, Math.min(ny, window.innerHeight - card.offsetHeight));
    card.style.left = nx + 'px';
    card.style.top = ny + 'px';
  }

  function pointerUp(){
    if(!isDragging) return;
    isDragging = false;
    card.style.zIndex = '';
    document.body.style.userSelect = '';
    card.dataset.dragged = moved > 6 ? '1' : '0';
    // persist fixed positions
    savePositions();
    setTimeout(()=> card.dataset.dragged = '0', 200);
  }

  // mouse
  card.addEventListener('mousedown', e=>{
    if(e.button !== 0) return;
    e.preventDefault();
    pointerDown(e.clientX, e.clientY);
    const mm = ev=> pointerMove(ev.clientX, ev.clientY);
    const mu = ev=>{ pointerUp(); window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); };
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', mu);
  });

  // touch
  card.addEventListener('touchstart', e=>{
    const t = e.touches[0]; if(!t) return;
    pointerDown(t.clientX, t.clientY);
  }, {passive:true});
  card.addEventListener('touchmove', e=>{
    const t = e.touches[0]; if(!t) return; e.preventDefault(); pointerMove(t.clientX, t.clientY);
  }, {passive:false});
  card.addEventListener('touchend', e=>{ pointerUp(); });

  // prevent image click opening when dragged
  const imgClickHandler = (ev)=>{
    if(card.dataset.dragged === '1') ev.stopImmediatePropagation();
  };
  img.addEventListener('click', imgClickHandler, true);
}

async function fetchAlbumLinks(albumUrl){
  try{
    const res = await fetch(albumUrl);
    if(!res.ok) throw new Error('Network response not ok');
    const text = await res.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'text/html');
    const anchors = Array.from(doc.querySelectorAll('a[href]'));
    const links = anchors
      .map(a=>a.href)
      .filter(h => /https?:\/\/www\.dropbox\.com\/(?:scl\/fi|s|sh)\/.+\.(jpg|jpeg|png|gif|webp)/i.test(h));
    // dedupe
    return Array.from(new Set(links)).map(toRawDropbox);
  }catch(e){
    console.warn('Could not fetch album (likely CORS).', e);
    return null;
  }
}

function showAlbumHint(){
  let el = document.getElementById('album-hint');
  if(!el){
    el = document.createElement('p'); el.id='album-hint'; el.className='hint';
    el.innerHTML = 'If album links fail to load automatically, run the Node helper <code>scripts/fetch_dropbox_album.js</code> and paste the output into the <code>images</code> array in <code>script.js</code>.';
    const header = document.querySelector('header');
    if(header) header.appendChild(el);
  }
}

async function init(){
  let all = images.slice();
  for(const a of albums){
    const found = await fetchAlbumLinks(a);
    if(found === null){
      showAlbumHint();
    }else{
      all.push(...found);
    }
  }
  // render unique images
  renderImages(Array.from(new Set(all)));
}

init();

// Reset positions UI
const resetBtn = document.getElementById('reset-positions');
if(resetBtn){
  resetBtn.addEventListener('click', ()=>{
    if(!confirm('Reset all photo positions to default?')) return;
    try{ localStorage.removeItem('photoPositions'); }catch(e){}
    const cards = gallery.querySelectorAll('.photo-card');
    cards.forEach(c=>{
      c.style.position = '';
      c.style.left = '';
      c.style.top = '';
      c.dataset.dragged = '0';
    });
  });
}
