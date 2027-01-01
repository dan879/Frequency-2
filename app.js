const $ = id => document.getElementById(id);

const audio = $('audio');
const filePicker = $('filePicker');

let songs = [];
let current = null;
let currentType = null;
let liked = new Set(JSON.parse(localStorage.getItem('frequency-liked') || '[]'));
let tab = 'all';
let searchTimer;
let searchRequest = 0;
let objectUrls = [];

const DB_NAME = 'frequency-library';
const STORE = 'tracks';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, {
          keyPath: 'id',
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveTrack(file) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    const request = transaction.objectStore(STORE).add({
      name: file.name,
      file,
      added: Date.now()
    });

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadTracks() {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly')
      .objectStore(STORE).getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function makeTrack(record) {
  const url = URL.createObjectURL(record.file);
  objectUrls.push(url);

  return {
    id: String(record.id),
    title: record.name.replace(/\.[^/.]+$/, ''),
    artist: 'Your music',
    url,
    artwork: '',
    type: 'local'
  };
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';

  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);

  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function saveLikes() {
  localStorage.setItem('frequency-liked', JSON.stringify([...liked]));
}

function isLiked(track) {
  return liked.has(`${track.type}-${track.id}`);
}

function toggleLike(track) {
  const key = `${track.type}-${track.id}`;

  if (liked.has(key)) {
    liked.delete(key);
  } else {
    liked.add(key);
  }

  saveLikes();
  renderTracks();
  updatePlayer();
}

function updatePlayer() {
  if (!current) return;

  $('nowTitle').textContent = current.title;
  $('nowArtist').textContent = current.artist;
  $('cover').innerHTML = current.artwork
    ? `<img src="${escapeHTML(current.artwork)}" alt="">`
    : '♫';

  $('likeCurrent').textContent = isLiked(current) ? '♥' : '♡';
}

function renderTracks() {
  const visible = tab === 'liked'
    ? songs.filter(isLiked)
    : songs;

  $('songCount').textContent =
    `${visible.length} track${visible.length === 1 ? '' : 's'}`;

  $('empty').style.display = visible.length ? 'none' : 'block';

  $('tracks').innerHTML = visible.map(track => `
    <div class="track-row" data-id="${escapeHTML(track.id)}">
      <button class="track-play" data-play="${escapeHTML(track.id)}">
        ${current?.id === track.id && !audio.paused ? 'Ⅱ' : '▶'}
      </button>
      <div class="track-info">
        <strong>${escapeHTML(track.title)}</strong>
        <span>${escapeHTML(track.artist)}</span>
      </div>
      <button class="heart" data-like="${escapeHTML(track.id)}">
        ${isLiked(track) ? '♥' : '♡'}
      </button>
    </div>
  `).join('');
}

async function importMusic(files) {
  const audioFiles = [...files].filter(file =>
    file.type.startsWith('audio/') ||
    /\.(mp3|m4a|wav|aac|flac|ogg)$/i.test(file.name)
  );

  if (!audioFiles.length) {
    alert('No supported audio files found.');
    return;
  }

  try {
    for (const file of audioFiles) {
      const id = await saveTrack(file);
      const record = { id, file, name: file.name };
      songs.push(makeTrack(record));
    }

    renderTracks();
  } catch (error) {
    console.error(error);
    alert('Could not save your music. Please try again.');
  }

  filePicker.value = '';
}

function playTrack(track) {
  if (!track) return;

  current = track;
  currentType = track.type;
  audio.src = track.url;
  audio.play().catch(error => console.log('Playback:', error));
  updatePlayer();
  renderTracks();
}

async function searchCatalogue(query) {
  const requestId = ++searchRequest;

  if (!query.trim()) {
    $('searchResults').innerHTML = '';
    $('searchStatus').textContent = '';
    return;
  }

  $('searchStatus').textContent = 'Searching...';

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=20&country=gb`;
    const response = await fetch(url);
    const data = await response.json();

    if (requestId !== searchRequest) return;

    const results = data.results || [];

    $('searchStatus').textContent =
      results.length ? `${results.length} results` : 'No results found.';

    $('searchResults').innerHTML = results.map(track => `
      <button class="track-row online-track"
        data-online="${escapeHTML(track.trackId)}"
        data-url="${escapeHTML(track.previewUrl || '')}"
        data-title="${escapeHTML(track.trackName)}"
        data-artist="${escapeHTML(track.artistName)}"
        data-art="${escapeHTML(track.artworkUrl100 || '')}">
        <span class="track-play">▶</span>
        <span class="track-info">
          <strong>${escapeHTML(track.trackName)}</strong>
          <span>${escapeHTML(track.artistName)}</span>
        </span>
        <span class="online-art">
          ${track.artworkUrl100
            ? `<img src="${escapeHTML(track.artworkUrl100)}" alt="">`
            : '♫'}
        </span>
      </button>
    `).join('');
  } catch (error) {
    if (requestId !== searchRequest) return;
    $('searchStatus').textContent = 'Search unavailable. Check your connection.';
  }
}

// Import buttons
$('addMusic').addEventListener('click', () => filePicker.click());

document.querySelectorAll('#emptyAdd').forEach(button => {
  button.addEventListener('click', () => filePicker.click());
});

filePicker.addEventListener('change', event => {
  importMusic(event.target.files);
});

// Library tabs
document.querySelectorAll('.tab').forEach(button => {
  button.addEventListener('click', () => {
    tab = button.dataset.tab;

    document.querySelectorAll('.tab').forEach(item =>
      item.classList.toggle('active', item === button)
    );

    renderTracks();
  });
});

// Play and like local tracks
$('tracks').addEventListener('click', event => {
  const playButton = event.target.closest('[data-play]');
  const likeButton = event.target.closest('[data-like]');

  if (playButton) {
    const track = songs.find(song => song.id === playButton.dataset.play);
    if (track) playTrack(track);
  }

  if (likeButton) {
    const track = songs.find(song => song.id === likeButton.dataset.like);
    if (track) toggleLike(track);
  }
});

// Online catalogue playback
$('searchResults').addEventListener('click', event => {
  const button = event.target.closest('[data-online]');
  if (!button) return;

  const url = button.dataset.url;

  if (!url) {
    alert('A preview is not available for this track.');
    return;
  }

  const track = {
    id: button.dataset.online,
    title: button.dataset.title,
    artist: button.dataset.artist,
    artwork: button.dataset.art,
    url,
    type: 'online'
  };

  playTrack(track);
});

// Search
$('catalogueSearch').addEventListener('input', event => {
  clearTimeout(searchTimer);

  const query = event.target.value;
  searchTimer = setTimeout(() => searchCatalogue(query), 450);
});

// Player controls
$('play').addEventListener('click', () => {
  if (!current) {
    if (songs.length) playTrack(songs[0]);
    return;
  }

  if (audio.paused) {
    audio.play();
  } else {
    audio.pause();
  }
});

$('prev').addEventListener('click', () => {
  if (!songs.length) return;

  const index = songs.findIndex(song => song.id === current?.id);
  playTrack(songs[(index <= 0 ? songs.length : index) - 1]);
});

$('next').addEventListener('click', () => {
  if (!songs.length) return;

  const index = songs.findIndex(song => song.id === current?.id);
  playTrack(songs[(index + 1) % songs.length]);
});

$('likeCurrent').addEventListener('click', () => {
  if (current) toggleLike(current);
});

audio.addEventListener('play', () => {
  $('play').textContent = 'Ⅱ';
  renderTracks();
});

audio.addEventListener('pause', () => {
  $('play').textContent = '▶';
  renderTracks();
});

audio.addEventListener('timeupdate', () => {
  $('elapsed').textContent = formatTime(audio.currentTime);
  $('duration').textContent = formatTime(audio.duration);

  if (Number.isFinite(audio.duration)) {
    $('seek').value = audio.currentTime / audio.duration * 100;
  }
});

$('seek').addEventListener('input', event => {
  if (Number.isFinite(audio.duration)) {
    audio.currentTime = event.target.value / 100 * audio.duration;
  }
});

$('volume').addEventListener('input', event => {
  audio.volume = Number(event.target.value);
});

audio.volume = 0.8;

// Load saved music when the app opens
async function initialise() {
  try {
    const records = await loadTracks();
    songs = records.map(makeTrack);
    renderTracks();
  } catch (error) {
    console.error('Could not load saved music:', error);
    $('searchStatus').textContent = 'Your saved library could not be loaded.';
  }
}

initialise();
// YouTube integration
const YOUTUBE_API_KEY = 'AIzaSyBSu8fj8QQbgiVjyVqtjZNqCvbJDOStdCs';

const youtubeInput = document.getElementById('youtubeSearch');
const youtubeButton = document.getElementById('youtubeSearchBtn');
const youtubeStatus = document.getElementById('youtubeStatus');
const youtubeResults = document.getElementById('youtubeResults');
const youtubePlayer = document.getElementById('youtubePlayer');

async function searchYouTube() {
  const query = youtubeInput.value.trim();

  if (!query) return;

  youtubeStatus.textContent = 'Searching YouTube...';
  youtubeResults.innerHTML = '';

  try {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');

    url.search = new URLSearchParams({
      part: 'snippet',
      q: query,
      type: 'video',
      videoCategoryId: '10',
      maxResults: '12',
      key: YOUTUBE_API_KEY
    });

    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || 'YouTube search failed.');
    }

    const videos = data.items || [];

    youtubeStatus.textContent = videos.length
      ? `${videos.length} results found`
      : 'No results found.';

    youtubeResults.innerHTML = videos.map(video => `
      <button class="track-row youtube-result"
        data-video="${escapeHTML(video.id.videoId)}">
        <span class="online-art">
          <img src="${escapeHTML(video.snippet.thumbnails.medium.url)}" alt="">
        </span>
        <span class="track-info">
          <strong>${escapeHTML(video.snippet.title)}</strong>
          <span>${escapeHTML(video.snippet.channelTitle)}</span>
        </span>
        <span class="track-play">▶</span>
      </button>
    `).join('');

  } catch (error) {
    youtubeStatus.textContent = error.message;
  }
}

youtubeButton.addEventListener('click', searchYouTube);

youtubeInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') searchYouTube();
});

youtubeResults.addEventListener('click', event => {
  const result = event.target.closest('[data-video]');
  if (!result) return;

  const videoId = result.dataset.video;

  youtubePlayer.innerHTML = `
    <iframe
      width="100%"
      height="220"
      src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1"
      title="YouTube music player"
      frameborder="0"
      allow="autoplay; encrypted-media; picture-in-picture"
      allowfullscreen>
    </iframe>
  `;

  youtubePlayer.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });
});
